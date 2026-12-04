import type { Persona } from "../../types";

export function resemblance(
  baby: Persona,
  grandpas: [Persona, Persona],
): { winner: 0 | 1; scores: [number, number] } {
  function similarity(grandpa: Persona): number {
    const distance = Math.hypot(
      baby.smile - grandpa.smile,
      baby.elegance - grandpa.elegance,
      baby.drama - grandpa.drama,
      baby.energy - grandpa.energy,
    );
    // Four unit-range dimensions have a maximum Euclidean distance of 2.
    return Math.max(0, 1 - distance / 2);
  }

  const scores: [number, number] = [similarity(grandpas[0]), similarity(grandpas[1])];
  return { winner: scores[1] > scores[0] ? 1 : 0, scores };
}
