import { respectful } from "@/lib/ai/audio";
import { audioRequestError, readAudioRequest, respondWithAudio } from "@/lib/ai/audio-route";
import { textToSpeech, ttsModel } from "@/lib/ai/elevenlabs";

export async function POST(request: Request) {
  const { text, voiceId = process.env.ELEVENLABS_VOICE_ID ?? "", respectMode = false } =
    await readAudioRequest(request);

  if (typeof text !== "string" || !text.trim() || text.length > 1000) {
    return audioRequestError("text must contain between 1 and 1000 characters");
  }
  if (typeof voiceId !== "string" || typeof respectMode !== "boolean") {
    return audioRequestError("voiceId must be a string and respectMode must be a boolean");
  }

  const speech = respectMode ? respectful(text) : text;
  const model = ttsModel();
  return respondWithAudio("tts", [speech, voiceId, model], Math.min(speech.length * 60, 8000), () =>
    textToSpeech(speech, voiceId, model),
  );
}
