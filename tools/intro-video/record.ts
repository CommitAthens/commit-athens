/**
 * Παράγει το βίντεο εισαγωγής (src/assets/intro.mp4) από την ίδια τη μηχανή
 * του παιχνιδιού: ίδιοι χαρακτήρες, ίδιο εργοστάσιο, ίδια πλάνα με την
 * εισαγωγή του παιχνιδιού, με υπότιτλους, ειδοποίηση κινητού και μουσική.
 *
 * Το τελευταίο καρέ είναι ακριβώς το κάδρο του παιχνιδιού (κάμερα πίσω από
 * τον ήρωα, χωρίς μαύρες μπάρες), ώστε το crossfade προς το παιχνίδι να
 * φαίνεται συνεχές.
 *
 * Χρήση: `npm run record:intro` (ανοίγει αυτή τη σελίδα σε Chrome και σώζει
 * το αποτέλεσμα). Δεν είναι μέρος του παιχνιδιού.
 */
import { Renderer } from '../../src/view/Renderer.ts';

const W = 1280, H = 720;
export const DURATION = 11.8;

/* ---------------- χρονολόγιο (δευτερόλεπτα) ---------------- */
const CUT_B = 2.2, CUT_C = 5.4, CUT_D = 8.6;
const PING = 2.75, STING = 5.62, GLIDE = CUT_D + 0.9, HIT = 10.9;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** 0→1 μέσα στο [a, a+fin], 1, μετά 1→0 μέσα στο [b-fout, b] */
const window01 = (t: number, a: number, b: number, fin = 0.3, fout = 0.3) =>
  Math.min(ease(seg(t, a, a + fin)), 1 - ease(seg(t, b - fout, b)));

/* ---------------- σκηνή ---------------- */
const gl = document.getElementById('gl') as HTMLCanvasElement;
const comp = document.getElementById('comp') as HTMLCanvasElement;
const g = comp.getContext('2d')!;
const renderer = new Renderer(gl);
renderer.setQuality('high');
renderer.resize();

let lastT = 0;
function renderScene(t: number): void {
  const dt = Math.max(0, t - lastT); lastT = t;
  if (t < CUT_B) renderer.stageTitle(1.4 + t * 0.9, dt);
  else if (t < CUT_C) renderer.stageIntro(0, t - CUT_B);
  else if (t < CUT_D) renderer.stageIntro(1, t - CUT_C);
  else renderer.stageIntro(2, t - CUT_D);
  g.drawImage(gl, 0, 0, W, H);
}

/* ---------------- γραφικά επικάλυψης ---------------- */
const FONT = '"Inter","SF Pro Display","Segoe UI",system-ui,sans-serif';

function roundRect(x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function letterbox(t: number): void {
  const bar = 70 * (1 - ease(seg(t, HIT, HIT + 0.6)));
  if (bar <= 0.5) return;
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, bar);
  g.fillRect(0, H - bar, W, bar);
}

/** Υπότιτλος σε στυλ με το κλιπ του game over: χρυσή ετικέτα, λευκό κείμενο. */
function subtitle(label: string, text: string, a: number): void {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const y = H - 70 - 34;
  if (label) {
    g.font = `800 21px ${FONT}`;
    g.letterSpacing = '4px';
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.85)';
    g.strokeText(label, W / 2, y - 52);
    g.fillStyle = '#e8c76a';
    g.fillText(label, W / 2, y - 52);
  }
  g.letterSpacing = '0px';
  g.font = `700 40px ${FONT}`;
  g.lineJoin = 'round';
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,.9)';
  g.strokeText(text, W / 2, y);
  g.fillStyle = '#fff';
  g.fillText(text, W / 2, y);
  g.restore();
}

function caption(text: string, a: number): void {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.textAlign = 'left';
  g.font = `700 15px ${FONT}`;
  g.letterSpacing = '5px';
  g.fillStyle = '#d98b4a';
  g.fillText(text, 64, H - 70 - 30);
  g.restore();
}

