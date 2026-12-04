// Mouth shapes for a spoken line. The voice service returns audio without timings, so the timeline is estimated:
// the line's letters become a sequence of mouth shapes (visemes), and that sequence is laid over the parts of the
// audio that actually have sound. During playback the live loudness scales how far the mouth opens. If a provider
// with real viseme or character timings is added, build the same MouthTrack from its timings and nothing else
// changes.
export type Viseme = "PP" | "FF" | "TH" | "DD" | "kk" | "CH" | "SS" | "nn" | "RR" | "aa" | "E" | "I" | "O" | "U";

export interface MouthTrack {
  duration: number;
  cues: { t: number; v: Viseme }[];
  /** Loudness 0..1 at ENV_HZ. */
  env: Float32Array;
}
export interface Mouth { viseme: Viseme | null; weight: number; open: number }

const ENV_HZ = 100;
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function numberWords(n: number): string {
  if (n < 20) return ONES[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? " " + ONES[n % 10]! : "");
  if (n < 1000) return ONES[Math.floor(n / 100)]! + " hundred" + (n % 100 ? " " + numberWords(n % 100) : "");
  if (n < 1_000_000) return numberWords(Math.floor(n / 1000)) + " thousand" + (n % 1000 ? " " + numberWords(n % 1000) : "");
  return String(n);
}

const DIGRAPH: Record<string, Viseme[]> = { th: ["TH"], ch: ["CH"], sh: ["CH"], ph: ["FF"], oo: ["U"], ee: ["I"], ou: ["aa", "U"], ow: ["aa", "U"], ai: ["E", "I"], ay: ["E", "I"], ea: ["I"], ng: ["nn"], ck: ["kk"], qu: ["kk", "U"], wh: ["U"] };
const LETTER: Record<string, Viseme | null> = { a: "aa", b: "PP", c: "kk", d: "DD", e: "E", f: "FF", g: "kk", h: null, i: "I", j: "CH", k: "kk", l: "nn", m: "PP", n: "nn", o: "O", p: "PP", q: "kk", r: "RR", s: "SS", t: "DD", u: "U", v: "FF", w: "U", x: "kk", y: "I", z: "SS" };
const VOWEL = new Set<Viseme>(["aa", "E", "I", "O", "U"]);

export function textToVisemes(text: string): Viseme[] {
  const spoken = text
    .replace(/[€₺$]/g, " ")
    .replace(/(\d[\d,]*)/g, (m) => " " + numberWords(Number(m.replace(/,/g, ""))) + " ")
    .toLowerCase();
  const out: Viseme[] = [];
  for (const word of spoken.split(/[^a-z']+/).filter(Boolean)) {
    const w = word.replace(/'/g, "").replace(/e$/, word.length > 3 ? "" : "e");
    for (let i = 0; i < w.length; i++) {
      const two = DIGRAPH[w.slice(i, i + 2)];
      if (two) { out.push(...two); i++; continue; }
      const v = LETTER[w[i]!];
      if (v && out[out.length - 1] !== v) out.push(v);
    }
  }
  return out;
}

function envelopeOf(buffer: AudioBuffer): Float32Array {
  const data = buffer.getChannelData(0);
  const hop = Math.max(1, Math.floor(buffer.sampleRate / ENV_HZ));
  const n = Math.ceil(data.length / hop);
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    const end = Math.min(data.length, (i + 1) * hop);
    for (let j = i * hop; j < end; j++) s += data[j]! * data[j]!;
    env[i] = Math.sqrt(s / (end - i * hop));
  }
  const sorted = Float32Array.from(env).sort();
  const ref = Math.max(sorted[Math.floor(n * 0.95)] ?? 0, 1e-4);
  for (let i = 0; i < n; i++) env[i] = Math.min(1, env[i]! / ref);
  return env;
}

/** A plausible loudness curve for speech we cannot hear (muted, or the browser's own voice). */
function syntheticEnvelope(seconds: number, visemes: Viseme[]): Float32Array {
  const n = Math.max(1, Math.ceil(seconds * ENV_HZ));
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / ENV_HZ;
    const edge = Math.min(1, t / 0.08, (seconds - t) / 0.12);
    env[i] = Math.max(0, edge) * (0.55 + 0.3 * Math.sin(t * 19) * Math.sin(t * 4.3) + 0.15 * Math.sin(t * 31));
  }
  void visemes;
  return env;
}

export function estimateSeconds(text: string): number {
  return Math.max(1.2, textToVisemes(text).length * 0.075 + (text.match(/[.,!?]/g) ?? []).length * 0.22);
}

export function buildTrack(text: string, buffer: AudioBuffer | null, seconds?: number): MouthTrack {
  const visemes = textToVisemes(text);
  const duration = buffer ? buffer.duration : (seconds ?? estimateSeconds(text));
  const env = buffer ? envelopeOf(buffer) : syntheticEnvelope(duration, visemes);
  // Voiced time is where shapes can go; pauses in the audio stay closed.
  const voiced: number[] = [];
  for (let i = 0; i < env.length; i++) if (env[i]! > 0.1) voiced.push(i);
  const cues: MouthTrack["cues"] = [];
  if (visemes.length > 0 && voiced.length > 0) {
    const weights = visemes.map((v) => (VOWEL.has(v) ? 1.5 : 0.8));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    visemes.forEach((v, i) => {
      const frame = voiced[Math.min(voiced.length - 1, Math.floor((acc / total) * voiced.length))]!;
      cues.push({ t: frame / ENV_HZ, v });
      acc += weights[i]!;
    });
  }
  return { duration, cues, env };
}

export function sampleTrack(track: MouthTrack, t: number, live: number | null): Mouth {
  if (t < 0 || t > track.duration) return { viseme: null, weight: 0, open: 0 };
  const i = Math.min(track.env.length - 1, Math.max(0, Math.round(t * ENV_HZ)));
  const level = live ?? track.env[i]!;
  let lo = 0, hi = track.cues.length - 1, at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (track.cues[mid]!.t <= t) { at = mid; lo = mid + 1; } else hi = mid - 1;
  }
  const open = Math.min(1, level * 1.25);
  if (at < 0 || open < 0.08) return { viseme: null, weight: 0, open };
  return { viseme: track.cues[at]!.v, weight: Math.min(1, 0.35 + open * 0.75), open };
}
