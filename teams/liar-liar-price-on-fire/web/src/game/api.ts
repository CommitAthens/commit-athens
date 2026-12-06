import type { DeliveryCues, RoundPublic } from "./types";

// Every call that changes a round carries an id made in the browser, so sending it again after a dropped
// connection or a 5xx returns the turn that already happened instead of bargaining twice.
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

async function round(body: Record<string, unknown>, attempts = 3): Promise<RoundPublic> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch("/api/round", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) return (await res.json()) as RoundPublic;
      const err = (await res.json().catch(() => null)) as { error?: string } | null;
      last = new ApiError(err?.error ?? `http_${res.status}`, res.status);
      if (res.status < 500) throw last;
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) throw e;
      last = e;
    }
    if (i < attempts - 1) await sleep(500 * (i + 1));
  }
  throw last instanceof Error ? last : new Error("network");
}

export const startRound = (roundId: string, itemId: string) => round({ action: "start", roundId, itemId });
export const getRound = (roundId: string) => round({ action: "state", roundId }, 1);
export const sendTurn = (roundId: string, turnId: string, text: string, cues: DeliveryCues) => round({ action: "turn", roundId, turnId, text, cues });
export const acceptDeal = (roundId: string, actionId: string) => round({ action: "accept", roundId, actionId });
export const walkAway = (roundId: string, actionId: string) => round({ action: "walk", roundId, actionId });

export interface Transcript {
  text: string;
  words: { text: string; start: number; end: number }[];
  duration: number | null;
}

/** The recording leaves the browser only here, to be turned into text. */
export async function transcribeClip(roundId: string, clipId: string, clip: Blob, signal?: AbortSignal): Promise<Transcript> {
  const type = (clip.type || "audio/webm").split(";")[0]!.trim();
  const res = await fetch("/api/transcribe", { method: "POST", headers: { "content-type": type, "x-round-id": roundId, "x-clip-id": clipId }, body: clip, signal });
  if (!res.ok) throw new ApiError("transcription_unavailable", res.status);
  return (await res.json()) as Transcript;
}

export async function fetchSpeech(roundId: string, index: number, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch("/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ roundId, index }), signal });
  if (!res.ok) throw new ApiError("speech_unavailable", res.status);
  return await res.arrayBuffer();
}