/** Ειδοποίηση κινητού που γλιστρά από πάνω. */
function notification(t: number): void {
  const inK = ease(seg(t, PING, PING + 0.45));
  const a = Math.min(inK, 1 - ease(seg(t, CUT_C - 0.25, CUT_C)));
  if (a <= 0) return;
  const w = 560, h = 112, x = W - w - 56;
  const y = -h + (70 + 26 + h) * inK;
  g.save();
  g.globalAlpha = a;
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
  roundRect(x, y, w, h, 22);
  g.fillStyle = 'rgba(22,27,34,.94)';
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.stroke();
  // εικονίδιο
  roundRect(x + 20, y + 22, 44, 44, 11);
  g.fillStyle = '#4ade80'; g.fill();
  g.fillStyle = '#04140b'; g.font = `900 24px ${FONT}`; g.textAlign = 'center';
  g.fillText('L', x + 42, y + 53);
  // κείμενα
  g.textAlign = 'left';
  g.fillStyle = '#4ade80'; g.font = `800 15px ${FONT}`; g.letterSpacing = '2px';
  g.fillText('AGENT LIN', x + 82, y + 38);
  g.letterSpacing = '0px';
  g.fillStyle = '#9aa7b8'; g.font = `500 14px ${FONT}`; g.textAlign = 'right';
  g.fillText('τώρα', x + w - 22, y + 38);
  g.textAlign = 'left'; g.fillStyle = '#e9eef5'; g.font = `600 21px ${FONT}`;
  g.fillText('Τα λέμε τα μεσάνυχτα. Φέρε τη NOVA-9 😉', x + 82, y + 76);
  g.restore();
}

function logo(t: number): void {
  const k = ease(seg(t, HIT, HIT + 0.5));
  if (k <= 0) return;
  g.save();
  g.globalAlpha = k;
  g.translate(W / 2, 236);
  const s = 1.1 - 0.1 * k;
  g.scale(s, s);
  g.textAlign = 'center';
  g.font = `900 116px ${FONT}`;
  g.letterSpacing = '-3px';
  const grd = g.createLinearGradient(0, -100, 0, 10);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.55, '#7fe0a4'); grd.addColorStop(1, '#16a34a');
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 28;
  g.fillStyle = grd;
  g.fillText('GPU RUN', 0, 0);
  g.shadowBlur = 0;
  g.font = `700 22px ${FONT}`;
  g.letterSpacing = '9px';
  g.fillStyle = '#d98b4a';
  g.fillText('MIDNIGHT DELIVERY', 0, 46);
  g.restore();
}

function dips(t: number): void {
  // σύντομο βύθισμα στο μαύρο σε κάθε κόψιμο, και fade-in στην αρχή
  let a = 1 - ease(seg(t, 0, 0.7));
  for (const c of [CUT_B, CUT_C, CUT_D]) a = Math.max(a, 1 - Math.abs(t - c) / 0.14);
  if (a <= 0) return;
  g.fillStyle = `rgba(0,0,0,${clamp01(a)})`;
  g.fillRect(0, 0, W, H);
}

function drawFrame(t: number): void {
  renderScene(t);
  caption('ΕΡΓΟΣΤΑΣΙΟ NOVA  ·  23:58', window01(t, 0.5, CUT_B - 0.05, 0.5, 0.25));
  notification(t);
  subtitle('Η ΣΥΖΥΓΟΣ', 'Ποια είναι η Νόβα;', window01(t, STING + 0.3, CUT_D - 0.1, 0.25, 0.3));
  subtitle('', 'Το κενό στη βαλίτσα έχει ακριβώς το σχήμα της κάρτας.',
           window01(t, CUT_D + 0.15, GLIDE + 0.55, 0.25, 0.3));
  letterbox(t);
  logo(t);
  dips(t);
}

