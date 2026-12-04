/**
 * Ήχος (ανάθεση 16). Όλα συντίθενται με Web Audio — καμία εξωτερική πηγή.
 * Ο βόμβος των ανεμιστήρων είναι ένας και μόνο ένας: δημιουργείται μία φορά
 * και απλώς αλλάζει ένταση, ώστε να μη διπλασιάζεται στα restarts.
 */
export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fanGain: GainNode | null = null;
  private fanOsc: OscillatorNode | null = null;
  private fanFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  /** Ο ήχος ξεκινά μόνο μετά από πράξη του παίκτη. */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.ctx.destination);
      this.buildNoise();
      this.buildFan();
    } catch {
      this.ctx = null;           // χωρίς ήχο το παιχνίδι συνεχίζει κανονικά
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.master.context.currentTime);
      this.master.gain.value = m ? 0 : 0.9;
    }
  }

  /** Ομαλό σβήσιμο όλου του ήχου του παιχνιδιού (cutscene τέλους). */
  fadeOut(seconds: number): void {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    // εκθετική προσέγγιση: στο ~2% της έντασης μέσα στον ζητούμενο χρόνο
    g.setTargetAtTime(0, now, seconds / 4);
  }

  /** Επαναφορά της έντασης μετά από fadeOut, σεβόμενο τη σίγαση. */
  restore(): void { this.setMuted(this.muted); }

  private buildNoise(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.7);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }

  private buildFan(): void {
    if (!this.ctx || !this.master) return;
    this.fanOsc = this.ctx.createOscillator();
    this.fanOsc.type = 'sawtooth';
    this.fanOsc.frequency.value = 68;
    this.fanFilter = this.ctx.createBiquadFilter();
    this.fanFilter.type = 'lowpass';
    this.fanFilter.frequency.value = 320;
    this.fanGain = this.ctx.createGain();
    this.fanGain.gain.value = 0;
    this.fanOsc.connect(this.fanFilter);
    this.fanFilter.connect(this.fanGain);
    this.fanGain.connect(this.master);
    this.fanOsc.start();
  }

  /** Ο βόμβος ακολουθεί την ταχύτητα· στο OVERCLOCK ανεβαίνει ο τόνος. */
  setFan(speed01: number, overclock: boolean, running: boolean): void {
    if (!this.ctx || !this.fanGain || !this.fanOsc || !this.fanFilter) return;
    const now = this.ctx.currentTime;
    const target = running ? (overclock ? 0.16 : 0.07) : 0;
    this.fanGain.gain.setTargetAtTime(target, now, 0.18);
    this.fanOsc.frequency.setTargetAtTime(
      overclock ? 180 + speed01 * 60 : 62 + speed01 * 36, now, overclock ? 0.12 : 0.5);
    this.fanFilter.frequency.setTargetAtTime(overclock ? 1500 : 340, now, 0.25);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, bend = 0): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + bend), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, freq: number, q = 1): void {
    if (!this.ctx || !this.master || !this.noise) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  }

  /* --- τα cues --- */
  /** Κρυστάλλινο διπλό χτύπημα, ανεβαίνει με το σερί. */
  chip(combo: number): void {
    const base = 1180 + Math.min(10, combo) * 42;
    this.tone(base, 0.06, 'triangle', 0.14);
    setTimeout(() => this.tone(base * 1.5, 0.07, 'triangle', 0.11), 42);
  }
  chargeFull(): void {
    [660, 880, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'square', 0.1), i * 70));
  }
  jump(): void { this.tone(300, 0.14, 'sine', 0.16, 240); this.hiss(0.07, 0.06, 900); }
  land(hard: boolean): void { this.hiss(hard ? 0.14 : 0.08, hard ? 0.16 : 0.08, 260, 0.8); }
  slide(): void { this.hiss(0.42, 0.14, 2100, 0.7); }
  /** Μηχανικό κλικ όταν κλειδώνει η αρπάγη. */
  lock(): void {
    this.tone(1500, 0.035, 'square', 0.13);
    setTimeout(() => this.tone(950, 0.05, 'square', 0.11), 50);
  }
  grapple(): void { this.tone(140, 0.3, 'sawtooth', 0.16, -70); this.hiss(0.2, 0.1, 500); }
  repel(): void {
    this.tone(220, 0.26, 'square', 0.14, 620);
    setTimeout(() => this.tone(1400, 0.18, 'triangle', 0.1, -800), 80);
  }
  /** Δύο πατήματα από πίσω όταν πλησιάζει η σύζυγος. */
  steps(): void {
    this.hiss(0.08, 0.14, 180, 1.2);
    setTimeout(() => this.hiss(0.08, 0.12, 170, 1.2), 150);
  }
  hit(): void { this.hiss(0.26, 0.26, 240, 0.6); this.tone(90, 0.3, 'sawtooth', 0.16, -40); }
  destroy(): void { this.hiss(0.2, 0.2, 1200, 0.5); this.tone(180, 0.16, 'square', 0.1, -90); }
  over(): void {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.14), i * 150));
  }
  click(): void { this.tone(620, 0.04, 'square', 0.1); }
  zone(): void { this.tone(520, 0.2, 'sine', 0.1, 260); }
}
