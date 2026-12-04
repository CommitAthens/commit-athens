/**
 * My Room progress, saved in localStorage (per browser): which objects are unlocked
 * and where each placed object sits in the room (free position, size, turn).
 */
const KEY = "scanplay:room:v2";

export interface Placement {
  /** Room position (three.js world coords), bottom-centre of the object. */
  pos: [number, number, number];
  /** Size multiplier (1 = default size). */
  scale: number;
  /** Turn around the vertical axis, radians. */
  rot: number;
}

export interface RoomProgress {
  unlocked: string[];
  /** library item id -> placement */
  items: Record<string, Placement>;
}

export const MIN_ITEM_SCALE = 0.4;
export const MAX_ITEM_SCALE = 3;

export function loadProgress(): RoomProgress {
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "null",
    ) as Partial<RoomProgress> | null;
    // Unlocks from the earlier spot-based version carry over.
    const old = JSON.parse(localStorage.getItem("scanplay:room") ?? "null") as {
      unlocked?: unknown;
    } | null;
    const unlocked = [
      ...(Array.isArray(raw?.unlocked) ? raw.unlocked : []),
      ...(Array.isArray(old?.unlocked) ? (old.unlocked as string[]) : []),
    ];
    return {
      unlocked: Array.from(new Set(unlocked)),
      items: raw?.items && typeof raw.items === "object" ? raw.items : {},
    };
  } catch {
    return { unlocked: [], items: {} };
  }
}

function save(p: RoomProgress) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

export function isUnlocked(id: string) {
  return loadProgress().unlocked.includes(id);
}

/** Returns true if this call unlocked it (false if it already was). */
export function unlock(id: string): boolean {
  const p = loadProgress();
  if (p.unlocked.includes(id)) return false;
  p.unlocked.push(id);
  save(p);
  return true;
}

export function unlockAll(ids: string[]) {
  const p = loadProgress();
  p.unlocked = Array.from(new Set([...p.unlocked, ...ids]));
  save(p);
}

export function setPlacement(
  itemId: string,
  placement: Placement,
): RoomProgress {
  const p = loadProgress();
  p.items[itemId] = placement;
  save(p);
  return p;
}

export function removeItem(itemId: string): RoomProgress {
  const p = loadProgress();
  delete p.items[itemId];
  save(p);
  return p;
}
