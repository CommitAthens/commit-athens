import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { itemById } from "@/data";
import { cacheKey } from "@/lib/ai/audio";
import { generateVerdict } from "@/lib/ai/llm";
import { getMode, type AIMode } from "@/lib/ai/mode";
import { isValidVerdict, personaTraits, stubVerdict, verdictPrompt } from "@/lib/ai/verdict";
import type { Persona, Verdict } from "@/types";

function isPersona(value: unknown): value is Persona {
  if (!value || typeof value !== "object") return false;
  const persona = value as Record<string, unknown>;
  return typeof persona.ageBand === "string" && personaTraits.every((trait) => {
    const score = persona[trait];
    return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 1;
  });
}

function verdictResponse({ headline, tastingNote, badge }: Verdict, mode: AIMode) {
  return Response.json({ headline, tastingNote, badge }, { headers: { "x-ai-mode": mode } });
}

function badRequest(error: string) {
  return Response.json({ error }, { status: 400, headers: { "x-ai-mode": getMode() } });
}

async function cachedVerdict(key: string): Promise<unknown> {
  const path = join(process.cwd(), "public", "cache", "verdict", `${key}.json`);
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
}

function usableVerdict(value: unknown, respectMode: boolean): value is Verdict {
  return isValidVerdict(value) && (!respectMode ||
    [value.headline, value.tastingNote, value.badge].every((field) => !/\[[^\]]*\]/.test(field)));
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return badRequest("Expected a JSON object");
  }
  const { itemId, persona, ceremony, respectMode = false } = body as Record<string, unknown>;
  if (!isPersona(persona)) return badRequest("Invalid persona");
  const item = typeof itemId === "string" ? itemById(itemId) : undefined;
  if (!item) return badRequest("Unknown itemId");
  if (ceremony !== "hatch" && ceremony !== "match" && ceremony !== "dispatch") {
    return badRequest("Invalid ceremony");
  }
  if (typeof respectMode !== "boolean") return badRequest("Invalid respectMode");

  const mode = getMode();
  if (mode !== "stub") {
    const { smile, elegance, drama, energy, ageBand } = persona;
    const prompt = verdictPrompt(item, { smile, elegance, drama, energy, ageBand }, ceremony, respectMode);
    if (mode === "live") {
      const live = await generateVerdict(prompt).catch(() => null);
      if (usableVerdict(live, respectMode)) return verdictResponse(live, "live");
    }

    const cached = await cachedVerdict(cacheKey([item.id, prompt.system, prompt.user]));
    if (usableVerdict(cached, respectMode)) return verdictResponse(cached, "cached");
  }

  return verdictResponse(stubVerdict(item, persona, respectMode), "stub");
}
