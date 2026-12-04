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
