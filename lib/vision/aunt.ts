import type { Persona } from "../../types";

export function auntScore(p: Persona): number {
  const ageBonus = ["50s", "60s", "70+"].includes(p.ageBand) ? 0.15 : 0;
  const score = 0.45 * p.drama + 0.35 * (1 - p.smile) + 0.05 * p.energy + ageBonus;
  return Math.max(0, Math.min(1, score));
}

export function auntMinutes(score: number): number {
  return Math.round(120 - 119 * Math.max(0, Math.min(1, score)));
}
