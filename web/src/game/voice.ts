import type { Transcript } from "./api";
import type { DeliveryCues, Expression } from "./types";

// Push-to-talk capture. Loudness is sampled here in the browser while the key is held; the recording itself is
// only handed back to be sent for transcription. Nothing is kept after the turn.
export interface Capture {
  clip: Blob;
  seconds: number;
  /** Loudness (RMS, 0..1) every FRAME_MS while recording. */
  rms: Float32Array;
}

const FRAME_MS = 20;
export const MAX_SECONDS = 20;
const MIN_SECONDS = 0.35;

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

export type MicState = "idle" | "ready" | "denied" | "unavailable";

export class Mic {
  state: MicState = "idle";
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private frames: number[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private live = 0;

  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
  }

  async ensure(): Promise<boolean> {
    if (this.state === "ready" && this.stream?.active) return true;
    if (!Mic.supported()) {
      this.state = "unavailable";
      return false;
    }
    try {
      // Automatic gain is off so that "quiet" and "loud" mean what the speaker did.
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } });
      const Ctx = window.AudioContext;
      this.ctx = new Ctx();
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.buf = new Float32Array(this.analyser.fftSize);
      src.connect(this.analyser);
      this.state = "ready";
      return true;
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      this.state = name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable";
      return false;
    }
  }

  get recording(): boolean {
    return this.rec !== null;
  }

  /** Live loudness 0..1 for the meter in the talk button. */
  level(): number {
    return this.live;
  }

  private sample(): number {
    if (!this.analyser || !this.buf) return 0;
    this.analyser.getFloatTimeDomainData(this.buf);
    let s = 0;
    for (let i = 0; i < this.buf.length; i++) s += this.buf[i]! * this.buf[i]!;
    return Math.sqrt(s / this.buf.length);
  }

  start(onLimit: () => void): boolean {
    if (this.state !== "ready" || !this.stream || this.rec) return false;
    void this.ctx?.resume();
    const mime = pickMime();
    try {
      this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
    } catch {
      this.rec = null;
      return false;
    }
    this.chunks = [];
    this.frames = [];
    this.rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.rec.start();
    this.startedAt = performance.now();
    this.timer = setInterval(() => {
      const v = this.sample();
      this.frames.push(v);
      this.live = Math.min(1, v * 6);
      if (performance.now() - this.startedAt > MAX_SECONDS * 1000) onLimit();
    }, FRAME_MS);
    return true;
  }

  private clearTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.live = 0;
  }

  /** Stops and returns the clip, or null when it was too short to be speech. */
  stop(): Promise<Capture | null> {
    const rec = this.rec;
    if (!rec) return Promise.resolve(null);
    this.rec = null;
    this.clearTimer();
    const seconds = (performance.now() - this.startedAt) / 1000;
    const frames = Float32Array.from(this.frames);
    return new Promise((resolve) => {
      rec.onstop = () => {
        const clip = new Blob(this.chunks, { type: rec.mimeType || "audio/webm" });
        this.chunks = [];
        resolve(seconds < MIN_SECONDS || clip.size < 800 ? null : { clip, seconds, rms: frames });
      };
      try {
        rec.stop();
      } catch {
        resolve(null);
      }
    });
  }

  cancel() {
    const rec = this.rec;
    this.rec = null;
    this.clearTimer();
    this.chunks = [];
    if (rec) {
      rec.onstop = null;
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    }
  }

  release() {
    this.cancel();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.analyser = null;
    if (this.state === "ready") this.state = "idle";
  }
}

// ---- Delivery cues ---------------------------------------------------------------------------------------------

const FILLER = /\b(um+|uh+|uhm+|er+m?|hmm+|maybe|perhaps|possibly|i guess|i suppose|i think|sort of|kind of|i don'?t know|if that'?s ok(ay)?|i mean)\b/gi;
const LAUGH_TEXT = /(\(|\[)\s*(laugh\w*|chuckl\w*|giggl\w*)\s*(\)|\])|\b(ha){2,}h?\b|\b(he){2,}\b|\blol\b/i;
const TAGS = /(\(|\[)[^)\]]{0,24}(\)|\])/g;

