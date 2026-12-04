import type { Ceremony } from "@/types";

export const CEREMONIES: Ceremony[] = ["hatch", "match", "dispatch"];

export const CEREMONY_COLORS: Record<Ceremony, string> = {
  hatch: "var(--color-hatch)",
  match: "var(--color-match)",
  dispatch: "var(--color-dispatch)",
};

export const CREAM = "var(--color-paper)";

export type CeremonyCopy = {
  title: string;
  tagline: string;
  respectTagline: string;
  href: string;
};

export const CEREMONY_COPY: Record<Ceremony, CeremonyCopy> = {
  hatch: {
    title: "Hatch",
    tagline: "Baptisms, names, and which grandpa really won.",
    respectTagline: "Welcome a new life, planned with care.",
    href: "/hatch",
  },
  match: {
    title: "Match",
    tagline: "Weddings, now with an early-warning system for aunts.",
    respectTagline: "Celebrate a marriage, beautifully arranged.",
    href: "/match",
  },
  dispatch: {
    title: "Dispatch",
    tagline: "Your final vacation. Ocean views, zero reviews.",
    respectTagline: "A dignified farewell, planned on your terms.",
    href: "/dispatch",
  },
};
