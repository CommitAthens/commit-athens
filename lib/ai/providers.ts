import Anthropic from "@anthropic-ai/sdk";
import type { Line } from "./dialogue";

export async function generateAnthropicText(
  { system, user }: { system: string; user: string },
  maxTokens: number,
  schema?: Record<string, unknown>,
): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const client = new Anthropic({ apiKey, timeout: 8_000, maxRetries: 0 });
  const result = await client.beta.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    system,
    messages: [{ role: "user", content: user }],
    max_tokens: maxTokens,
    output_config: {
      effort: "low",
      ...(schema && { format: { type: "json_schema", schema } }),
    },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  }, { signal: AbortSignal.timeout(8_000) });

  if (result.stop_reason !== "end_turn") return null;
  return result.content.find((block) => block.type === "text")?.text ?? null;
}

export async function generateDialogueAudio(lines: Line[]): Promise<ArrayBuffer> {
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
