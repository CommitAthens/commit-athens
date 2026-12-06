/**
 * THE shared contract between input (hands, mouse), the 3D viewer and the game.
 *
 * - x, y: object centre in screen space, normalised 0..1 (0,0 = top-left).
 * - scale: size multiplier. On screen the object's radius in pixels is objectRadiusPx(scale, w, h).
 *
 * Writers: features/hands, shared/mouseControl. Readers: features/viewer, features/game.
 * Kept outside React on purpose: it changes every frame.
 */
export interface ObjectState {
  x: number;
  y: number;
  scale: number;
}

export const MIN_SCALE = 0.3;
export const MAX_SCALE = 3;
/** Radius at scale 1, as a fraction of the smaller viewport side. */
export const BASE_RADIUS = 0.12;

export type InputSource = "none" | "mouse" | "hand";

const state: ObjectState = { x: 0.5, y: 0.5, scale: 1 };
let source: InputSource = "none";

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

export function getObjectState(): Readonly<ObjectState> {
  return state;
}

export function setObjectState(next: Partial<ObjectState>, from: InputSource) {
  if (next.x !== undefined) state.x = clamp(next.x, 0, 1);
  if (next.y !== undefined) state.y = clamp(next.y, 0, 1);
  if (next.scale !== undefined)
    state.scale = clamp(next.scale, MIN_SCALE, MAX_SCALE);
  source = from;
}

export function getInputSource(): InputSource {
  return source;
}

export function resetObjectState() {
  state.x = 0.5;
  state.y = 0.5;
  state.scale = 1;
  source = "none";
}

/** On-screen radius in px of an object (or target ring) with this scale. */
export function objectRadiusPx(scale: number, width: number, height: number) {
  return scale * BASE_RADIUS * Math.min(width, height);
}
