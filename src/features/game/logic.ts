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

/**
 * Progressive difficulty, kept fair:
 * rings 1–2 still · from ring 3 the ring drifts (speed grows, capped) · from ring 6 it
 * also gently grows/shrinks. Speeds are fractions of the smaller screen side per second.
 */
export function difficulty(filled: number) {
  const speed = filled < 2 ? 0 : Math.min(0.04 + 0.015 * (filled - 2), 0.1);
  const pulse = filled < 5 ? 0 : Math.min(0.06 + 0.02 * (filled - 5), 0.12);
  return { level: filled + 1, speed, pulse };
}

export interface MovingTarget {
  base: Target;
  /** Velocity in normalised screen units per second. */
  vx: number;
  vy: number;
  pulse: number;
}

export function spawnTarget(
  width: number,
  height: number,
  filled: number,
  rand: () => number = Math.random,
): MovingTarget {
  const { speed, pulse } = difficulty(filled);
  const base = randomTarget(width, height, rand);
  const angle = rand() * Math.PI * 2;
  const px = speed * Math.min(width, height);
  return {
    base,
    vx: (Math.cos(angle) * px) / width,
    vy: (Math.sin(angle) * px) / height,
    pulse,
  };
}

/** Advance a moving ring by dt seconds (bouncing off the edges). Returns the ring to draw. */
export function stepTarget(
  m: MovingTarget,
  t: number,
  dt: number,
  width: number,
  height: number,
): Target {
  const maxR = objectRadiusPx(m.base.scale * (1 + m.pulse), width, height);
  const mx = Math.min(0.45, maxR / width + 0.02);
  const my = Math.min(0.45, maxR / height + 0.07);
  m.base.x += m.vx * dt;
  m.base.y += m.vy * dt;
  if (m.base.x < mx || m.base.x > 1 - mx) {
    m.vx = -m.vx;
    m.base.x = Math.min(1 - mx, Math.max(mx, m.base.x));
  }
  if (m.base.y < my || m.base.y > 1 - my) {
    m.vy = -m.vy;
    m.base.y = Math.min(1 - my, Math.max(my, m.base.y));
  }
  return {
    x: m.base.x,
    y: m.base.y,
    scale: m.base.scale * (1 + m.pulse * Math.sin(t * 1.6)),
  };
}
