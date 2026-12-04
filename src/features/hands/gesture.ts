import { MAX_SCALE, MIN_SCALE, clamp } from "../../shared/objectState";

export interface Point {
  x: number;
  y: number;
}

// MediaPipe hand landmark indices
const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Spread (thumb–index distance / hand size) mapped to scale. Tune these two on the real demo. */
export const SPREAD_CLOSED = 0.25;
export const SPREAD_OPEN = 1.6;

/**
 * One-hand gesture: the object sits between thumb and index tip, and its size follows
 * how far apart they are. Landmarks are in camera space (0..1); x is mirrored so moving
 * your hand right moves the object right.
 */
export function gestureFromLandmarks(
  lm: Point[],
): { x: number; y: number; scale: number } | null {
  if (lm.length < 21) return null;
  const handSize = dist(lm[WRIST], lm[MIDDLE_MCP]);
  if (handSize < 1e-3) return null;
  const thumb = lm[THUMB_TIP];
  const index = lm[INDEX_TIP];
  const spread = dist(thumb, index) / handSize;
  const t = clamp(
    (spread - SPREAD_CLOSED) / (SPREAD_OPEN - SPREAD_CLOSED),
    0,
    1,
  );
  return {
    x: 1 - (thumb.x + index.x) / 2,
    y: (thumb.y + index.y) / 2,
    scale: MIN_SCALE + t * (MAX_SCALE - MIN_SCALE),
  };
}

/** Exponential smoothing. alpha 0..1: lower = smoother but laggier. */
export function smooth(prev: number, next: number, alpha: number) {
  return prev + (next - prev) * alpha;
}
