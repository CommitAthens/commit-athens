import { promptAudio } from "@/lib/ai/audio-route";
import { composeMusic } from "@/lib/ai/elevenlabs";

export function POST(request: Request) {
  return promptAudio(request, "music", { min: 3, max: 600, defaultSeconds: 20 }, composeMusic);
}
