export type SwipeDecision = "like" | "pass" | null;

export const SWIPE_THRESHOLD = 100;

/** Horizontal drag distance → decision. Right = like, left = pass, short drags snap back. */
export function swipeDecision(dx: number, threshold: number = SWIPE_THRESHOLD): SwipeDecision {
  if (dx >= threshold) return "like";
  if (dx <= -threshold) return "pass";
  return null;
}

/** Card tilt in degrees for a drag distance, capped at ±15. */
export function swipeRotation(dx: number): number {
  return Math.max(-15, Math.min(15, dx / 10));
}