/* ---------------- ήχος (Web Audio, όλα συνθετικά) ---------------- */
function score(ac: AudioContext, out: AudioNode, t0: number): void {
  const master = ac.createGain();
  master.gain.value = 0.9;
  master.connect(out);

  const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const tone = (at: number, f: number, dur: number, type: OscillatorType, vol: number, bendTo?: number, lp?: number) => {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0 + at);
    if (bendTo) o.frequency.exponentialRampToValueAtTime(bendTo, t0 + at + dur);
    gn.gain.setValueAtTime(0.0001, t0 + at);
    gn.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    let node: AudioNode = o;
    if (lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; o.connect(f2); node = f2; }
    node.connect(gn); gn.connect(master);
    o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
  };
  const noise = (at: number, dur: number, vol: number, f: number, q: number, sweepTo?: number) => {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f, t0 + at);
    if (sweepTo) bp.frequency.exponentialRampToValueAtTime(sweepTo, t0 + at + dur);
    const gn = ac.createGain();
    if (sweepTo) {
      gn.gain.setValueAtTime(0.0001, t0 + at);
      gn.gain.exponentialRampToValueAtTime(vol, t0 + at + dur);
    } else {
      gn.gain.setValueAtTime(vol, t0 + at);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    }
    s.connect(bp); bp.connect(gn); gn.connect(master);
    s.start(t0 + at); s.stop(t0 + at + dur + 0.05);
  };
  const kick = (at: number, vol = 0.5) => { tone(at, 120, 0.32, 'sine', vol, 42); noise(at, 0.04, vol * 0.4, 2500, 0.8); };

  // βόμβος εργοστασίου σε όλη τη διάρκεια
  const hum = ac.createOscillator(), humF = ac.createBiquadFilter(), humG = ac.createGain();
  hum.type = 'sawtooth'; hum.frequency.value = 55;
  humF.type = 'lowpass'; humF.frequency.value = 180;
  humG.gain.setValueAtTime(0.0001, t0);
  humG.gain.exponentialRampToValueAtTime(0.09, t0 + 1.2);
  humG.gain.setValueAtTime(0.09, t0 + HIT);
  humG.gain.exponentialRampToValueAtTime(0.0001, t0 + DURATION);
  hum.connect(humF); humF.connect(humG); humG.connect(master);
  hum.start(t0); hum.stop(t0 + DURATION + 0.1);

  // ρολόι στο εγκαθιδρυτικό πλάνο
  for (let at = 0.3; at < CUT_B; at += 0.5) noise(at, 0.03, 0.12, 3800, 6);

  // ειδοποίηση κινητού
  tone(PING, 1318, 0.16, 'sine', 0.22);
  tone(PING + 0.12, 1760, 0.26, 'sine', 0.2);

  // «Ποια είναι η Νόβα;» — δραματικό χτύπημα
  tone(STING, 70, 1.6, 'sine', 0.6, 34);
  tone(STING, 233, 1.3, 'sawtooth', 0.09, undefined, 900);
  tone(STING, 247, 1.3, 'sawtooth', 0.09, undefined, 900);
  noise(STING, 0.5, 0.18, 400, 0.7);

  // παλμός που επιταχύνει προς το τρέξιμο
  let at = CUT_D + 0.1, gap = 0.46;
  while (at < HIT - 0.05) { kick(at, 0.42); at += gap; gap = Math.max(0.2, gap * 0.88); }
  noise(GLIDE - 0.4, HIT - GLIDE + 0.4, 0.22, 300, 1.2, 4200);

  // το λογότυπο
  kick(HIT, 0.75);
  noise(HIT, 1.1, 0.3, 1800, 0.5);
  for (const f of [110, 165, 220]) tone(HIT, f, 0.9, 'sawtooth', 0.11, undefined, 1400);
}

/* ---------------- εγγραφή ---------------- */
async function record(): Promise<string> {
  // ζέσταμα: κάθε πλάνο μία φορά, ώστε να μεταγλωττιστούν οι shaders
  for (const t of [0.5, 3, 6, 9, 11]) { lastT = t; renderScene(t); }
  lastT = 0;
  await new Promise(r => setTimeout(r, 300));

  const mime = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4']
    .find(m => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('Ο browser δεν γράφει mp4 (χρειάζεται Chrome ≥ 126).');

  const ac = new AudioContext();
  await ac.resume();
  const dest = ac.createMediaStreamDestination();
  const stream = new MediaStream([
    ...comp.captureStream(30).getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 160_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };

  drawFrame(0);
  rec.start(250);
  const t0 = ac.currentTime + 0.05;
  score(ac, dest, t0);
  const start = performance.now() + 50;
  let frames = 0;

  await new Promise<void>(done => {
    const loop = () => {
      const t = Math.max(0, (performance.now() - start) / 1000);
      drawFrame(Math.min(t, DURATION));
      frames++;
      if (t < DURATION + 0.15) requestAnimationFrame(loop);
      else { rec.onstop = () => done(); rec.stop(); }
    };
    requestAnimationFrame(loop);
  });
  await ac.close();

  const blob = new Blob(chunks, { type: mime });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  console.log(`[intro] ${frames} καρέ σε ${DURATION}s, ${mime}, ${buf.length} bytes`);
  return btoa(s);
}

/** Προεπισκόπηση ενός καρέ: ?t=6.2 */
const preview = new URLSearchParams(location.search).get('t');
if (preview !== null) { lastT = +preview; drawFrame(+preview); }

(window as unknown as { __recordIntro: () => Promise<string> }).__recordIntro = record;
(window as unknown as { __drawIntro: (t: number) => void }).__drawIntro = (t: number) => { lastT = t - 1 / 30; drawFrame(t); };
