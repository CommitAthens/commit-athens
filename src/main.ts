/**
 * GPU RUN · Midnight Delivery — ενσωμάτωση (αναθέσεις 01 · 03 · 05 · 15 · 17 · 19).
 *
 * Εδώ δένουν τα υποσυστήματα: η προσομοίωση αποφασίζει, ο renderer, το HUD
 * και ο ήχος διαβάζουν το ίδιο αποτέλεσμα.
 */
import './style.css';
import { Sim } from './sim/Sim.ts';
import { CONFIG, type Intent } from './core/Config.ts';
import { Renderer } from './view/Renderer.ts';
import { Audio } from './audio/Audio.ts';
import { Cutscene } from './view/Cutscene.ts';
import { IntroVideo } from './view/IntroVideo.ts';

/* ---------------- αποθήκευση με άμυνα ---------------- */
interface Save { best: number; bestMeters: number; bestChips: number;
                 sound: boolean; motion: boolean; quality: 'low' | 'high'; seenIntro: boolean; }
const DEFAULTS: Save = { best: 0, bestMeters: 0, bestChips: 0,
                         sound: true, motion: false, quality: 'high', seenIntro: false };
const KEY = 'gpurun.v1';
let storageWorks = true;

function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const p = JSON.parse(raw) as Partial<Save>;
    const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
    const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
    return {
      best: num(p.best, 0), bestMeters: num(p.bestMeters, 0), bestChips: num(p.bestChips, 0),
      sound: bool(p.sound, true), motion: bool(p.motion, false),
      quality: p.quality === 'low' ? 'low' : 'high', seenIntro: bool(p.seenIntro, false)
    };
  } catch { return { ...DEFAULTS }; }
}
function persist(s: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); }
  catch { storageWorks = false; }      // το ρεκόρ κρατιέται για τη συνεδρία
}

const save = loadSave();

/* ---------------- στοιχεία ---------------- */
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $('scene') as unknown as HTMLCanvasElement;
const live = $('live');
const screens = {
  title: $('screen-title'), how: $('screen-how'), settings: $('screen-settings'),
  intro: $('screen-intro'), pause: $('screen-pause'), over: $('screen-over'),
  error: $('screen-error')
};
const hud = $('hud');

/** Πλήκτρο G = άμεσο game over. Μόνο στο `npm run dev` ή με ?debug στη διεύθυνση. */
const DEBUG = import.meta.env.DEV || new URLSearchParams(location.search).has('debug');
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function show(name: keyof typeof screens | null, announce?: string): void {
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name);
  hud.classList.toggle('hidden', name !== null);
  if (announce) live.textContent = announce;
}

/* ---------------- εκκίνηση γραφικών ---------------- */
let renderer: Renderer;
try {
  renderer = new Renderer(canvas);
} catch (err) {
  show('error');
  $('error-text').textContent =
    'Ο browser δεν έδωσε πρόσβαση σε γραφικά WebGL. ' +
    'Δοκίμασε άλλον browser ή ενεργοποίησε την επιτάχυνση γραφικών. ' +
    (err instanceof Error ? err.message : '');
  throw err;
}

const audio = new Audio();
const sim = new Sim();
const cine = new Cutscene(canvas, hud);
const introVideo = new IntroVideo();
renderer.opts.reducedMotion = save.motion;
renderer.setQuality(save.quality);
audio.setMuted(!save.sound);
renderer.resize();

/* ---------------- HUD ---------------- */
const chargeDots: HTMLElement[] = [];
{
  const box = $('hud-charge');
  for (let i = 0; i < CONFIG.chips.perCharge; i++) {
    const d = document.createElement('i');
    box.appendChild(d);
    chargeDots.push(d);
  }
}
const elScore = $('hud-score'), elMeters = $('hud-meters'), elZone = $('hud-zone');
const elWarn = $('hud-warn'), elOc = $('btn-oc') as HTMLButtonElement, elHint = $('hud-hint');
const elDebug = $('debug');

let lastCharge = -1, lastScore = -1, lastZone = -1, lastReady = false;

function syncHud(): void {
  if (sim.score !== lastScore) { elScore.textContent = String(sim.score); lastScore = sim.score; }
  elMeters.textContent = `${Math.floor(sim.distance)} μ`;
  if (sim.zone !== lastZone) {
    lastZone = sim.zone;
    elZone.textContent = CONFIG.zones.names[sim.zone];
  }
  if (sim.charge !== lastCharge) {
    lastCharge = sim.charge;
    for (let i = 0; i < chargeDots.length; i++) chargeDots[i].classList.toggle('on', i < sim.charge);
  }
  const ready = sim.ocReady && !sim.ocActive;
  if (ready !== lastReady) { elOc.disabled = !ready; lastReady = ready; }
  elOc.classList.toggle('active', sim.ocActive);
  elWarn.classList.toggle('hidden', sim.chase !== 'near' || sim.phase !== 'running');
}

