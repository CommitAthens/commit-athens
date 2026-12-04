// TODO(B1): local stand-ins until data/ lands on the backend track. Same Item shape.
import type { Item, Verdict } from "@/types";

export const COFFINS: Item[] = [
  { id: "c-trunk", category: "dispatch", kind: "coffin", name: "The Forever Trunk", tags: { elegance: 0.9, drama: 0.5, smile: 0.6, energy: 0.3 }, image: "", blurb: "Steamer-trunk lines, quilted silk, one very good pillow.", price: 4200 },
  { id: "c-gondola", category: "dispatch", kind: "coffin", name: "Gondola Suite", tags: { elegance: 0.8, drama: 0.9, smile: 0.4, energy: 0.2 }, image: "", blurb: "Lacquered, Venetian, slightly too long for the hallway.", price: 6800 },
  { id: "c-olive", category: "dispatch", kind: "coffin", name: "Olive Grove Classic", tags: { elegance: 0.6, drama: 0.2, smile: 0.8, energy: 0.5 }, image: "", blurb: "Solid olive wood from Kalamata. Smells faintly of a good salad.", price: 3100 },
  { id: "c-aegean", category: "dispatch", kind: "coffin", name: "Aegean Blue Cabin", tags: { elegance: 0.7, drama: 0.4, smile: 0.9, energy: 0.7 }, image: "", blurb: "Whitewashed sides, blue lid, a door that never sticks.", price: 3900 },
  { id: "c-flatpack", category: "dispatch", kind: "coffin", name: "Flat-pack Odyssey", tags: { elegance: 0.3, drama: 0.1, smile: 0.7, energy: 0.9 }, image: "", blurb: "Some assembly required. The nephews have volunteered.", price: 990 },
];

export const COFFIN_TINT: Record<string, string> = {
  "c-trunk": "var(--color-dispatch)",
  "c-gondola": "var(--color-match)",
  "c-olive": "var(--color-gold)",
  "c-aegean": "var(--color-hatch)",
  "c-flatpack": "var(--color-paper-deep)",
};

export const SOIL: Item & { notes: string[]; region: string } = {
  id: "s-santorini",
  category: "dispatch",
  kind: "soil",
  name: "Santorini Volcanic, 2026",
  tags: { elegance: 0.8, drama: 0.9 },
  image: "",
  blurb: "Black pumice over white ash, sea air on the finish.",
  price: 1450,
  notes: ["pumice", "sea salt", "a hint of oregano"],
  region: "Oia, south-west slope, sunset side",
};

export const SOIL_LINES = {
  text: "[inhales deeply] Ah. Santorini volcanic. [whispers] Notes of pumice, sea salt and, unmistakably, oregano. [warmly] A soil with a view. You will never want to leave.",
  respect: "Santorini volcanic soil, on the sunset slope at Oia. A calm, beautiful place, chosen with care.",
};

export const STUB_VERDICT: Verdict = {
  headline: "A perfect match, darling",
  tastingNote: "Elegant, a touch dramatic, smiles on the finish.",
  badge: "Five stars",
};
