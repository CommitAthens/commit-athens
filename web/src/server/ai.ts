// Calls to Rork's AI proxy (Vercel AI Gateway). Server only: the key never reaches the browser.
import { Buffer } from "node:buffer";

export const MODELS = { dialogue: "openai/gpt-6-luna-fast", speech: "elevenlabs/eleven-v4-turbo", transcription: "elevenlabs/scribe-v2" } as const;

export interface AiEnv { EXPO_PUBLIC_TOOLKIT_URL?: string; EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY?: string }

export class AiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** One billable POST: at most 2 retries (429 and 5xx only), Retry-After respected, one idempotency key per user action. */
async function post(env: AiEnv, path: string, headers: Record<string, string>, body: unknown, idempotencyKey: string, timeoutMs: number): Promise<unknown> {
  const base = env.EXPO_PUBLIC_TOOLKIT_URL;
  const key = env.EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY;
  if (!base || !key) throw new AiError(0, "AI is not configured");
  const payload = JSON.stringify(body);
  let last: AiError = new AiError(0, "AI request failed");
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}/v2/vercel${path}`, {
        method: "POST", signal: ctl.signal, body: payload,
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "idempotency-key": idempotencyKey, ...headers },
      });
      if (res.ok) return await res.json();
      last = new AiError(res.status, `AI request failed (${res.status})`);
      if (res.status !== 429 && res.status < 500) throw last;
      const wait = Number(res.headers.get("retry-after"));
      if (attempt < 2) await sleep(Number.isFinite(wait) && wait > 0 ? Math.min(wait, 4) * 1000 : 300 * (attempt + 1));
    } catch (e) {
      if (e instanceof AiError && e.status !== 429 && e.status < 500 && e.status !== 0) throw e;
      last = e instanceof AiError ? e : new AiError(0, e instanceof Error && e.name === "AbortError" ? "AI request timed out" : "AI request failed");
      if (last.message.includes("timed out")) throw last;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}

export async function chatJson(env: AiEnv, system: string, user: string, key: string): Promise<Record<string, unknown>> {
  const res = (await post(env, "/v1/chat/completions", {}, {
    // The model reasons before answering; a small token budget left the answer empty, so reasoning is kept low and
    // the budget leaves room for the JSON.
    model: MODELS.dialogue, temperature: 0.6, max_tokens: 1200, reasoning_effort: "low", response_format: { type: "json_object" },
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  }, key, 7000)) as { choices?: { message?: { content?: string } }[] };
  const raw = res.choices?.[0]?.message?.content ?? "";
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new AiError(0, "Model returned no JSON");
  return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
}

export async function speak(env: AiEnv, text: string, voice: string, key: string): Promise<Uint8Array> {
  const res = (await post(env, "/v4/ai/speech-model", { "ai-model-id": MODELS.speech, "ai-gateway-protocol-version": "0.0.1" }, { text, voice }, key, 12000)) as { audio?: string | { base64?: string } };
  const b64 = typeof res.audio === "string" ? res.audio : res.audio?.base64;
  if (!b64) throw new AiError(0, "No audio returned");
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export interface Transcript { text: string; words: { text: string; start: number; end: number }[]; duration: number | null }

export async function transcribe(env: AiEnv, audio: ArrayBuffer, mediaType: string, key: string): Promise<Transcript> {
  const res = (await post(env, "/v4/ai/transcription-model", { "ai-model-id": MODELS.transcription, "ai-gateway-protocol-version": "0.0.1" },
    { audio: Buffer.from(audio).toString("base64"), mediaType }, key, 15000)) as { text?: string; durationInSeconds?: number; segments?: { text?: string; startSecond?: number; endSecond?: number }[] };
  const words = (res.segments ?? [])
    .filter((s) => typeof s.text === "string" && s.text.trim() !== "" && typeof s.startSecond === "number" && typeof s.endSecond === "number")
    .map((s) => ({ text: (s.text as string).trim(), start: s.startSecond as number, end: s.endSecond as number }));
  return { text: (res.text ?? "").trim(), words, duration: typeof res.durationInSeconds === "number" ? res.durationInSeconds : null };
}