/* ---------------- υποδείξεις πρώτης παρτίδας ---------------- */
const touch = matchMedia('(hover: none)').matches;
const HINTS: { at: number; text: string }[] = [
  { at: 1.6, text: touch ? 'ΣΥΡΕ ΔΕΞΙΑ Ή ΑΡΙΣΤΕΡΑ' : '← →  ΑΛΛΑΓΗ ΛΩΡΙΔΑΣ' },
  { at: 4.6, text: touch ? 'ΣΥΡΕ ΠΑΝΩ ΓΙΑ ΑΛΜΑ' : '↑  ΑΛΜΑ' },
  { at: 9.8, text: touch ? 'ΣΥΡΕ ΚΑΤΩ ΓΙΑ ΓΛΙΣΤΡΗΜΑ' : '↓  ΓΛΙΣΤΡΗΜΑ' }
];
let hintIndex = 0, hintUntil = 0;

function syncHints(): void {
  if (hintIndex < HINTS.length && sim.time >= HINTS[hintIndex].at) {
    elHint.textContent = HINTS[hintIndex].text;
    elHint.classList.add('show');
    hintUntil = sim.time + 2.4;
    hintIndex++;
  }
  if (hintUntil && sim.time > hintUntil) { elHint.classList.remove('show'); hintUntil = 0; }
}

/* ---------------- είσοδος ---------------- */
function send(i: Intent): void {
  if (state !== 'running') return;
  audio.unlock();
  if (i === 'overclock') { if (sim.tryOverclock()) {/* ο ήχος παίζει από το event */} return; }
  sim.input(i);
}

const KEYS: Record<string, Intent | 'pause'> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump',
  ArrowDown: 'slide', KeyS: 'slide',
  Space: 'overclock',
  Escape: 'pause', KeyP: 'pause'
};

addEventListener('keydown', (e) => {
  // χρησιμοποιούμε το φυσικό πλήκτρο, ώστε να δουλεύει και με ελληνική διάταξη
  const action = KEYS[e.code];
  if (!action) {
    if (e.code === 'F2') { debugOn = !debugOn; elDebug.classList.toggle('hidden', !debugOn); }
    if (e.code === 'KeyG' && DEBUG && state === 'running' && !e.repeat) sim.debugCatch();
    return;
  }
  // το Space δεν πρέπει να πατά ταυτόχρονα και το εστιασμένο κουμπί
  if (e.code === 'Space') {
    e.preventDefault();
    const a = document.activeElement as HTMLElement | null;
    if (a && (a.tagName === 'BUTTON')) a.blur();
  }
  if (e.repeat && action !== 'pause') {
    // παρατεταμένο πάτημα κάνει μία μόνο μετακίνηση
    return;
  }
  e.preventDefault();
  if (action === 'pause') { togglePause(); return; }
  send(action);
}, { passive: false });

// --- αφή: μία κίνηση δακτύλου, μία πρόθεση ---
let touchId: number | null = null;
let sx = 0, sy = 0, fired = false;
const SWIPE = 26;

function onDown(e: TouchEvent): void {
  if (touchId !== null) return;                    // αγνοούμε το δεύτερο δάχτυλο
  const t = e.changedTouches[0];
  const el = document.elementFromPoint(t.clientX, t.clientY);
  // άγγιγμα πάνω σε κουμπί του HUD δεν γίνεται κίνηση στη σκηνή
  if (el && (el.closest('button') || el.closest('.screen'))) return;
  touchId = t.identifier; sx = t.clientX; sy = t.clientY; fired = false;
}
function onMove(e: TouchEvent): void {
  if (touchId === null || fired) return;
  const t = [...e.changedTouches].find(x => x.identifier === touchId);
  if (!t) return;
  const dx = t.clientX - sx, dy = t.clientY - sy;
  if (Math.abs(dx) < SWIPE && Math.abs(dy) < SWIPE) return;
  fired = true;
  // σε διαγώνια κίνηση κερδίζει ο κυρίαρχος άξονας
  if (Math.abs(dx) > Math.abs(dy)) send(dx > 0 ? 'right' : 'left');
  else send(dy < 0 ? 'jump' : 'slide');
}
function onUp(e: TouchEvent): void {
  const t = [...e.changedTouches].find(x => x.identifier === touchId);
  if (!t) return;
  touchId = null; fired = false;
}
canvas.addEventListener('touchstart', onDown, { passive: true });
canvas.addEventListener('touchmove', onMove, { passive: true });
canvas.addEventListener('touchend', onUp, { passive: true });
canvas.addEventListener('touchcancel', () => { touchId = null; fired = false; }, { passive: true });
// καμία κύλιση σελίδας όσο παίζουμε
document.addEventListener('touchmove', (e) => {
  if (state === 'running') e.preventDefault();
}, { passive: false });

