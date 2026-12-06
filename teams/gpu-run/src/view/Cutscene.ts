/**
 * Cinematic cutscene στο τέλος της παρτίδας.
 *
 * Χρονολόγιο (κανονική κίνηση, δευτερόλεπτα από τη στιγμή της σύλληψης):
 *   0.0–0.6  slow motion: το timeScale πέφτει από 1 σε 0
 *   0.3–1.2  zoom 1→1.15 προς τον ήρωα, blur 0→8px, brightness 1→0.4
 *   0.1–1.4  vignette που κλείνει από τις άκρες προς το κέντρο
 *   0.5      video.play() (0.3 s πριν το crossfade)
 *   0.8–1.5  crossfade: το βίντεο από opacity 0 / scale 1.05 σε 1 / 1
 *   έξοδος   0.35 s σε μαύρο, μετά 0.45 s fade-in της οθόνης αποτελεσμάτων
 *
 * Όλα τα καρέ οδηγούνται από tick(dt), που καλείται από τον βρόχο
 * requestAnimationFrame του main.ts. Κανένα setTimeout για animation.
 * Οι listeners μπαίνουν μία φορά στον constructor, οπότε η cutscene
 * ξαναπαίζει σε κάθε game over χωρίς να διπλασιάζονται.
 */

// Import μέσω Vite: στο κανονικό build γίνεται αρχείο με hash, στο αυτόνομο
// build (SINGLE=1) ενσωματώνεται στο HTML, ώστε να παίζει και με διπλό κλικ.
import VIDEO_SRC from '../assets/gameover.mp4';

/** ease-in-out (cubic) */
export const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));
/** Πρόοδος 0..1 μέσα στο διάστημα [a, b]. */
export const seg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));

type Phase = 'idle' | 'intro' | 'video' | 'exit';

interface Timeline {
  slowEnd: number; zoomStart: number; zoomEnd: number;
  vigStart: number; vigEnd: number;
  playAt: number; fadeStart: number; fadeEnd: number;
}
const FULL: Timeline = {
  slowEnd: 0.6, zoomStart: 0.3, zoomEnd: 1.2, vigStart: 0.1, vigEnd: 1.4,
  playAt: 0.5, fadeStart: 0.8, fadeEnd: 1.5
};
/** prefers-reduced-motion: μόνο απλό crossfade. */
const REDUCED: Timeline = {
  slowEnd: 0, zoomStart: 0, zoomEnd: 0, vigStart: 0, vigEnd: 0,
  playAt: 0, fadeStart: 0.3, fadeEnd: 0.9
};

const EXIT_BLACK = 0.35;     // fade σε μαύρο
const EXIT_TOTAL = 0.8;      // + fade-in των αποτελεσμάτων
const VOLUME_RAMP = 0.4;
const SKIP_AFTER = 1.0;      // δευτερόλεπτα μετά την αρχή του crossfade
const STALL_LIMIT = 4.0;     // βίντεο που δεν προχωρά: συνεχίζουμε χωρίς αυτό

export interface CutsceneOptions {
  /** Σημείο του ήρωα στην οθόνη, 0..1. */
  origin: { x: number; y: number };
  reducedMotion: boolean;
  /** Ο ήχος του παιχνιδιού είναι ανοιχτός στις ρυθμίσεις. */
  sound: boolean;
  /** Ξεκινά το fade-out της μουσικής του παιχνιδιού. */
  onMusicFade: () => void;
  /** Η οθόνη είναι μαύρη: ώρα να εμφανιστούν τα αποτελέσματα. */
  onShowResults: () => void;
}

export class Cutscene {
  /** Πολλαπλασιαστής χρόνου για τον renderer όσο παίζει το slow motion. */
  timeScale = 1;

  private readonly root: HTMLDivElement;
  private readonly vignette: HTMLDivElement;
  private readonly videoWrap: HTMLDivElement;
  private readonly video: HTMLVideoElement;
  private readonly black: HTMLDivElement;
  private readonly skipHint: HTMLDivElement;
  private readonly soundBtn: HTMLButtonElement;

