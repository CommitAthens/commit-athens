import type { Persona } from "../../types";

type Landmark = { x: number; y: number; z: number };

// MediaPipe face oval landmarks.
const forehead = 10;
const chin = 152;
const leftCheek = 234;
const rightCheek = 454;

function clampScore(value: number): number {
  return Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
}

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function personaFromLandmarks(
  landmarks: Landmark[],
  blendshapes: Record<string, number>,
  ageBand = "unknown",
): Persona {
  if (landmarks.length < 468) {
    throw new Error("need 468 landmarks");
  }

  const score = (name: string) => clampScore(blendshapes[name] ?? 0);
  const height = distance(landmarks[forehead], landmarks[chin]);
  const width = distance(landmarks[leftCheek], landmarks[rightCheek]);
  const ratio = width > 0 ? height / width : 0;

  return {
    smile: Math.max(score("mouthSmileLeft"), score("mouthSmileRight")),
    // Scale face-height/width ratios from 1 to 2 across the score range.
    elegance: clampScore(ratio - 1),
    drama: (score("browInnerUp") + score("browOuterUpLeft") + score("browOuterUpRight")) / 3,
    energy: (score("eyeWideLeft") + score("eyeWideRight")) / 2,
    ageBand,
  };
}
