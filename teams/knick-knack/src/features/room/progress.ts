/**
 * My Room progress: which objects are unlocked and where each placed object sits
 * (free position, size, turn). Kept in sessionStorage, so it lasts while you move between
 * pages in this tab, but a page refresh or closing the tab locks everything again.
 */
const KEY = "scanplay:room:v2";

// A refresh wipes progress. Normal link clicks (game -> My Room -> back) keep it.
const nav = performance.getEntriesByType("navigation")[0] as
  PerformanceNavigationTiming | undefined;
if (nav?.type === "reload") sessionStorage.removeItem(KEY);
// Older versions kept progress forever in localStorage: drop it.
localStorage.removeItem(KEY);
localStorage.removeItem("scanplay:room");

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
      sessionStorage.getItem(KEY) ?? "null",
    ) as Partial<RoomProgress> | null;
    return {
      unlocked: Array.isArray(raw?.unlocked) ? raw.unlocked : [],
      items: raw?.items && typeof raw.items === "object" ? raw.items : {},
    };
  } catch {
    return { unlocked: [], items: {} };
  }
}

function save(p: RoomProgress) {
  sessionStorage.setItem(KEY, JSON.stringify(p));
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
