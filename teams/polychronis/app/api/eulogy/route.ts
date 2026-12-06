import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheKey } from "@/lib/ai/audio";
import { audioRequestError as badRequest } from "@/lib/ai/audio-route";
import {
  eulogyPrompt,
  respectfulEulogy,
  sendoffMusicPrompt,
  stubEulogy,
  validEulogyText,
} from "@/lib/ai/eulogy";
import { getMode, type AIMode } from "@/lib/ai/mode";
import { generateAnthropicText } from "@/lib/ai/providers";
import { personaTraits } from "@/lib/ai/verdict";
import type { Persona } from "@/types";

const defaultPersona: Persona = { smile: 0.5, elegance: 0.5, drama: 0.5, energy: 0.5, ageBand: "adult" };

function isPersona(value: unknown): value is Persona {
  if (!value || typeof value !== "object") return false;
  const persona = value as Record<string, unknown>;
  return typeof persona.ageBand === "string" && personaTraits.every((trait) => {
    const score = persona[trait];
    return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 1;
  });
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return badRequest("Expected a JSON object");
  }
  const { name, facts, style, persona = defaultPersona, respectMode = false } = body as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || Array.from(name).length > 40) {
    return badRequest("Name must have 1–40 characters");
  }
  if (!Array.isArray(facts) || facts.length !== 3 ||
    !facts.every((fact) => typeof fact === "string" && fact.trim() && Array.from(fact).length <= 80)) {
    return badRequest("Expected three non-empty facts of at most 80 characters each");
  }
  if (style !== "heartfelt" && style !== "roast-lite" && style !== "greek-epic") {
    return badRequest("Invalid style");
  }
  if (!isPersona(persona)) return badRequest("Invalid persona");
  if (typeof respectMode !== "boolean") return badRequest("Invalid respectMode");

  const musicPrompt = respectMode
    ? "A 20-second calm instrumental with soft piano, warm strings, and a gentle resolution. No vocals."
    : sendoffMusicPrompt(persona, facts);
  const respond = (text: string, mode: AIMode) =>
    Response.json({ text, musicPrompt, mode }, { headers: { "x-ai-mode": mode } });

  if (respectMode) return respond(respectfulEulogy(name, facts), "stub");

  const mode = getMode();
  if (mode !== "stub") {
    const prompt = eulogyPrompt(name, facts, style, false);
    if (mode === "live") {
      const live = await generateAnthropicText(prompt, 512).then((text) => text?.trim()).catch(() => null);
      if (validEulogyText(live)) return respond(live, "live");
    }

    const key = cacheKey([prompt.system, prompt.user]);
    const path = join(process.cwd(), "public", "cache", "eulogy", `${key}.txt`);
    const cached = await readFile(path, "utf8").then((text) => text.trim()).catch(() => null);
    if (validEulogyText(cached)) return respond(cached, "cached");
  }

  return respond(stubEulogy(name, facts, style), "stub");
}