  private load: 'unloaded' | 'loading' | 'ready' | 'failed' = 'unloaded';
  private phase: Phase = 'idle';
  private opts: CutsceneOptions | null = null;
  private tl: Timeline = FULL;
  private t = 0;
  private exitT = 0;
  private run = 0;             // ακυρώνει promises παλιάς παρτίδας
  private playRequested = false;
  private videoBroken = false;
  private volT = -1;
  private skippable = false;
  private resultsShown = false;
  private lastVideoTime = -1;
  private stallT = 0;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly hud: HTMLElement) {
    const div = (cls: string) => { const d = document.createElement('div'); d.className = cls; return d; };
    this.root = div('cine hidden');
    this.root.id = 'cine';
    this.vignette = div('cine-vignette');
    this.videoWrap = div('cine-video');
    this.black = div('cine-black');
    this.skipHint = div('cine-skip');
    this.skipHint.setAttribute('aria-hidden', 'true');
    this.skipHint.textContent = matchMedia('(hover: none)').matches ? 'Tap to skip' : 'Press any key to skip';

    this.video = document.createElement('video');
    this.video.preload = 'auto';
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.video.disablePictureInPicture = true;
    this.videoWrap.appendChild(this.video);

    this.soundBtn = document.createElement('button');
    this.soundBtn.className = 'cine-sound hidden';
    this.soundBtn.type = 'button';
    this.soundBtn.textContent = '🔊 Tap for sound';

    this.root.append(this.vignette, this.videoWrap, this.black, this.skipHint, this.soundBtn);
    document.body.appendChild(this.root);

    // --- listeners, μία φορά για όλη τη ζωή της σελίδας ---
    this.video.addEventListener('loadeddata', () => { if (this.load === 'loading') this.load = 'ready'; });
    this.video.addEventListener('error', () => {
      const err = this.video.error;
      console.warn(`[cutscene] το βίντεο δεν φόρτωσε (code ${err?.code ?? '?'}): ${err?.message ?? ''}`);
      this.load = 'failed';
      if (this.phase === 'intro' || this.phase === 'video') this.videoBroken = true;
    });
    this.video.addEventListener('ended', () => {
      if (this.phase === 'intro' || this.phase === 'video') this.beginExit();
    });
    addEventListener('keydown', () => this.trySkip(), true);
    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.cine-sound')) return;
      this.trySkip();
    });
    this.soundBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.video.muted = false;
      this.volT = 0;
      this.video.volume = 0;
      void this.video.play().catch(() => { /* μένει σε σίγαση */ });
      this.soundBtn.classList.add('hidden');
    });
  }

  /** Φόρτωση από νωρίς, ώστε η μετάβαση να μην κολλάει. */
  preload(): void {
    if (this.load !== 'unloaded') return;
    this.load = 'loading';
    this.video.src = VIDEO_SRC;
    this.video.load();
  }

  /**
   * Καλείται μέσα στο click/πλήκτρο που ξεκινά την παρτίδα. Ένα σύντομο
   * βουβό play/pause «ξεκλειδώνει» το στοιχείο σε Safari/iOS, ώστε το
   * play() με ήχο στο game over να επιτρέπεται, παρότι δεν είναι πια
   * άμεση απάντηση σε πράξη του παίκτη.
   */
  prime(): void {
    this.preload();
    if (this.load === 'failed' || this.phase !== 'idle') return;
    const v = this.video, run = this.run;
    v.muted = true;
    v.play().then(() => {
      if (run !== this.run || this.phase !== 'idle') return;
      v.pause();
      try { v.currentTime = 0; } catch { /* αδιάφορο */ }
      v.muted = false;
    }, () => { if (run === this.run && this.phase === 'idle') v.muted = false; });
  }

  get active(): boolean { return this.phase !== 'idle'; }

  /** Ο renderer πρέπει να σχεδιάζει ακόμη; Όχι όσο το βίντεο καλύπτει την οθόνη. */
  get gameVisible(): boolean { return this.phase === 'intro'; }

  /** Για τα εργαλεία δοκιμής. */
  get debugState(): { phase: Phase; t: number; load: string; skippable: boolean } {
    return { phase: this.phase, t: this.t, load: this.load, skippable: this.skippable };
  }

  start(opts: CutsceneOptions): void {
    this.reset();
    this.run++;
    this.opts = opts;
    this.tl = opts.reducedMotion ? REDUCED : FULL;
    this.phase = 'intro';
    this.timeScale = opts.reducedMotion ? 0 : 1;
    this.root.classList.remove('hidden');
    this.root.classList.toggle('reduced', opts.reducedMotion);
    this.hud.classList.add('cine-hide');
    const ox = (opts.origin.x * 100).toFixed(1), oy = (opts.origin.y * 100).toFixed(1);
    this.canvas.style.transformOrigin = `${ox}% ${oy}%`;
    this.canvas.style.willChange = 'transform, filter, opacity';
    this.vignette.dataset.at = `${ox}% ${oy}%`;
    if (this.load === 'unloaded') this.preload();
    if (this.load === 'failed') this.videoBroken = true;
    opts.onMusicFade();
  }

  /** Ένα καρέ. dt σε πραγματικά δευτερόλεπτα. */
  tick(dt: number): void {
    if (this.phase === 'idle') return;
    if (this.phase === 'exit') { this.tickExit(dt); return; }

    this.t += dt;
    const t = this.t, tl = this.tl;
    const reduced = this.opts!.reducedMotion;

    if (!reduced) {
      this.timeScale = 1 - ease(seg(t, 0, tl.slowEnd));
      this.applyLook(ease(seg(t, tl.zoomStart, tl.zoomEnd)), ease(seg(t, tl.vigStart, tl.vigEnd)));
    }

    if (!this.playRequested && t >= tl.playAt) this.startVideo();

    // χωρίς βίντεο: ίδια μετάβαση, κατευθείαν στα αποτελέσματα
    if (this.videoBroken && t >= tl.fadeStart) { this.beginExit(); return; }

    const c = ease(seg(t, tl.fadeStart, tl.fadeEnd));
    this.videoWrap.style.opacity = String(c);
    this.videoWrap.style.transform = reduced ? '' : `scale(${1.05 - 0.05 * c})`;
    this.canvas.style.opacity = String(1 - c);
    if (this.phase === 'intro' && t >= tl.fadeEnd) this.phase = 'video';

    this.tickVolume(dt, 1);

    if (!this.skippable && t >= tl.fadeStart + SKIP_AFTER) {
      this.skippable = true;
      this.skipHint.classList.add('show');
    }

    // βίντεο που κόλλησε (π.χ. δεν φορτώνει ποτέ): δεν κρατάμε τον παίκτη
    if (this.playRequested && t >= tl.fadeStart) {
      const ct = this.video.currentTime;
      if (ct !== this.lastVideoTime) { this.lastVideoTime = ct; this.stallT = 0; }
      else if ((this.stallT += dt) > STALL_LIMIT) this.beginExit();
    }
  }

  /** Επαναφορά στην αρχική κατάσταση: transform, filter, opacity, ένταση, timeScale. */
  reset(): void {
    this.run++;
    this.phase = 'idle';
    this.opts = null;
    this.t = 0; this.exitT = 0;
    this.timeScale = 1;
    this.playRequested = false; this.videoBroken = false;
    this.volT = -1; this.skippable = false; this.resultsShown = false;
    this.lastVideoTime = -1; this.stallT = 0;

    const v = this.video;
    v.pause();
    v.muted = false;
    v.volume = 0;
    if (v.readyState > 0) { try { v.currentTime = 0; } catch { /* αδιάφορο */ } }

    for (const p of ['transform', 'filter', 'opacity', 'transformOrigin', 'willChange'] as const) {
      this.canvas.style[p] = '';
    }
    this.vignette.style.background = '';
    this.videoWrap.style.opacity = '0';
    this.videoWrap.style.transform = '';
    this.videoWrap.classList.remove('hidden');
    this.black.style.opacity = '0';
    this.skipHint.classList.remove('show');
    this.soundBtn.classList.add('hidden');
    this.root.classList.add('hidden');
    this.hud.classList.remove('cine-hide');
  }

  /* ---------------- εσωτερικά ---------------- */

  /** z: zoom/blur/σκούρεμα 0..1, v: vignette 0..1 */
  private applyLook(z: number, v: number): void {
    this.canvas.style.transform = `scale(${1 + 0.15 * z})`;
    this.canvas.style.filter = `blur(${(8 * z).toFixed(2)}px) brightness(${1 - 0.6 * z})`;
    const r = 80 - 72 * v;
    this.vignette.style.background =
      `radial-gradient(circle at ${this.vignette.dataset.at}, rgba(0,0,0,0) ${r}%, rgba(0,0,0,.94) ${r + 34}%)`;
  }

  private startVideo(): void {
    this.playRequested = true;
    if (this.videoBroken || this.load === 'failed') { this.videoBroken = true; return; }
    const v = this.video, run = this.run;
    try { v.currentTime = 0; } catch { /* πριν τα metadata: ξεκινά ούτως ή άλλως από 0 */ }
    v.volume = 0;
    v.muted = !this.opts!.sound;          // σεβόμαστε τη σίγαση των ρυθμίσεων
    this.volT = 0;
    v.play().catch((err: unknown) => {
      if (run !== this.run) return;
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' && !v.muted) {
        // ο browser δεν άφησε ήχο: παίζουμε βουβά και ζητάμε ένα άγγιγμα
        v.muted = true;
        console.warn('[cutscene] ο browser δεν επέτρεψε ήχο· παίζει βουβό με κουμπί ήχου');
        v.play().then(
          () => { if (run === this.run && this.phase !== 'exit') this.soundBtn.classList.remove('hidden'); },
          (e2: unknown) => {
            console.warn('[cutscene] ούτε βουβό play δεν επιτράπηκε:', e2);
            if (run === this.run) this.videoBroken = true;
          });
      } else if (name !== 'AbortError') {
        console.warn('[cutscene] play() απέτυχε:', err);
        this.videoBroken = true;
      }
    });
  }

  private tickVolume(dt: number, scale: number): void {
    if (this.volT < 0) return;
    this.volT += dt;
    this.video.volume = clamp01(ease(clamp01(this.volT / VOLUME_RAMP)) * scale);
  }

  private trySkip(): void {
    if (!this.skippable || (this.phase !== 'intro' && this.phase !== 'video')) return;
    this.beginExit();
  }

  private beginExit(): void {
    if (this.phase === 'exit' || this.phase === 'idle') return;
    this.phase = 'exit';
    this.exitT = 0;
    this.skippable = false;
    this.skipHint.classList.remove('show');
    this.soundBtn.classList.add('hidden');
  }

  private tickExit(dt: number): void {
    this.exitT += dt;
    const reduced = this.opts!.reducedMotion;
    const toBlack = ease(seg(this.exitT, 0, EXIT_BLACK));
    // το slow motion τελειώνει πάντα, ακόμη κι αν η έξοδος ήρθε νωρίς
    this.timeScale = reduced ? 0 : Math.min(this.timeScale, 1 - toBlack);
    this.tickVolume(dt, 1 - toBlack);

    if (!this.resultsShown) {
      this.black.style.opacity = String(toBlack);
      if (this.exitT < EXIT_BLACK) return;
      // μαύρη οθόνη: κρύβουμε το βίντεο και αφήνουμε από πίσω την παγωμένη,
      // θολή σκηνή ως φόντο των αποτελεσμάτων
      this.resultsShown = true;
      this.video.pause();
      this.video.volume = 0;
      this.videoWrap.classList.add('hidden');
      this.canvas.style.opacity = '1';
      if (!reduced) this.applyLook(1, 1);
      this.opts!.onShowResults();
    }

    this.black.style.opacity = String(1 - ease(seg(this.exitT, EXIT_BLACK, EXIT_TOTAL)));
    if (this.exitT >= EXIT_TOTAL) {
      // τέλος: το overlay φεύγει, το θολό φόντο μένει μέχρι το restart
      this.phase = 'idle';
      this.root.classList.add('hidden');
      this.black.style.opacity = '0';
      this.vignette.style.background = '';
    }
  }
}
