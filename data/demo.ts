import { FIRST_MESSAGE } from "../lib/agent/prompt";
import { sendoffMusicPrompt } from "../lib/ai/eulogy";
import { babyAt30Lines, grandpaVerdicts } from "./hatch";
import { auntLines } from "./match";
import type { Persona } from "@/types";

export type DemoCall =
  | { route: "/api/verdict"; body: { itemId: string; persona: Persona; ceremony: "dispatch"; respectMode: boolean } }
  | { route: "/api/tts"; body: { text: string; respectMode: boolean } }
  | { route: "/api/sfx" | "/api/music"; body: { prompt: string; seconds: number } }
  | { route: "/api/dialogue"; body: typeof speech & { format: "json" | "audio" } }
  | { route: "/api/eulogy"; body: typeof eulogy & { respectMode: boolean } }
  | { route: "/api/voice-design"; body: { persona: Persona; purpose: "face" } };

const persona: Persona = { smile: 0.75, elegance: 0.9, drama: 0.2, energy: 0.45, ageBand: "adult" };
const speech = { keywords: ["seating plan", "spanakopita", "bouquet"], style: "standup", respectMode: false } as const;
const eulogy = {
  name: "Alex",
  facts: ["Hosted Sunday lunches", "Loved sunrise swims", "Kept a handwritten recipe book"],
  style: "heartfelt",
  persona,
} as const;

const coffin = { itemId: "aegean-terrace", ceremony: "dispatch", persona } as const;

export const demoSteps: { id: string; title: string; calls: DemoCall[] }[] = [
  {
    id: "hook",
    title: "0:00 · Meet Polychronis",
    calls: [{ route: "/api/tts", body: { text: FIRST_MESSAGE, respectMode: false } }],
  },
  {
    id: "face-to-voice",
    title: "0:20 · Hear what your face sounds like",
    calls: [
      { route: "/api/voice-design", body: { persona, purpose: "face" } },
      { route: "/api/tts", body: { text: "[warmly] This is what your face sounds like.", respectMode: false } },
    ],
  },
  {
    id: "hatch",
    title: "0:45 · Grandpa resemblance and the baby at 30",
    calls: [
      { route: "/api/tts", body: { text: grandpaVerdicts[0].replace("{winner}", "Grandpa Nikos"), respectMode: false } },
      { route: "/api/tts", body: { text: `[gratefully] ${babyAt30Lines[0]}`, respectMode: false } },
    ],
  },
  {
    id: "match",
    title: "1:05 · Aunt Detector and heckled best man speech",
    calls: [
      { route: "/api/tts", body: { text: auntLines[0], respectMode: false } },
      { route: "/api/dialogue", body: { ...speech, format: "json" } },
      { route: "/api/dialogue", body: { ...speech, format: "audio" } },
    ],
  },
  {
    id: "dispatch",
    title: "1:40 · Coffin Match, Soil Sommelier, and checkout",
    calls: [
      { route: "/api/verdict", body: { ...coffin, respectMode: false } },
      { route: "/api/verdict", body: { ...coffin, itemId: "santorini-pumice", respectMode: false } },
      { route: "/api/tts", body: {
        text: "[softly] Santorini Pumice. A light volcanic blend with a flinty profile and a brisk mineral finish.",
        respectMode: false,
      } },
      { route: "/api/eulogy", body: { ...eulogy, respectMode: false } },
      { route: "/api/music", body: { prompt: sendoffMusicPrompt(persona, [...eulogy.facts]), seconds: 20 } },
      { route: "/api/sfx", body: { prompt: "A soft two-note chime for a confirmed reservation.", seconds: 2 } },
    ],
  },
  {
    id: "respect-mode",
    title: "Dispatch replay with Respect Mode",
    calls: [
      { route: "/api/verdict", body: { ...coffin, respectMode: true } },
      { route: "/api/eulogy", body: { ...eulogy, respectMode: true } },
    ],
  },
  { id: "close", title: "2:30 · Many years", calls: [] },
];
