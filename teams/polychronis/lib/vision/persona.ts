import type { Persona } from "@/types";

type Landmark = { x: number; y: number; z: number };

// MediaPipe face oval landmarks.
const forehead = 10;
const chin = 152;
const leftCheek = 234;
const rightCheek = 454;
const leftCheekbone = 93;
const rightCheekbone = 323;
const leftJaw = 172;
const rightJaw = 397;

function clampScore(value: number): number {
  return Number.isNaN(value) ? 0 : Math.max(0, Math.min(1, value));
}

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function scoreProportions(landmarks: Landmark[]): number {
  const width = distance(landmarks[leftCheek], landmarks[rightCheek]);
  const height = distance(landmarks[forehead], landmarks[chin]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width === 0 || height === 0) return 0.5;

  const cheekboneWidth = distance(landmarks[leftCheekbone], landmarks[rightCheekbone]);
  const jawWidth = distance(landmarks[leftJaw], landmarks[rightJaw]);
  const lengthRatio = height / width;
  const cheekboneRatio = cheekboneWidth / width;
  const jawRatio = jawWidth / cheekboneWidth;
  // Center each measurement on approximate frontal face proportions. Use a
  // smooth curve to retain differences even for unusually wide or long faces.
  const length = Math.atan((lengthRatio - 1.3) / 0.28);
  const cheekbones = cheekboneWidth > 0 ? Math.atan((cheekboneRatio - 0.95) / 0.12) : 0;
  const taper = cheekboneWidth > 0 && jawWidth > 0 ? Math.atan((0.8 - jawRatio) / 0.18) : 0;
  return clampScore(0.5 + (0.7 * length + 0.15 * cheekbones + 0.15 * taper) / Math.PI);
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
  return {
    smile: Math.max(score("mouthSmileLeft"), score("mouthSmileRight")),
    elegance: scoreProportions(landmarks),
    drama: (score("browInnerUp") + score("browOuterUpLeft") + score("browOuterUpRight")) / 3,
    energy: (score("eyeWideLeft") + score("eyeWideRight")) / 2,
    ageBand,
  };
}