/** Removes sound tags such as "(laughs)" that the transcriber may add, keeping what was said. */
export function cleanTranscript(text: string): string {
  return text.replace(TAGS, " ").replace(/\s+/g, " ").trim();
}

const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-5));

function acoustic(rms: Float32Array) {
  const n = rms.length;
  if (n < 8) return null;
  const levels = Array.from(rms, db);
  const sorted = [...levels].sort((a, b) => a - b);
  const floor = sorted[Math.floor(n * 0.1)]!;
  const peak = sorted[Math.floor(n * 0.95)]!;
  const gate = Math.max(floor + 9, Math.min(-52, peak - 6), peak - 22);
  const voiced = levels.map((l) => l > gate);
  const first = voiced.indexOf(true);
  const last = voiced.lastIndexOf(true);
  if (first < 0) return null;
  let sum = 0, count = 0, sq = 0;
  for (let i = first; i <= last; i++) if (voiced[i]) { sum += levels[i]!; count++; }
  const mean = sum / count;
  for (let i = first; i <= last; i++) if (voiced[i]) sq += (levels[i]! - mean) ** 2;
  // Runs of sound and silence between the first and last voiced frame.
  const runs: { on: boolean; ms: number }[] = [];
  for (let i = first; i <= last; i++) {
    const r = runs[runs.length - 1];
    if (r && r.on === voiced[i]) r.ms += FRAME_MS;
    else runs.push({ on: voiced[i]!, ms: FRAME_MS });
  }
  let longestGap = 0, pauseMs = 0, bursts = 0, bestBursts = 0;
  for (const r of runs) {
    if (!r.on) {
      longestGap = Math.max(longestGap, r.ms);
      if (r.ms >= 300) pauseMs += r.ms;
      if (r.ms > 260) bursts = 0;
    } else if (r.ms >= 60 && r.ms <= 220) {
      bursts++;
      bestBursts = Math.max(bestBursts, bursts);
    } else bursts = 0;
  }
  return { mean, spread: Math.sqrt(sq / count), longestGap, speakingMs: (last - first + 1) * FRAME_MS - pauseMs, bursts: bestBursts };
}

export function analyseDelivery(cap: Capture, tr: Transcript | null, rawText: string, expression: Expression | null): DeliveryCues {
  const text = cleanTranscript(rawText);
  const words = text.split(/\s+/).filter(Boolean);
  const a = acoustic(cap.rms);
  const cues: DeliveryCues = { source: "voice", expression };

  // Pace and pauses: word timings from the transcript when it has them, loudness gaps otherwise.
  let speakingS = a ? a.speakingMs / 1000 : cap.seconds;
  let longestGapS = a ? a.longestGap / 1000 : 0;
  const timed = tr?.words.filter((w) => /\w/.test(w.text) && !TAGS.test(w.text) && w.end > w.start) ?? [];
  TAGS.lastIndex = 0;
  if (timed.length >= 3) {
    let gapSum = 0, maxGap = 0;
    for (let i = 1; i < timed.length; i++) {
      const g = timed[i]!.start - timed[i - 1]!.end;
      if (g > 0.35) gapSum += g;
      maxGap = Math.max(maxGap, g);
    }
    speakingS = Math.max(0.3, timed[timed.length - 1]!.end - timed[0]!.start - gapSum);
    longestGapS = Math.max(maxGap, 0);
  }
  if (words.length >= 3 && speakingS > 0.4) {
    const wps = words.length / speakingS;
    cues.pace = wps < 2 ? "slow" : wps > 3.5 ? "fast" : "steady";
  } else cues.pace = "steady";
  cues.longPause = longestGapS >= 1.1;

  if (a) cues.volume = a.mean < -40 ? "quiet" : a.mean > -20 ? "loud" : "normal";
  else cues.volume = "normal";

  cues.laugh = LAUGH_TEXT.test(rawText) || (a !== null && a.bursts >= 4 && words.length <= 6);

  const fillers = (text.match(FILLER) ?? []).length;
  const asks = /\?\s*$/.test(text);
  const steady = a ? a.spread < 7.5 : true;
  if (cues.laugh) cues.tone = "playful";
  else if (fillers >= 2 || (fillers >= 1 && (cues.longPause || cues.volume === "quiet" || asks)) || (cues.longPause && (cues.volume === "quiet" || asks))) cues.tone = "hesitant";
  else if (!cues.longPause && fillers === 0 && !asks && cues.pace !== "fast" && cues.volume !== "quiet" && steady) cues.tone = "firm";
  else cues.tone = "flat";

  cues.mood = moodOf(cues);
  return cues;
}

