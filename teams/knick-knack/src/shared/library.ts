/**
 * Pre-rendered objects you can pick on the QR screen instead of scanning.
 * Files live in public/models/library/. paper-cup is our own Polycam scan; the rest are
 * CC0 (Khronos glTF Sample Assets).
 * To add one: drop <id>.glb + <id>.jpg in that folder and add a line here.
 */
export interface LibraryItem {
  id: string;
  name: string;
  modelUrl: string;
  thumbUrl: string;
  /** Score to reach in one round, playing with this object, to unlock it for My Room. */
  unlockScore: number;
}

const item = (id: string, name: string, unlockScore: number): LibraryItem => ({
  id,
  name,
  modelUrl: `/models/library/${id}.glb`,
  thumbUrl: `/models/library/${id}.jpg`,
  unlockScore,
});

/** Targets climb gently; a decent 60 s round scores ~1000–1800. */
export const LIBRARY: LibraryItem[] = [
  item("paper-cup", "Paper cup (our scan)", 600),
  item("water-bottle", "Water bottle", 600),
  item("avocado", "Avocado", 800),
  item("toy-car", "Toy car", 1000),
  item("boombox", "Boombox", 1200),
  item("lantern", "Lantern", 1400),
  item("chair", "Chair", 1600),
];

export function itemByModelUrl(url: string): LibraryItem | undefined {
  return LIBRARY.find((i) => i.modelUrl === url);
}

export function itemById(id: string): LibraryItem | undefined {
  return LIBRARY.find((i) => i.id === id);
}

/**
 * Objects the user removed from the library (dashboard × button), saved in localStorage.
 * Removed objects disappear from the dashboard library and from My Room.
 */
const REMOVED_KEY = "scanplay:removed";

export function removedIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(REMOVED_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveRemoved(ids: string[]) {
  localStorage.setItem(REMOVED_KEY, JSON.stringify(ids));
}

export function removeFromLibrary(id: string) {
  saveRemoved(Array.from(new Set([...removedIds(), id])));
}

export function restoreToLibrary(id: string) {
  saveRemoved(removedIds().filter((x) => x !== id));
}

export function restoreAllToLibrary() {
  saveRemoved([]);
}

/** The library minus removed objects. */
export function visibleLibrary(): LibraryItem[] {
  const removed = removedIds();
  return LIBRARY.filter((i) => !removed.includes(i.id));
}
