import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getMode, type AIMode } from "@/lib/ai/mode";
import { personaTraits } from "@/lib/ai/verdict";
import { describeVoice, designVoice, voiceCacheKey } from "@/lib/ai/voices";
import type { Persona } from "@/types";

type Voice = { voiceId: string; previewUrl: string | null };

function isPersona(value: unknown): value is Persona {
  if (!value || typeof value !== "object") return false;
  const persona = value as Record<string, unknown>;
  return typeof persona.ageBand === "string" && personaTraits.every((trait) => {
    const score = persona[trait];
    return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 1;
  });
}

async function cachedVoice(key: string): Promise<Voice | null> {
  try {
    const path = join(process.cwd(), "public", "cache", "voices", `${key}.json`);
    const value = JSON.parse(await readFile(path, "utf8")) as Partial<Voice> | null;
    if (typeof value?.voiceId === "string" && value.voiceId.trim() &&
        (value.previewUrl === null || typeof value.previewUrl === "string")) {
      return { voiceId: value.voiceId, previewUrl: value.previewUrl };
    }
  } catch {
    // Missing or malformed cache entries fall through to the stub.
  }
  return null;
}

export async function POST(request: Request) {
  const mode = getMode();
  const body: unknown = await request.json().catch(() => null);
  const { persona, purpose = "face" } = (body ?? {}) as Record<string, unknown>;
  if (!isPersona(persona) || (purpose !== "face" && purpose !== "aunt" && purpose !== "baby30")) {
    return Response.json({ error: "Invalid persona or purpose" }, {
      status: 400,
      headers: { "x-ai-mode": mode },
    });
  }

  const description = describeVoice(persona, purpose);
  const respond = (voice: Voice, actualMode: AIMode) => Response.json({
    ...voice, description, mode: actualMode,
  }, { headers: { "x-ai-mode": actualMode } });

  if (mode === "live") {
    const live = await designVoice(description, purpose).catch(() => null);
    if (live) return respond(live, "live");
  }
  if (mode !== "stub") {
    const cached = await cachedVoice(voiceCacheKey(purpose, description));
    if (cached) return respond(cached, "cached");
  }
  return respond({ voiceId: `stub-${purpose}`, previewUrl: null }, "stub");
}
