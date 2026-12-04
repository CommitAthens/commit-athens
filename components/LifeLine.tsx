import Link from "next/link";

type Stop = { age: number; title: string; line: string; href?: string; fill?: string };

// A life, read backwards: Polychronis plans from the send-off to the font.
const STOPS: Stop[] = [
  { age: 104, title: "The send-off", line: "Ocean views, all inclusive, planned decades early.", href: "/dispatch", fill: "var(--color-dispatch)" },
  { age: 87, title: "The group chat", line: "400 good-morning flowers a week, each in a new font." },
  { age: 63, title: "Becomes the aunt", line: "Now asks every cousin: and when is YOUR turn?" },
  { age: 31, title: "The wedding", line: "412 guests, 380 cousins, one aunt detected at minute three.", href: "/match", fill: "var(--color-match)" },
  { age: 18, title: "Moves out", line: "Back every Sunday with laundry. Leaves with moussaka." },
  { age: 0, title: "The baptism", line: "Two grandpas, one name, zero compromise.", href: "/hatch", fill: "var(--color-hatch)" },
];

/** A compact timeline: a row on wide screens, a list on phones. No scroll effects. */
export function LifeLine() {
  return (
    <section aria-labelledby="lifeline-title">
      <h2 id="lifeline-title" className="text-3xl leading-tight text-ink md:text-4xl">
        A life, planned backwards.
      </h2>
      <p className="mt-2 text-ink-soft">We start at the end, so everything before it can relax.</p>

      <ol className="relative mt-8 grid md:grid-cols-6 md:gap-4">
        {/* the line: down the side on phones, across the top on wide screens */}
        <span aria-hidden="true" className="absolute bottom-3 left-[11px] top-3 w-px bg-edge md:bottom-auto md:left-0 md:right-0 md:top-[11px] md:h-px md:w-auto" />
        {STOPS.map((s) => {
          const body = (
            <>
              <span
                aria-hidden="true"
                className="relative z-10 block h-[23px] w-[23px] shrink-0 rounded-full border border-edge bg-paper"
                style={s.fill ? { background: s.fill, borderColor: s.fill, boxShadow: `0 0 18px ${s.fill}` } : undefined}
              />
              <span className="flex flex-col pb-6 md:pb-0 md:pt-4">
                <span className="font-display text-3xl leading-none text-ink">{s.age}</span>
                <span className="mt-1 font-medium text-ink">{s.title}</span>
                <span className="mt-1 text-sm text-ink-soft">{s.line}</span>
                {s.href && <span className="mt-2 text-sm text-ink underline decoration-edge underline-offset-4 group-hover:decoration-ink">Plan it</span>}
              </span>
            </>
          );
          return (
            <li key={s.age}>
              {s.href ? (
                <Link href={s.href} className="group flex gap-4 rounded-[var(--radius-s)] md:flex-col md:gap-0">
                  {body}
                </Link>
              ) : (
                <div className="flex gap-4 md:flex-col md:gap-0">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
