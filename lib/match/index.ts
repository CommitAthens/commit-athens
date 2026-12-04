import type { Item, Persona } from "../../types";

export function cosine(a: Record<string, number>, b: Record<string, number>): number {
  const aMagnitude = Math.hypot(...Object.values(a));
  const bMagnitude = Math.hypot(...Object.values(b));
  if (aMagnitude === 0 || bMagnitude === 0) return 0;

  let score = 0;
  for (const [key, value] of Object.entries(a)) {
    if (Object.hasOwn(b, key)) {
      score += (value / aMagnitude) * (b[key] / bMagnitude);
    }
  }
  return Math.max(-1, Math.min(1, score));
}

export function topMatches(p: Persona, items: Item[], n = 3): Item[] {
  const { smile, elegance, drama, energy } = p;
  const traits = { smile, elegance, drama, energy };

  return items
    .map((item) => ({ item, score: cosine(traits, item.tags) }))
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      if (a.item.id < b.item.id) return -1;
      if (a.item.id > b.item.id) return 1;
      return 0;
    })
    .slice(0, Math.max(0, n))
    .map(({ item }) => item);
}
