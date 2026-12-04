import { objectRadiusPx, type ObjectState } from "../../shared/objectState";

/** A target ring, same coordinate system as ObjectState. */
export type Target = ObjectState;

export const ROUND_SECONDS = 60;
export const HOLD_SECONDS = 1;
/** Centre may be off by this fraction of the ring radius. */
export const POSITION_TOLERANCE = 0.35;
/** Size may be off by this fraction (0.2 = within ±20%). */
export const SIZE_TOLERANCE = 0.2;

export function isFit(
  obj: ObjectState,
  target: Target,
  width: number,
  height: number,
) {
  const ringR = objectRadiusPx(target.scale, width, height);
  const objR = objectRadiusPx(obj.scale, width, height);
  const dx = (obj.x - target.x) * width;
  const dy = (obj.y - target.y) * height;
  const centred = Math.hypot(dx, dy) <= ringR * POSITION_TOLERANCE;
  const sized = Math.abs(objR - ringR) <= ringR * SIZE_TOLERANCE;
  return centred && sized;
}

/** Faster fills score more: 100 base + up to 100 bonus if filled within 1 s of appearing. */
export function pointsFor(secondsToFill: number) {
  return (
    100 + Math.round(100 * Math.max(0, 1 - (secondsToFill - HOLD_SECONDS) / 5))
  );
}

/** Random ring kept fully on screen. rand is injectable for tests. */
export function randomTarget(
  width: number,
  height: number,
  rand: () => number = Math.random,
): Target {
  const scale = 0.6 + rand() * 1.4;
  const r = objectRadiusPx(scale, width, height);
  const mx = Math.min(0.45, r / width + 0.05);
  const my = Math.min(0.45, r / height + 0.08);
  return {
    x: mx + rand() * (1 - 2 * mx),
    y: my + rand() * (1 - 2 * my),
    scale,
  };
}
