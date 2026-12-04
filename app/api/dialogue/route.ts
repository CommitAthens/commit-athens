import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheKey, silentWav } from "@/lib/ai/audio";
import { audioRequestError, readAudioRequest } from "@/lib/ai/audio-route";
import { isValidSpeech, speechPrompt, speechStyles, stubSpeech, type Line } from "@/lib/ai/dialogue";
import { getMode, type AIMode } from "@/lib/ai/mode";
import { generateAnthropicText, generateDialogueAudio } from "@/lib/ai/providers";

const speechSchema = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          speaker: { type: "string", enum: ["bestman", "aunt", "uncle"] },
          text: { type: "string" },
        },
        required: ["speaker", "text"],
        additionalProperties: false,
      },
    },
  },
  required: ["lines"],
  additionalProperties: false,
};

async function generateSpeech(prompt: ReturnType<typeof speechPrompt>): Promise<unknown> {
  const output = await generateAnthropicText(prompt, 1024, speechSchema);
  return output === null ? null : JSON.parse(output)?.lines;
}

function speechResponse(lines: Line[], mode: AIMode) {
  return Response.json({ lines, mode }, { headers: { "x-ai-mode": mode } });
}

function audioResponse(body: BodyInit, contentType: string, mode: AIMode) {
  return new Response(body, { headers: { "content-type": contentType, "x-ai-mode": mode } });
}

async function cachedSpeech(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8"))?.lines;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const { keywords, style, respectMode = false, format = "json" } = await readAudioRequest(request);
  if (!Array.isArray(keywords) || keywords.length < 1 || keywords.length > 3 ||
      !keywords.every((word) => typeof word === "string" && word.trim() && word.length <= 20)) {
    return audioRequestError("Provide 1 to 3 non-empty keywords of at most 20 characters each");
  }
  const speechStyle = speechStyles.find((value) => value === style);
  if (!speechStyle) return audioRequestError("Invalid style");
  if (typeof respectMode !== "boolean") return audioRequestError("Invalid respectMode");
  if (format !== "json" && format !== "audio") return audioRequestError("Invalid format");

  const stub = stubSpeech(keywords, speechStyle, respectMode);
  const mode = getMode();
  const prompt = speechPrompt(keywords, speechStyle, respectMode);
  const cachePath = join(process.cwd(), "public", "cache", "dialogue", cacheKey([prompt.system, prompt.user]));
  const live = mode === "live" ? await generateSpeech(prompt).catch(() => null) : null;

  const liveLines = isValidSpeech(live, respectMode) ? live : null;
  if (format === "json" && liveLines) return speechResponse(liveLines, "live");

  const cached = mode !== "stub" && !liveLines ? await cachedSpeech(`${cachePath}.json`) : null;
  const cachedLines = isValidSpeech(cached, respectMode) ? cached : null;

  if (format === "audio" && mode === "live") {
    const audio = await generateDialogueAudio(liveLines ?? cachedLines ?? stub).catch(() => null);
    if (audio) return audioResponse(audio, "audio/mpeg", "live");
  }

  if (format === "json" && cachedLines) return speechResponse(cachedLines, "cached");

  if (format === "audio" && mode !== "stub") {
    const audio = await readFile(`${cachePath}.mp3`).catch(() => null);
    if (audio?.length) return audioResponse(audio, "audio/mpeg", "cached");
  }

  return format === "json"
    ? speechResponse(stub, "stub")
    : audioResponse(silentWav(10_000), "audio/wav", "stub");
}