/* ---------------- κουμπιά ---------------- */
const on = (id: string, fn: () => void) => {
  $(id).addEventListener('click', (e) => { e.preventDefault(); audio.unlock(); audio.click(); fn(); });
};
on('btn-play', () => startRun(true));     // από το μενού παίζει πάντα το βίντεο εισαγωγής
on('btn-how', () => show('how', 'Οδηγίες'));
on('btn-how-back', () => show('title', 'Αρχική οθόνη'));
on('btn-settings', () => { renderSettings(); show('settings', 'Ρυθμίσεις'); });
on('btn-settings-back', () => show(state === 'paused' ? 'pause' : 'title'));
on('btn-pause', () => togglePause());
on('btn-resume', () => togglePause());
on('btn-restart', () => startRun(false));
on('btn-menu', () => toMenu());
on('btn-menu2', () => toMenu());
on('btn-again', () => startRun(false));
on('btn-skip', () => endIntro());
elOc.addEventListener('click', (e) => { e.preventDefault(); send('overclock'); elOc.blur(); });

function renderSettings(): void {
  const s = $('opt-sound'), m = $('opt-motion'), q = $('opt-quality');
  s.setAttribute('aria-pressed', String(save.sound));
  s.textContent = save.sound ? 'ΑΝΟΙΧΤΟΣ' : 'ΚΛΕΙΣΤΟΣ';
  m.setAttribute('aria-pressed', String(save.motion));
  m.textContent = save.motion ? 'ΝΑΙ' : 'ΟΧΙ';
  q.setAttribute('aria-pressed', String(save.quality === 'high'));
  q.textContent = save.quality === 'high' ? 'ΥΨΗΛΑ' : 'ΧΑΜΗΛΑ';
  $('storage-note').textContent = storageWorks
    ? 'Το ρεκόρ αποθηκεύεται σε αυτόν τον browser.'
    : 'Ο browser δεν επιτρέπει αποθήκευση. Το ρεκόρ κρατιέται μόνο για αυτή τη συνεδρία.';
}
on('opt-sound', () => { save.sound = !save.sound; audio.setMuted(!save.sound); persist(save); renderSettings(); });
on('opt-motion', () => { save.motion = !save.motion; renderer.opts.reducedMotion = save.motion; persist(save); renderSettings(); });
on('opt-quality', () => {
  save.quality = save.quality === 'high' ? 'low' : 'high';
  renderer.setQuality(save.quality); persist(save); renderSettings();
});

/* ---------------- καταστάσεις ---------------- */
type State = 'title' | 'movie' | 'intro' | 'running' | 'paused' | 'ending' | 'over';
let state: State = 'title';
let debugOn = false;
let introShot = 0, introT = 0;
let titleT = 0;
let restartGuard = 0;

const INTRO: { text: string; dur: number }[] = [
  { text: '<span class="who">AGENT LIN</span>Τα λέμε τα μεσάνυχτα. Φέρε τη NOVA-9 😉', dur: 2.6 },
  { text: '<span class="who">Η ΣΥΖΥΓΟΣ</span>Ποια είναι η Νόβα;', dur: 2.3 },
  { text: 'Στην άλλη άκρη του εργοστασίου, μια βαλίτσα με αφρώδες υλικό.<br>Το κενό έχει ακριβώς το σχήμα της κάρτας.', dur: 2.4 }
];

/** Όλα τα εφέ της cutscene πίσω στην αρχική τους κατάσταση. */
function resetEnding(): void {
  introVideo.reset();
  cine.reset();
  audio.restore();
  renderer.shakeScale = 1;
  screens.over.classList.remove('cine-enter', 'cine-in', 'reduced');
}

function toMenu(): void {
  resetEnding();
  state = 'title';
  sim.reset();
  renderer.reset();
  audio.setFan(0, false, false);
  titleT = 0;
  $('title-best').textContent = save.best
    ? `Ρεκόρ ${save.best} · ${save.bestMeters} μ · ${save.bestChips} chips`
    : 'Καμία διαδρομή ακόμη';
  show('title', 'Αρχική οθόνη');
}

