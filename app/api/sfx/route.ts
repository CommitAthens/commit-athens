import { promptAudio } from "@/lib/ai/audio-route";
import { soundEffect } from "@/lib/ai/elevenlabs";

export function POST(request: Request) {
  return promptAudio(request, "sfx", { min: 0.5, max: 30, defaultSeconds: 2 }, soundEffect);
}
