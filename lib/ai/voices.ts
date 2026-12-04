import { cacheKey } from "@/lib/ai/audio";
import type { Persona } from "@/types";

export type VoicePurpose = "face" | "aunt" | "baby30";

const purposeDirection: Record<VoicePurpose, string> = {
  face: "",
  aunt: "Sound like a warmly nosy aunt whose voice carries a little too well across the family table.",
  baby30: "Speak as a thirty-year-old warmly thanking Grandpa for the name he helped choose.",
};

export function describeVoice(persona: Persona, purpose: VoicePurpose = "face"): string {
  const age = purpose === "baby30" ? "in their thirties"
    : /^\d0s$/.test(persona.ageBand) ? `in their ${persona.ageBand}`
    : persona.ageBand === "70+" ? "aged seventy or older"
    : "of an unspecified adult age";
  return [
    `A natural speaking voice ${age}, with clean audio and a close, conversational delivery.`,
    persona.smile >= 0.5 ? "Keep the tone bright and quick to warm." : "Keep the tone reserved, with understated warmth.",
    persona.elegance >= 0.5 ? "Shape each phrase with polished, precise diction." : "Use easy, relaxed diction and everyday phrasing.",
    persona.drama >= 0.5 ? "Give important words a theatrical rise and fall." : "Use small shifts in pitch and gentle emphasis.",
    persona.energy >= 0.5 ? "Maintain a brisk, lively pace with short pauses." : "Maintain an unhurried pace with room to breathe.",
    purposeDirection[purpose],
  ].filter(Boolean).join(" ");
}

export function voiceCacheKey(purpose: VoicePurpose, description: string): string {
  return cacheKey([purpose, description]);
}

async function postVoice(path: string, body: Record<string, unknown> | FormData): Promise<unknown> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("Missing ElevenLabs API key");

  const headers = new Headers({ "xi-api-key": key, Accept: "application/json" });
  if (!(body instanceof FormData)) headers.set("Content-Type", "application/json");
  const response = await fetch(`https://api.elevenlabs.io/v1/${path}`, {
    method: "POST",
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`ElevenLabs returned HTTP ${response.status}`);
  return response.json();
}

function readVoiceId(value: unknown): string {
  const id = (value as { voice_id?: unknown } | null)?.voice_id;
  if (typeof id !== "string" || !id.trim()) throw new Error("Missing ElevenLabs voice ID");
  return id;
}

export async function designVoice(description: string, purpose: VoicePurpose) {
  const result = await postVoice("text-to-voice/design", {
    voice_description: description,
    auto_generate_text: true,
  }) as { previews?: { generated_voice_id?: string; audio_base_64?: string; media_type?: string }[] };
  const preview = result?.previews?.find(({ generated_voice_id, audio_base_64, media_type }) =>
    generated_voice_id && audio_base_64 && media_type === "audio/mpeg");
  if (!preview) throw new Error("Missing ElevenLabs voice preview");

  const voice = await postVoice("text-to-voice", {
    voice_name: `Polychronis ${purpose}`,
    voice_description: description,
    generated_voice_id: preview.generated_voice_id,
  });
  return { voiceId: readVoiceId(voice), previewUrl: `data:audio/mpeg;base64,${preview.audio_base_64}` };
}

export async function cloneVoice(sample: File): Promise<string> {
  const form = new FormData();
  form.set("name", "Polychronis voice clone");
  form.append("files", sample, "sample.wav");
  return readVoiceId(await postVoice("voices/add", form));
}
