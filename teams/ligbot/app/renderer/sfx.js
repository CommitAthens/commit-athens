// Sound effects synthesized with Web Audio: no files, no ElevenLabs characters.
// Quiet on purpose (master gain 0.12) so the voice stays on top.
// Usage: SFX.play('bonk' | 'ding' | 'modem' | 'trombone' | 'denied'). SFX.enabled = false mutes it.

const SFX = (() => {
  let ctx = null;
  let master = null;

  function audio() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.12;
      master.connect(ctx.destination);
    }
    return ctx;
  }

  // One oscillator note with a quick attack and a decay to silence.
  function tone({ type = 'sine', freq, to, start = 0, dur, vol = 1, filter }) {
    const c = audio();
    const t = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (filter) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      osc.connect(f);
      node = f;
    }
    node.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    return osc;
  }

  function noise({ start = 0, dur, vol = 0.5, band = 2000 }) {
    const c = audio();
    const t = c.currentTime + start;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = band;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(f).connect(gain).connect(master);
    src.start(t);
  }

  const sounds = {
    // Classic error bonk: a short falling thud.
    bonk() {
      tone({ type: 'triangle', freq: 220, to: 70, dur: 0.18 });
      tone({ type: 'sine', freq: 110, to: 50, dur: 0.22, vol: 0.6 });
    },
    // Fake notification: two bright notes.
    ding() {
      tone({ freq: 988, dur: 0.25, vol: 0.7 });
      tone({ freq: 1319, start: 0.11, dur: 0.45, vol: 0.6 });
    },
    // Dial-up modem screech, 2 s: dial tones, handshake warble, noise hiss.
    modem() {
      [697, 1209, 852, 1336, 941, 1477].forEach((f, i) => tone({ freq: f, start: i * 0.07, dur: 0.06, vol: 0.5 }));
      tone({ type: 'square', freq: 1200, to: 2400, start: 0.45, dur: 0.35, vol: 0.25, filter: 3000 });
      tone({ type: 'sawtooth', freq: 980, to: 1650, start: 0.8, dur: 0.4, vol: 0.2, filter: 2500 });
      for (let i = 0; i < 8; i++) tone({ type: 'square', freq: i % 2 ? 1070 : 1270, start: 1.2 + i * 0.05, dur: 0.05, vol: 0.2, filter: 2800 });
      noise({ start: 1.2, dur: 0.8, vol: 0.35, band: 1800 });
    },
    // Sad trombone: three falling notes and a long wobbly one.
    trombone() {
      const notes = [293.7, 277.2, 261.6];
      notes.forEach((f, i) => tone({ type: 'sawtooth', freq: f, start: i * 0.3, dur: 0.28, vol: 0.5, filter: 900 }));
      const last = tone({ type: 'sawtooth', freq: 246.9, start: 0.9, dur: 0.9, vol: 0.5, filter: 900 });
      const c = audio();
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 6;
      depth.gain.value = 6;
      lfo.connect(depth).connect(last.frequency);
      lfo.start(c.currentTime + 0.9);
      lfo.stop(c.currentTime + 1.85);
    },
    // "Ah-ah-ah" denial: three low buzzes.
    denied() {
      for (let i = 0; i < 3; i++) tone({ type: 'square', freq: 155, start: i * 0.2, dur: 0.14, vol: 0.35, filter: 1200 });
    },
  };

  return {
    enabled: true,
    names: Object.keys(sounds),
    play(name) {
      if (!this.enabled || !sounds[name]) return;
      try {
        const c = audio();
        if (c.state === 'suspended') c.resume();
        sounds[name]();
      } catch (e) {
        console.error('sfx failed', e);
      }
    },
  };
})();