function startRun(withIntro: boolean): void {
  // δύο γρήγορα πατήματα στο «Ξανά» δεν φτιάχνουν δύο παρτίδες
  const now = performance.now();
  if (now - restartGuard < 350) return;
  restartGuard = now;

  audio.unlock();
  resetEnding();
  cine.prime();                         // μέσα στο click: ξεκλειδώνει το βίντεο σε Safari
  sim.reset(Math.floor(Math.random() * 1e9));
  renderer.reset();
  hintIndex = 0; hintUntil = 0;
  elHint.classList.remove('show');
  // ρητός μηδενισμός του HUD: αλλιώς το κουμπί OVERCLOCK κρατά την
  // κατάσταση της προηγούμενης παρτίδας με άδεια μπάρα
  lastCharge = -1; lastScore = -1; lastZone = -1; lastReady = false;
  elOc.disabled = true;
  elOc.classList.remove('active');
  for (const d of chargeDots) d.classList.remove('on');
  elWarn.classList.add('hidden');

  if (withIntro) {
    // Βίντεο εισαγωγής. Ξεκινά μέσα σε αυτό το click, ώστε να έχει ήχο.
    // Από πίσω ο renderer δείχνει ήδη το πρώτο καρέ της παρτίδας.
    state = 'movie';
    show(null, 'Εισαγωγή');
    hud.classList.add('cine-hide');
    introVideo.start({
      reducedMotion: save.motion || prefersReducedMotion.matches,
      sound: save.sound,
      onReveal: () => {
        if (state !== 'movie') return;
        state = 'intro';
        endIntro();
        hud.classList.remove('cine-hide');   // το HUD μπαίνει με fade
      },
      onFail: () => { if (state === 'movie') startTextIntro(); }
    });
  } else {
    beginPlay();
  }
}

/** Η παλιά εισαγωγή με κείμενο, όταν το βίντεο δεν μπορεί να παίξει. */
function startTextIntro(): void {
  hud.classList.remove('cine-hide');
  state = 'intro'; introShot = 0; introT = 0;
  $('intro-text').innerHTML = INTRO[0].text;
  show('intro', 'Εισαγωγή');
}

function beginPlay(): void {
  cine.preload();                       // το βίντεο τέλους φορτώνει από τώρα
  sim.start();
  state = 'running';
  show(null, 'Η παρτίδα ξεκίνησε');
  syncHud();
}

function endIntro(): void {
  if (state !== 'intro') return;
  save.seenIntro = true;
  persist(save);
  beginPlay();
}

function togglePause(): void {
  if (state === 'running') {
    sim.pause(); state = 'paused';
    audio.setFan(0, false, false);
    show('pause', 'Παύση');
  } else if (state === 'paused') {
    sim.resume(); state = 'running';
    show(null, 'Συνέχεια');
  }
}

/** Η καρτέλα κρύφτηκε: παύση, και η επιστροφή δίνει χρόνο στον παίκτη. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'running') togglePause();
});
addEventListener('blur', () => { if (state === 'running') togglePause(); });
addEventListener('resize', () => renderer.resize());
addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 220));

/* ---------------- τέλος παρτίδας ---------------- */
/** Η σύλληψη μόλις έγινε: slow motion, zoom, βίντεο, και μετά τα αποτελέσματα. */
function beginEnding(): void {
  state = 'ending';                     // από εδώ και πέρα κανένα πλήκτρο δεν κινεί τον ήρωα
  audio.setFan(0, false, false);
  recordResults();
  const reduced = save.motion || prefersReducedMotion.matches;
  cine.start({
    origin: renderer.heroOnScreen(sim),
    reducedMotion: reduced,
    sound: save.sound,
    onMusicFade: () => audio.fadeOut(0.8),
    onShowResults: () => showResults(reduced)
  });
}

/** Το ρεκόρ σώζεται αμέσως, πριν από οποιοδήποτε εφέ. */
let lastWasBest = false;
function recordResults(): void {
  const isBest = sim.score > save.best;
  save.best = Math.max(save.best, sim.score);
  save.bestMeters = Math.max(save.bestMeters, Math.floor(sim.distance));
  save.bestChips = Math.max(save.bestChips, sim.chips);
  persist(save);

  $('over-score').textContent = String(sim.score);
  $('over-meters').textContent = String(Math.floor(sim.distance));
  $('over-chips').textContent = String(sim.chips);
  $('over-best').textContent = String(save.best);
  $('over-cause').textContent = sim.causeText();
  $('over-line').textContent = sim.endingLine();
  $('screen-over').querySelector('h2')!.textContent = isBest ? 'ΝΕΟ ΡΕΚΟΡ' : 'ΣΕ ΠΡΟΛΑΒΑΝ';
  lastWasBest = isBest;
}

