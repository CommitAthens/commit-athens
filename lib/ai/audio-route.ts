import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheKey, silentWav } from "./audio";
import { getMode, type AIMode } from "./mode";

type AudioKind = "tts" | "sfx" | "music";

function audioResponse(body: BodyInit, contentType: string, mode: AIMode) {
  return new Response(body, {
    headers: { "content-type": contentType, "x-ai-mode": mode },
  });
}

export async function readAudioRequest(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body !== null && typeof body === "object" && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
}

export function audioRequestError(error: string) {
  return Response.json({ error }, { status: 400, headers: { "x-ai-mode": getMode() } });
}

export async function respondWithAudio(
  kind: AudioKind,
  keyParts: string[],
  stubMs: number,
  generate: () => Promise<ArrayBuffer>,
) {
  const mode = getMode();
  if (mode === "live") {
    try {
      return audioResponse(await generate(), "audio/mpeg", "live");
    } catch {
      // Continue with the demo cache when the provider is unavailable.
    }
  }

  if (mode !== "stub") {
    const path = join(process.cwd(), "public", "cache", kind, `${cacheKey(keyParts)}.mp3`);
    const audio = await readFile(path).catch(() => null);
    if (audio?.length) return audioResponse(audio, "audio/mpeg", "cached");
  }

  return audioResponse(silentWav(stubMs), "audio/wav", "stub");
}

export async function promptAudio(
  request: Request,
  kind: "sfx" | "music",
  duration: { min: number; max: number; defaultSeconds: number },
  generate: (prompt: string, seconds: number) => Promise<ArrayBuffer>,
) {
  const { prompt: rawPrompt, seconds = duration.defaultSeconds } = await readAudioRequest(request);
  const prompt = typeof rawPrompt === "string" ? rawPrompt.trim() : "";
  if (!prompt) {
    return audioRequestError("A non-empty prompt is required");
  }
  if (typeof seconds !== "number" || !Number.isFinite(seconds) ||
      seconds < duration.min || seconds > duration.max) {
    return audioRequestError(`seconds must be between ${duration.min} and ${duration.max}`);
  }

  return respondWithAudio(kind, [prompt, String(seconds)], seconds * 1000, () => generate(prompt, seconds));
}
