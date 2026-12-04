import Link from "next/link";

const CARDS = [
  {
    href: "/hatch",
    name: "Hatch",
    rite: "Baptism",
    line: "Two grandpas, one name. We compare faces and settle it before the coffee.",
    feature: "Grandpa face-off",
    fill: "var(--color-hatch)",
    numeral: "I",
  },
  {
    href: "/match",
    name: "Match",
    rite: "Wedding",
    line: "Venues, vows and an early-warning system for the aunts.",
    feature: "Aunt Detector",
    fill: "var(--color-match)",
    numeral: "II",
  },
  {
    href: "/dispatch",
    name: "Dispatch",
    rite: "Send-off",
    line: "Your final vacation, planned like a five-star trip. Ocean views included.",
    feature: "Design your own coffin",
    fill: "var(--color-dispatch)",
    numeral: "III",
  },
];

/** The three ceremonies as clear, tappable cards: what it is, what you can do there, one action. */
export function CeremonyCards() {
  return (
    <ul className="grid gap-4 md:grid-cols-3">
      {CARDS.map((c, i) => (
        <li key={c.href} className="anim-rise" style={{ animationDelay: `${120 + i * 90}ms` }}>
          <Link
            href={c.href}
            aria-label={c.name}
            className="chunky group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-l)] bg-white p-5"
            style={{ ["--color-glow" as string]: c.fill }}
          >
            <span
              aria-hidden="true"
              className="absolute -right-6 -top-10 font-display text-[9rem] leading-none opacity-[0.08] transition-transform duration-700 group-hover:-translate-x-2 group-hover:scale-110"
              style={{ color: c.fill }}
            >
              {c.numeral}
            </span>
            <span className="flex items-center gap-2">
              <span className="block h-2.5 w-2.5 rounded-full" style={{ background: c.fill }} aria-hidden="true" />
              <span className="hud text-ink-soft">{c.rite}</span>
            </span>
            <span className="mt-3 font-display text-4xl leading-none text-ink">{c.name}</span>
            <span className="mt-3 flex-1 text-ink-soft">{c.line}</span>
            <span className="mt-5 flex items-center justify-between gap-3 border-t border-edge pt-4">
              <span className="text-sm text-ink">{c.feature}</span>
              <span
                className="grid h-9 w-9 place-items-center rounded-full text-night transition-transform group-hover:translate-x-1"
                style={{ background: c.fill }}
                aria-hidden="true"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
