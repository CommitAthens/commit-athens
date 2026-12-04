// Synthesised sound effects: WebAudio oscillators and noise only.
// Lazily created, quiet, and never throws if audio is unavailable.

let ac = null;
let master = null;
let noiseBuf = null;
let enabled = true;

function ctx() {
  if (ac) return ac;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.25;
    master.connect(ac.destination);
    const len = ac.sampleRate;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ac = null;
  }
  return ac;
}

// tone: oscillator sweep from f0 to f1 with a short envelope
function tone(t, { type = 'sine', f0 = 440, f1 = f0, dur = 0.15, vol = 0.5, delay = 0 }) {
  const a = ac;
  const o = a.createOscillator();
  const g = a.createGain();
  const s = t + delay;
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), s);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + dur);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(vol, s + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  o.connect(g).connect(master);
  o.start(s);
  o.stop(s + dur + 0.05);
}

// noise burst through a filter
function noise(t, { dur = 0.2, vol = 0.5, type = 'lowpass', f0 = 1200, f1 = f0, q = 1, delay = 0 }) {
  const a = ac;
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  const s = t + delay;
  f.frequency.setValueAtTime(Math.max(20, f0), s);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(vol, s + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
  src.connect(f).connect(g).connect(master);
  src.start(s, Math.random() * 0.5);
  src.stop(s + dur + 0.05);
}

const SOUNDS = {
  punch: (t) => { noise(t, { dur: 0.12, vol: 0.8, f0: 900, f1: 200 }); tone(t, { type: 'sine', f0: 160, f1: 50, dur: 0.14, vol: 0.7 }); },
  kick: (t) => { tone(t, { type: 'sine', f0: 120, f1: 40, dur: 0.2, vol: 0.9 }); noise(t, { dur: 0.08, vol: 0.5, f0: 2000, f1: 400 }); },
  slap: (t) => { noise(t, { dur: 0.07, vol: 0.9, type: 'highpass', f0: 1500 }); tone(t, { type: 'triangle', f0: 600, f1: 200, dur: 0.06, vol: 0.3 }); },
  whoosh: (t) => noise(t, { dur: 0.3, vol: 0.4, type: 'bandpass', f0: 400, f1: 2500, q: 2 }),
  ko: (t) => {
    tone(t, { type: 'sawtooth', f0: 220, f1: 40, dur: 0.8, vol: 0.5 });
    noise(t, { dur: 0.5, vol: 0.6, f0: 600, f1: 80 });
    tone(t, { type: 'square', f0: 110, f1: 55, dur: 0.6, vol: 0.2, delay: 0.1 });
  },
  pop: (t) => tone(t, { type: 'sine', f0: 400, f1: 1200, dur: 0.08, vol: 0.5 }),
  spray: (t) => noise(t, { dur: 0.45, vol: 0.35, type: 'highpass', f0: 3000, f1: 4000 }),
  ding: (t) => { tone(t, { type: 'sine', f0: 1320, dur: 0.5, vol: 0.4 }); tone(t, { type: 'sine', f0: 2640, dur: 0.3, vol: 0.12 }); },
  boo: (t) => { tone(t, { type: 'sawtooth', f0: 180, f1: 120, dur: 0.7, vol: 0.25 }); tone(t, { type: 'sawtooth', f0: 186, f1: 116, dur: 0.7, vol: 0.2 }); },
  cheer: (t) => { noise(t, { dur: 0.9, vol: 0.4, type: 'bandpass', f0: 1200, f1: 1800, q: 0.7 }); [523, 659, 784].forEach((f, i) => tone(t, { type: 'triangle', f0: f, dur: 0.18, vol: 0.25, delay: i * 0.08 })); },
  tear: (t) => { for (let i = 0; i < 5; i++) noise(t, { dur: 0.06, vol: 0.5, type: 'bandpass', f0: 2500 + i * 300, q: 3, delay: i * 0.045 }); },
  zap: (t) => tone(t, { type: 'square', f0: 1800, f1: 120, dur: 0.18, vol: 0.3 }),
  fire: (t) => noise(t, { dur: 0.7, vol: 0.4, f0: 500, f1: 900, q: 0.5 }),
  shred: (t) => { tone(t, { type: 'sawtooth', f0: 90, f1: 70, dur: 0.6, vol: 0.25 }); noise(t, { dur: 0.6, vol: 0.4, type: 'bandpass', f0: 1800, q: 1.5 }); },
  coin: (t) => { tone(t, { type: 'square', f0: 988, dur: 0.08, vol: 0.2 }); tone(t, { type: 'square', f0: 1319, dur: 0.3, vol: 0.2, delay: 0.08 }); },
  alarm: (t) => { for (let i = 0; i < 4; i++) tone(t, { type: 'square', f0: i % 2 ? 660 : 880, dur: 0.14, vol: 0.18, delay: i * 0.15 }); },
  jump: (t) => tone(t, { type: 'square', f0: 250, f1: 700, dur: 0.15, vol: 0.18 }),
  land: (t) => { tone(t, { type: 'sine', f0: 140, f1: 60, dur: 0.1, vol: 0.5 }); noise(t, { dur: 0.06, vol: 0.3, f0: 600 }); },
  snore: (t) => { noise(t, { dur: 0.9, vol: 0.25, f0: 300, f1: 180, q: 4 }); tone(t, { type: 'sawtooth', f0: 70, f1: 60, dur: 0.9, vol: 0.12 }); },
};

export const sfx = {
  play(name, opts = {}) {
    if (!enabled) return;
    const fn = SOUNDS[name];
    if (!fn) return;
    try {
      const a = ctx();
      if (!a) return;
      if (a.state === 'suspended') a.resume().catch(() => {});
      if (opts.volume !== undefined) master.gain.value = 0.25 * opts.volume;
      else master.gain.value = 0.25;
      fn(a.currentTime + 0.01);
    } catch {
      /* audio is decoration; never break the show */
    }
  },
  setEnabled(on) {
    enabled = !!on;
  },
  names: Object.keys(SOUNDS),
};
