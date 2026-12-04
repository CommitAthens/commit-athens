/**
 * Βίντεο εισαγωγής και μετάβαση στο παιχνίδι.
 *
 *   ΠΑΙΞΕ → το βίντεο ανοίγει με fade από μαύρο (0,4 s)
 *   τέλος ή skip → το παιχνίδι ξεκινά από πίσω και το βίντεο σβήνει πάνω του
 *   (0,9 s, με ελαφρύ zoom προς τη σκηνή). Το τελευταίο καρέ του βίντεο είναι
 *   το ίδιο κάδρο με την κάμερα του παιχνιδιού, οπότε η μετάβαση δένει.
 *
 * Το βίντεο φτιάχνεται από τη μηχανή του παιχνιδιού: `npm run record:intro`.
 * Αν λείπει ή δεν παίζει, καλείται onFail και το main.ts δείχνει την παλιά
 * εισαγωγή με κείμενο. Τα animation οδηγούνται από tick(dt) στον βρόχο rAF.
 */
import VIDEO_SRC from '../assets/intro.mp4';
import { ease, clamp01, seg } from './Cutscene.ts';

const FADE_IN = 0.4;
const FADE_OUT = 0.9;
const VOLUME_RAMP = 0.3;
const SKIP_AFTER = 1.0;
const STALL_LIMIT = 4.0;

export interface IntroOptions {
  reducedMotion: boolean;
  sound: boolean;
  /** Η μετάβαση ξεκινά: ώρα να τρέξει το παιχνίδι από πίσω. */
  onReveal: () => void;
  /** Το βίντεο δεν μπορεί να παίξει. */
  onFail: () => void;
}

type Phase = 'idle' | 'playing' | 'out';

export class IntroVideo {
  private readonly root: HTMLDivElement;
  private readonly wrap: HTMLDivElement;
  private readonly video: HTMLVideoElement;
  private readonly skipHint: HTMLDivElement;
  private readonly soundBtn: HTMLButtonElement;

  private phase: Phase = 'idle';
  private opts: IntroOptions | null = null;
  private failed = false;
  private run = 0;
  private t = 0;
  private outT = 0;
  private volT = 0;
  private skippable = false;
  private lastVideoTime = -1;
  private stallT = 0;

