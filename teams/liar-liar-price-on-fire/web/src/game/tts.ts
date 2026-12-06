import { fetchSpeech } from "./api";
import { buildTrack, estimateSeconds, sampleTrack, type Mouth, type MouthTrack } from "./lipsync";

// Plays the vendor's lines and reports what his mouth should be doing. Three ways to speak, in order:
// the server voice; the browser's own voice when the server voice fails (demo mode); silent timing when muted.
export interface SayHooks {
  onStart?: (seconds: number) => void;
  onEnd?: () => void;
  /** The server voice was not available and the browser's own was used. */
  onFallback?: () => void;
}

const CLOSED: Mouth = { viseme: null, weight: 0, open: 0 };

export class VoicePlayer {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private cache = new Map<string, AudioBuffer>();
  private source: AudioBufferSourceNode | null = null;
  private track: MouthTrack | null = null;
  private startedAt = 0;
  private live = false;
  private token = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private abort: AbortController | null = null;
  private peak = 0.08;
  volume = 0.9;
  muted = false;
  /** Set once the server voice has failed, so later lines go straight to the browser's voice. */
  serverDown = false;

  /** Call from a click or key press so the browser lets audio play later. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.gain = this.ctx.createGain();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 512;
        this.buf = new Float32Array(this.analyser.fftSize);
        this.gain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
        this.applyGain();
      } catch {
        this.ctx = null;
      }
    }
    void this.ctx?.resume();
  }

  private applyGain() {
    if (this.gain) this.gain.gain.value = this.muted ? 0 : this.volume;
  }
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyGain();
  }
  setMuted(m: boolean) {
    this.muted = m;
    this.applyGain();
    if (m && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  }

  get speaking(): boolean {
    return this.track !== null;
  }

  stop() {
    this.token++;
    this.abort?.abort();
    this.abort = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.source) {
      this.source.onended = null;
      try {
        this.source.stop();
      } catch {
        /* not started */
      }
      this.source = null;
    }
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    this.track = null;
    this.live = false;
  }

  private finish(token: number, hooks: SayHooks) {
    if (token !== this.token) return;
    this.track = null;
    this.source = null;
    this.live = false;
    hooks.onEnd?.();
  }

  private timed(token: number, text: string, hooks: SayHooks, speakAloud: boolean) {
    const seconds = estimateSeconds(text);
    this.track = buildTrack(text, null, seconds);
    this.startedAt = performance.now() / 1000;
    this.live = false;
    hooks.onStart?.(seconds);
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      if (this.timer) clearTimeout(this.timer);
      this.finish(token, hooks);
    };
    if (speakAloud && typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined") {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-GB";
      u.rate = 1;
      u.volume = this.volume;
      u.onend = end;
      u.onerror = end;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      this.timer = setTimeout(end, seconds * 1000 + 6000);
    } else this.timer = setTimeout(end, seconds * 1000);
  }

  async say(roundId: string, index: number, text: string, hooks: SayHooks = {}): Promise<void> {
    this.stop();
    const token = this.token;
    if (this.muted) return this.timed(token, text, hooks, false);
    const key = `${roundId}:${index}`;
    let buffer = this.cache.get(key) ?? null;
    if (!buffer && this.ctx && !this.serverDown) {
      try {
        this.abort = new AbortController();
        const bytes = await fetchSpeech(roundId, index, this.abort.signal);
        if (token !== this.token) return;
        buffer = await this.ctx.decodeAudioData(bytes);
        this.cache.set(key, buffer);
        if (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value!);
      } catch (e) {
        if (token !== this.token) return;
        if (!(e instanceof DOMException && e.name === "AbortError")) this.serverDown = true;
      }
    }
    if (token !== this.token) return;
    if (!buffer || !this.ctx || !this.gain) {
      hooks.onFallback?.();
      return this.timed(token, text, hooks, true);
    }
    await this.ctx.resume().catch(() => undefined);
    if (token !== this.token) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.gain);
    src.onended = () => this.finish(token, hooks);
    this.source = src;
    this.track = buildTrack(text, buffer);
    this.startedAt = this.ctx.currentTime;
    this.live = true;
    src.start();
    hooks.onStart?.(buffer.duration);
  }

  /** Mouth shape right now; called every frame by the scene. */
  mouth(): Mouth {
    if (!this.track) return CLOSED;
    if (this.live && this.ctx && this.analyser && this.buf) {
      const t = this.ctx.currentTime - this.startedAt;
      let level: number | null = null;
      if (!this.muted && this.volume > 0.02) {
        this.analyser.getFloatTimeDomainData(this.buf);
        let s = 0;
        for (let i = 0; i < this.buf.length; i++) s += this.buf[i]! * this.buf[i]!;
        const rms = Math.sqrt(s / this.buf.length) / this.volume;
        this.peak = Math.max(this.peak * 0.999, rms, 0.05);
        level = Math.min(1, rms / (this.peak * 0.8));
      }
      return sampleTrack(this.track, t, level);
    }
    return sampleTrack(this.track, performance.now() / 1000 - this.startedAt, null);
  }
}

let shared: VoicePlayer | null = null;
export function voicePlayer(): VoicePlayer {
  shared ??= new VoicePlayer();
  return shared;
}
