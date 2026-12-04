// Sound effects and the narrator voice for the host screen.
// - Sounds are made with the browser's Web Audio synth (no audio files).
// - The narrator uses the browser's built-in text-to-speech.
// Browsers only allow sound after a key press or click, so call unlock()
// when the host presses SPACE or clicks START.

let ctx: AudioContext | null = null;
let muted = false;

export function unlockSound() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (muted) window.speechSynthesis?.cancel();
  return muted;
}

// Play one tone. type: the wave shape. slideTo: end frequency (for "wooo" sounds).
function tone(
  frequency: number,
  seconds: number,
  { type = "square", volume = 0.12, delay = 0, slideTo }: {
    type?: OscillatorType;
    volume?: number;
    delay?: number;
    slideTo?: number;
  } = {},
) {
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds);
}

export const sfx = {
  click() {
    tone(900, 0.06, { volume: 0.08 });
  },
  correct() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, { delay: i * 0.08, type: "triangle", volume: 0.15 }));
  },
  wrong() {
    tone(140, 0.45, { type: "sawtooth", volume: 0.18 });
    tone(110, 0.45, { type: "sawtooth", volume: 0.18, delay: 0.05 });
  },
  nothing() {
    tone(300, 0.15, { type: "sine", volume: 0.1, slideTo: 200 });
  },
  newLevel() {
    tone(440, 0.08, { type: "triangle" });
    tone(880, 0.12, { type: "triangle", delay: 0.08 });
  },
  tick(urgent: boolean) {
    tone(urgent ? 1200 : 800, 0.04, { volume: urgent ? 0.1 : 0.05 });
  },
  bossHit() {
    tone(200, 0.3, { type: "square", volume: 0.2, slideTo: 60 });
  },
  win() {
    [523, 659, 784, 659, 784, 1047].forEach((f, i) =>
      tone(f, 0.25, { delay: i * 0.14, type: "triangle", volume: 0.18 }),
    );
  },
  lose() {
    // Sad trombone: four notes going down.
    [392, 370, 349, 294].forEach((f, i) =>
      tone(f, i === 3 ? 0.9 : 0.35, { delay: i * 0.38, type: "sawtooth", volume: 0.12, slideTo: i === 3 ? 260 : undefined }),
    );
  },
};

// ----- Narrator -----

let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  voice =
    voices.find((v) => v.lang.startsWith("en") && /male|daniel|david|george|guy/i.test(v.name)) ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null;
}

// Two priorities:
// - high: level lines and end lines. They always play and cut anything.
// - normal: small jokes. A normal line never cuts a high line that is still
//   speaking, and there is at most one normal line every 2.5 s.
let lineNumber = 0;
let highUntil = 0; // time when the last high line is (about) done
let lastNormalAt = 0;

export function say(text: string, high = false) {
  if (muted || typeof window === "undefined" || !window.speechSynthesis) return;
  const now = Date.now();
  if (!high) {
    if (now < highUntil) return;
    if (now - lastNormalAt < 2500) return;
    lastNormalAt = now;
  }
  if (!voice) pickVoice();
  window.speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  if (voice) line.voice = voice;
  line.lang = "en-US";
  line.rate = 1.05;
  line.pitch = 0.85;
  if (high) {
    // Guess the length, in case the browser never tells us the line ended.
    highUntil = now + 1000 + text.length * 70;
    const mine = ++lineNumber;
    const done = () => {
      if (mine === lineNumber) highUntil = 0;
    };
    line.onend = done;
    line.onerror = done;
  }
  window.speechSynthesis.speak(line);
}
