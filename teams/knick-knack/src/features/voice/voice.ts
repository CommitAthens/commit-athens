import { setMouthOpen } from "../face/faceState";

/**
 * Taunts recorded with ElevenLabs, cut into public/sounds/01..19.m4a.
 * Numbers match the script order (see docs/SPEC.md "Voice lines").
 */
const LINES = {
  idle: [1, 2, 3], // "Hello? I'm not going to move myself." ...
  score: [4, 5, 6, 7], // "Wow. One ring. Call the newspapers." ...
  miss: [8, 9, 10], // "So close! Just kidding..." ...
  fast: [11, 12, 13], // "Whoa, whoa! I get motion sick!" ...
  small: [14, 15], // "Hey! I'm shrinking here!" ...
  gameover: [16, 17, 18], // "That's it? That's your score?" ...
  hello: [19], // "Oh no. You again. Let's get this over with."
} as const;

export type VoiceEvent = keyof typeof LINES;

/** Minimum quiet time between two lines, so it doesn't chatter. */
const GAP_MS = 1500;
/** How strongly loudness opens the mouth. */
const MOUTH_GAIN = 6;

let ctx: AudioContext | null = null;
let current: AudioBufferSourceNode | null = null;
let busyUntil = 0;
let pending: VoiceEvent | null = null;
const lastPlayed: Partial<Record<VoiceEvent, number>> = {};
const buffers = new Map<number, Promise<AudioBuffer>>();

const url = (n: number) => `/sounds/${String(n).padStart(2, "0")}.m4a`;

function load(n: number) {
  let p = buffers.get(n);
  if (!p && ctx) {
    const audio = ctx;
    p = fetch(url(n))
      .then((r) => r.arrayBuffer())
      .then((b) => audio.decodeAudioData(b));
    buffers.set(n, p);
  }
  return p;
}

/**
 * Browsers only allow sound after a click/tap/key press. This creates the AudioContext
 * on the first one, preloads every clip, and plays anything that was waiting.
 */
function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    Object.values(LINES)
      .flat()
      .forEach((n) => void load(n));
  }
  void ctx.resume().then(() => {
    if (!pending) return;
    const e = pending;
    pending = null;
    say(e);
  });
}
if (typeof window !== "undefined") {
  for (const type of ["pointerdown", "keydown"] as const)
    window.addEventListener(type, unlock, { capture: true });
}

/**
 * Speak a random line for this event. Skipped if it is already talking, unless
 * `interrupt` is set (e.g. game over). Before the first click, the line waits.
 */
export function say(event: VoiceEvent, opts: { interrupt?: boolean } = {}) {
  if (!ctx || ctx.state !== "running") {
    pending = event;
    return;
  }
  const now = performance.now();
  if (!opts.interrupt && now < busyUntil) return;

  const options = LINES[event];
  const choices =
    options.length > 1
      ? options.filter((n) => n !== lastPlayed[event])
      : options;
  const n = choices[Math.floor(Math.random() * choices.length)];
  lastPlayed[event] = n;
  busyUntil = now + 10_000; // until we know the clip length

  const audio = ctx;
  void load(n)
    ?.then((buffer) => {
      current?.stop();
      const src = audio.createBufferSource();
      src.buffer = buffer;
      const analyser = audio.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser).connect(audio.destination);
      current = src;
      busyUntil = performance.now() + buffer.duration * 1000 + GAP_MS;

      // Lip sync: mouth follows loudness
      const samples = new Float32Array(analyser.fftSize);
      let raf = 0;
      const sync = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const v of samples) sum += v * v;
        setMouthOpen(Math.sqrt(sum / samples.length) * MOUTH_GAIN);
        raf = requestAnimationFrame(sync);
      };
      src.onended = () => {
        cancelAnimationFrame(raf);
        if (current === src) {
          current = null;
          setMouthOpen(null);
        }
      };
      src.start();
      sync();
    })
    .catch((err: unknown) => {
      console.warn(`[voice] could not play ${url(n)}`, err);
      busyUntil = 0;
    });
}

export function isSpeaking() {
  return current !== null;
}