/** Fade-in με ελαφρύ slide από κάτω (CSS transition). */
function showResults(reduced: boolean): void {
  state = 'over';
  const el = screens.over;
  el.classList.remove('cine-in');
  el.classList.add('cine-enter');
  el.classList.toggle('reduced', reduced);
  show('over', `Τέλος. ${sim.causeText()}. Σκορ ${sim.score}.${lastWasBest ? ' Νέο ρεκόρ.' : ''}`);
  void el.offsetWidth;                  // ώστε το transition να ξεκινήσει από την αρχική τιμή
  el.classList.add('cine-in');
  setTimeout(() => $('btn-again').focus(), 60);
}

/* ---------------- ο βρόχος ---------------- */
let last = performance.now();
function frame(now: number): void {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;

  if (state === 'title') {
    titleT += dt;
    renderer.stageTitle(titleT, dt);
  } else if (state === 'intro') {
    introT += dt;
    renderer.stageIntro(introShot, introT);
    if (introT >= INTRO[introShot].dur) {
      introShot++; introT = 0;
      if (introShot >= INTRO.length) { endIntro(); }
      else $('intro-text').innerHTML = INTRO[introShot].text;
    }
  } else {
    if (state === 'running') sim.advance(dt);
    const events = sim.drain();
    for (const e of events) {
      switch (e.t) {
        case 'chip': audio.chip(e.combo); break;
        case 'charge-full': audio.chargeFull(); break;
        case 'jump': audio.jump(); break;
        case 'land': audio.land(e.hard); break;
        case 'slide': audio.slide(); break;
        case 'lin-lock': audio.lock(); break;
        case 'lin-strike': audio.grapple(); break;
        case 'lin-repel': audio.repel(); break;
        case 'wife-near': audio.steps(); break;
        case 'hit': audio.hit(); break;
        case 'destroy': audio.destroy(); break;
        case 'zone': audio.zone(); break;
        case 'oc-on': audio.chargeFull(); break;
        case 'over': audio.over(); break;
        default: break;
      }
    }
    if (state === 'ending') {
      // slow motion: ο renderer τρέχει με χρόνο που πέφτει στο μηδέν· όσο
      // το βίντεο καλύπτει την οθόνη δεν σχεδιάζεται τίποτα από πίσω
      renderer.shakeScale = cine.timeScale;
      if (cine.gameVisible) renderer.update(sim, dt * cine.timeScale, events);
    } else {
      renderer.update(sim, state === 'running' ? dt : 0, events);
    }
    if (cine.active) cine.tick(dt);
    if (introVideo.active) introVideo.tick(dt);
    if (state === 'running') {
      const s01 = (sim.speed - CONFIG.player.speed) / (CONFIG.player.maxSpeed - CONFIG.player.speed);
      audio.setFan(Math.max(0, Math.min(1, s01)), sim.ocActive, true);
      syncHud();
      syncHints();
      if (sim.phase === 'over') beginEnding();
    }
  }

  if (debugOn) {
    const st = renderer.stats();
    elDebug.textContent =
      `fps ${(1 / Math.max(dt, 0.001)).toFixed(0)}  κατάσταση ${state}\n` +
      `λωρίδα ${sim.player.lane}  x ${sim.player.x.toFixed(2)}  y ${sim.player.y.toFixed(2)}\n` +
      `ταχύτητα ${sim.speed.toFixed(1)}  μέτρα ${Math.floor(sim.distance)}\n` +
      `εμπόδια ${sim.track.obstacles.length}  chips ${sim.track.chips.length}  σειρές ${sim.track.rows.length}\n` +
      `αντικείμενα ${st.objects}  draw ${st.calls}  τρίγωνα ${st.tris}\n` +
      `lin ${sim.linPhase}/${sim.linLane}  κυνηγός ${sim.chase}  seed ${sim.seed}`;
  }
  requestAnimationFrame(frame);
}

// Γέφυρα για τα εργαλεία δοκιμής. Μόνο ανάγνωση κατάστασης, καμία λογική.
(window as unknown as { __gpurun: unknown }).__gpurun = {
  get sim() { return sim; },
  get state() { return state; },
  get cine() { return cine.debugState; },
  get intro() { return introVideo.debugState; }
};

toMenu();
requestAnimationFrame(frame);
