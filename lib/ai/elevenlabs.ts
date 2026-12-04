export function ttsModel(): string {
  return process.env.ELEVENLABS_TTS_MODEL || "eleven_v4";
}

async function generateAudio(path: string, body: Record<string, unknown>): Promise<ArrayBuffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("Missing ElevenLabs API key");

  const response = await fetch(`https://api.elevenlabs.io/v1/${path}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`ElevenLabs returned HTTP ${response.status}`);

  const audio = await response.arrayBuffer();
  if (!audio.byteLength) throw new Error("ElevenLabs returned empty audio");
  return audio;
}

export function textToSpeech(text: string, voiceId: string, model: string) {
  if (!voiceId) throw new Error("Missing ElevenLabs voice ID");
  return generateAudio(`text-to-speech/${encodeURIComponent(voiceId)}`, { text, model_id: model });
}

export function soundEffect(prompt: string, seconds: number) {
  return generateAudio("sound-generation", {
    text: prompt,
    duration_seconds: seconds,
    model_id: "eleven_text_to_sound_v3",
  });
}

export function composeMusic(prompt: string, seconds: number) {
  return generateAudio("music", { prompt, music_length_ms: Math.round(seconds * 1000) });
}