/** "Sounds tense" or "Sounds relaxed" only when several cues agree; otherwise nothing is claimed. */
export function moodOf(c: DeliveryCues): "tense" | "relaxed" | null {
  let tense = 0, relaxed = 0;
  if (c.pace === "fast") tense++;
  if (c.pace === "steady" || c.pace === "slow") relaxed++;
  if (c.tone === "hesitant") tense++;
  if (c.tone === "firm" || c.tone === "playful") relaxed++;
  if (c.longPause) tense++;
  if (c.volume === "quiet") tense++;
  if (c.volume === "normal") relaxed++;
  if (c.expression === "frowning") tense++;
  if (c.expression === "smiling") relaxed++;
  if (tense >= 2 && tense > relaxed) return "tense";
  if (relaxed >= 3 && tense === 0) return "relaxed";
  return null;
}

const CAP = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const EXPRESSION_LABEL: Record<Expression, string> = { smiling: "Smiling", raised: "Raised eyebrows", frowning: "Frowning", neutral: "Neutral" };

/** The readout shown after a turn and in the replay: [label, value] pairs. */
export function cueParts(c: DeliveryCues | null): [string, string][] {
  if (!c) return [];
  const out: [string, string][] = [];
  if (c.source === "text") out.push(["Input", "Typed"]);
  if (c.pace) out.push(["Pace", CAP(c.pace)]);
  if (c.volume) out.push(["Volume", CAP(c.volume)]);
  if (c.tone) out.push(["Tone", CAP(c.tone)]);
  if (c.laugh) out.push(["Laugh", "Yes"]);
  if (c.longPause) out.push(["Pause", "Long"]);
  if (c.expression) out.push(["Face", EXPRESSION_LABEL[c.expression]]);
  return out;
}

// ---- Browser speech recognition (demo mode fallback) -----------------------------------------------------------

interface RecLike {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}

export class BrowserStt {
  private rec: RecLike | null = null;
  private text = "";
  private done: Promise<void> | null = null;

  static supported(): boolean {
    if (typeof window === "undefined") return false;
    const w = window as unknown as Record<string, unknown>;
    return typeof w.SpeechRecognition === "function" || typeof w.webkitSpeechRecognition === "function";
  }

  start(): boolean {
    const w = window as unknown as Record<string, new () => RecLike>;
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return false;
    try {
      const rec = new Ctor();
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.continuous = true;
      this.text = "";
      rec.onresult = (e) => {
        let t = "";
        for (let i = 0; i < e.results.length; i++) t += e.results[i]![0]!.transcript;
        this.text = t;
      };
      this.done = new Promise((resolve) => {
        rec.onend = () => resolve();
        rec.onerror = () => resolve();
      });
      rec.start();
      this.rec = rec;
      return true;
    } catch {
      return false;
    }
  }

  async stop(): Promise<string> {
    const rec = this.rec;
    this.rec = null;
    if (!rec) return "";
    rec.stop();
    await Promise.race([this.done, new Promise((r) => setTimeout(r, 1500))]);
    return this.text.trim();
  }

  abort() {
    this.rec?.abort();
    this.rec = null;
  }
}
