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
}

const item = (id: string, name: string): LibraryItem => ({
  id,
  name,
  modelUrl: `/models/library/${id}.glb`,
  thumbUrl: `/models/library/${id}.jpg`,
});

export const LIBRARY: LibraryItem[] = [
  item("paper-cup", "Paper cup (our scan)"),
  item("water-bottle", "Water bottle"),
  item("avocado", "Avocado"),
  item("boombox", "Boombox"),
  item("lantern", "Lantern"),
  item("toy-car", "Toy car"),
  item("chair", "Chair"),
];
