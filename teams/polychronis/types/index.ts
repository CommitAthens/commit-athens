export type Ceremony = "hatch" | "match" | "dispatch";

export type Persona = {
  smile: number;
  elegance: number;
  drama: number;
  energy: number;
  ageBand: string;
};

export type Item = {
  id: string;
  category: Ceremony;
  kind: string;
  name: string;
  tags: Record<string, number>;
  image: string;
  blurb: string;
  price?: number;
};

export type Verdict = {
  headline: string;
  tastingNote: string;
  badge: string;
};
