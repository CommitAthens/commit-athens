import { CODE_ALPHABET, CODE_LENGTH } from "./config";

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Counts visible characters, so "🎅🏽" is 1, not 4. Used for every length limit. */
export function graphemeLength(text: string): number {
  return Array.from(segmenter.segment(text)).length;
}

/** Trims and collapses inner whitespace. */
export function cleanName(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
}

export function nameKey(name: string): string {
  return name.toLocaleLowerCase();
}

/** Uppercases and strips anything that can't be in a code. Returns null if it can't be a code. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
  return code;
}

export function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  let code = "";
  // 256 % 31 bias is negligible for a party game code.
  for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return code;
}
