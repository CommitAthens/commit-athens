// Small sound effects for the phone controller (Web Audio synth, no audio files).
// Same style as lib/game/sound.ts, but quiet. There is ONE shared AudioContext for the
// phone: the ringtone in phone-trolls.tsx uses it too.
// Phones only allow sound after a tap, so call unlockPhoneAudio() inside a tap.

let ctx: AudioContext | null = null;
let muted = false;

export function unlockPhoneAudio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
}

// The shared context (null until the first unlock).
export function getPhoneAudio() {
  return ctx;
}

export function setPhoneMuted(value: boolean) {
  muted = value;
}

// Play one tone. slideTo: end frequency (for "whoosh" and "wah" sounds).
function tone(
  frequency: number,
  seconds: number,
  { type = "sine", volume = 0.1, delay = 0, slideTo }: {
    type?: OscillatorType;
    volume?: number;
    delay?: number;
    slideTo?: number;
  } = {},
) {
  // Not unlocked yet (or muted): stay silent.
  if (!ctx || ctx.state !== "running" || muted) return;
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

export const phoneSfx = {
  // Soft pop.
  tap() {
    tone(600, 0.06, { slideTo: 300, volume: 0.1 });
  },
  // Happy 3-note rise.
  correct() {
    [523, 659, 784].forEach((f, i) => tone(f, 0.12, { delay: i * 0.09, type: "triangle", volume: 0.1 }));
  },
  // Funny low bonk.
  wrong() {
    tone(220, 0.3, { type: "sawtooth", volume: 0.09, slideTo: 90 });
  },
  // Alert ding-ding.
  popup() {
    tone(1318, 0.12, { type: "triangle", volume: 0.1 });
    tone(1318, 0.18, { type: "triangle", volume: 0.1, delay: 0.16 });
  },
  // Whoosh down.
  pause() {
    tone(900, 0.35, { type: "sine", volume: 0.1, slideTo: 150 });
  },
  // Short fanfare.
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, { delay: i * 0.1, type: "triangle", volume: 0.1 }));
  },
  // Short sad trombone.
  lose() {
    [392, 370, 349].forEach((f, i) =>
      tone(f, i === 2 ? 0.4 : 0.15, { delay: i * 0.17, type: "sawtooth", volume: 0.08, slideTo: i === 2 ? 260 : undefined }),
    );
  },
};