  constructor() {
    const div = (cls: string) => { const d = document.createElement('div'); d.className = cls; return d; };
    this.root = div('cine intro-cine hidden');
    this.wrap = div('cine-video');
    this.skipHint = div('cine-skip');
    this.skipHint.setAttribute('aria-hidden', 'true');
    this.skipHint.textContent = matchMedia('(hover: none)').matches ? 'Tap to skip' : 'Press any key to skip';

    this.video = document.createElement('video');
    this.video.preload = 'auto';
    this.video.playsInline = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('webkit-playsinline', '');
    this.video.disablePictureInPicture = true;
    this.video.src = VIDEO_SRC;               // φορτώνει από την αρχή της σελίδας
    this.wrap.appendChild(this.video);

    this.soundBtn = document.createElement('button');
    this.soundBtn.className = 'cine-sound hidden';
    this.soundBtn.type = 'button';
    this.soundBtn.textContent = '🔊 Tap for sound';

    this.root.append(this.wrap, this.skipHint, this.soundBtn);
    document.body.appendChild(this.root);

    // --- listeners, μία φορά ---
    this.video.addEventListener('error', () => {
      const err = this.video.error;
      console.warn(`[intro] το βίντεο δεν φόρτωσε (code ${err?.code ?? '?'}): ${err?.message ?? ''}`);
      this.failed = true;
      if (this.phase === 'playing') this.fail();
    });
    this.video.addEventListener('ended', () => { if (this.phase === 'playing') this.beginOut(); });
    // στη φάση capture, ώστε το πλήκτρο του skip να μη φτάσει στο παιχνίδι
    // (αλλιώς το ↑ που κάνει skip θα έκανε και άλμα)
    addEventListener('keydown', (e) => {
      if (this.phase !== 'playing') return;      // στο fade-out τα πλήκτρα πάνε στο παιχνίδι
      e.preventDefault();
      e.stopPropagation();
      if (this.skippable) this.beginOut();
    }, true);
    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.cine-sound')) return;
      if (this.skippable && this.phase === 'playing') this.beginOut();
    });
    this.soundBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.video.muted = false;
      this.volT = 0;
      this.soundBtn.classList.add('hidden');
    });
  }

  get active(): boolean { return this.phase !== 'idle'; }

  get debugState(): { phase: Phase; t: number; skippable: boolean; failed: boolean } {
    return { phase: this.phase, t: this.t, skippable: this.skippable, failed: this.failed };
  }

  /** Πρέπει να καλείται μέσα στο click του «ΠΑΙΞΕ», ώστε να επιτρέπεται ο ήχος. */
  start(opts: IntroOptions): void {
    this.reset();
    this.opts = opts;
    if (this.failed) { this.fail(); return; }
    this.phase = 'playing';
    this.root.classList.remove('hidden');
    this.root.classList.toggle('reduced', opts.reducedMotion);
    const v = this.video, run = this.run;
    try { v.currentTime = 0; } catch { /* πριν τα metadata ξεκινά ούτως ή άλλως από 0 */ }
    v.muted = !opts.sound;
    v.volume = 0;
    this.volT = 0;
    v.play().catch((err: unknown) => {
      if (run !== this.run || this.phase !== 'playing') return;
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' && !v.muted) {
        console.warn('[intro] ο browser δεν επέτρεψε ήχο· παίζει βουβό με κουμπί ήχου');
        v.muted = true;
        v.play().then(
          () => { if (run === this.run && this.phase === 'playing') this.soundBtn.classList.remove('hidden'); },
          () => { if (run === this.run) this.fail(); });
      } else if (name !== 'AbortError') {
        console.warn('[intro] play() απέτυχε:', err);
        this.fail();
      }
    });
  }

  tick(dt: number): void {
    if (this.phase === 'idle') return;
    const v = this.video;

    if (this.phase === 'playing') {
      this.t += dt;
      this.wrap.style.opacity = String(ease(seg(this.t, 0, FADE_IN)));
      if (this.volT >= 0) { this.volT += dt; v.volume = clamp01(ease(clamp01(this.volT / VOLUME_RAMP))); }
      if (!this.skippable && this.t >= SKIP_AFTER) {
        this.skippable = true;
        this.skipHint.classList.add('show');
      }
      const ct = v.currentTime;
      if (ct !== this.lastVideoTime) { this.lastVideoTime = ct; this.stallT = 0; }
      else if ((this.stallT += dt) > STALL_LIMIT) {
        // κόλλησε (δεν φορτώνει): αν δεν ξεκίνησε καθόλου, παλιά εισαγωγή
        if (ct === 0) this.fail(); else this.beginOut();
      }
      return;
    }

    // έξοδος: το βίντεο σβήνει πάνω στο παιχνίδι που ήδη τρέχει
    this.outT += dt;
    const k = ease(seg(this.outT, 0, FADE_OUT));
    this.wrap.style.opacity = String(1 - k);
    if (!this.opts!.reducedMotion) this.wrap.style.transform = `scale(${1 + 0.04 * k})`;
    v.volume = clamp01(v.volume * (1 - k));
    if (this.outT >= FADE_OUT) this.reset();
  }

  reset(): void {
    this.run++;
    this.phase = 'idle';
    this.t = 0; this.outT = 0; this.volT = 0;
    this.skippable = false;
    this.lastVideoTime = -1; this.stallT = 0;
    const v = this.video;
    v.pause();
    v.volume = 0;
    v.muted = false;
    if (v.readyState > 0) { try { v.currentTime = 0; } catch { /* αδιάφορο */ } }
    this.wrap.style.opacity = '0';
    this.wrap.style.transform = '';
    this.skipHint.classList.remove('show');
    this.soundBtn.classList.add('hidden');
    this.root.classList.add('hidden');
    this.root.style.pointerEvents = '';
  }

  private beginOut(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'out';
    this.outT = 0;
    this.skippable = false;
    this.skipHint.classList.remove('show');
    this.soundBtn.classList.add('hidden');
    this.root.style.pointerEvents = 'none';
    this.opts!.onReveal();
  }

  private fail(): void {
    const opts = this.opts;
    this.reset();
    this.failed = true;
    opts?.onFail();
  }
}
