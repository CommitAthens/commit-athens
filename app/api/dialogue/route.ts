import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { cacheKey, silentWav } from "@/lib/ai/audio";
import { audioRequestError, readAudioRequest } from "@/lib/ai/audio-route";
import { isValidSpeech, speechPrompt, speechStyles, stubSpeech, type Line } from "@/lib/ai/dialogue";
import { getMode, type AIMode } from "@/lib/ai/mode";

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

async function generateSpeech({ system, user }: ReturnType<typeof speechPrompt>): Promise<unknown> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const client = new Anthropic({ apiKey, timeout: 8_000, maxRetries: 0 });
  const result = await client.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    system,
    messages: [{ role: "user", content: user }],
    max_tokens: 1024,
    output_config: {
      effort: "low",
      format: { type: "json_schema", schema: speechSchema },
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  }, { signal: AbortSignal.timeout(8_000) });

  if (result.stop_reason !== "end_turn") return null;
  const output = result.content.find((block) => block.type === "text");
  return output ? JSON.parse(output.text)?.lines : null;
}

async function generateAudio(lines: Line[]): Promise<ArrayBuffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Missing ElevenLabs API key");

  const voices = {
    bestman: process.env.ELEVENLABS_VOICE_BESTMAN,
    aunt: process.env.ELEVENLABS_VOICE_AUNT,
    uncle: process.env.ELEVENLABS_VOICE_UNCLE,
  };
  const inputs = lines.map(({ speaker, text }) => {
    const voiceId = voices[speaker];
    if (!voiceId) throw new Error(`Missing ElevenLabs voice ID for ${speaker}`);
    return { text, voice_id: voiceId };
  });

  const response = await fetch("https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_128", {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({ inputs }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`ElevenLabs returned HTTP ${response.status}`);
  const audio = await response.arrayBuffer();
  if (!audio.byteLength) throw new Error("ElevenLabs returned empty audio");
  return audio;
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
    const audio = await generateAudio(liveLines ?? cachedLines ?? stub).catch(() => null);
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
