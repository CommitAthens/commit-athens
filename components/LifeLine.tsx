"use client";

import Link from "next/link";
import { useRespect } from "./game";

type Stop = {
  age: number;
  title: string;
  calmTitle?: string;
  joke: string;
  calm: string;
  href?: string;
  cta?: string;
  fill: string;
  drama: number;
};

// Read top to bottom: Polychronis plans backwards, from the send-off to the font.
const STOPS: Stop[] = [
  { age: 104, title: "The send-off", joke: "Ocean views, all inclusive, planned by you decades early. Very responsible. Your relatives are furious they cannot argue about it.", calm: "A farewell you planned yourself, so no one has to guess.", href: "/dispatch", cta: "Plan Dispatch", fill: "bg-dispatch", drama: 0.2 },
  { age: 87, title: "Joins the family group chat", calmTitle: "Close to family", joke: "Sends 400 good-morning flowers a week. Each one is a different font.", calm: "Stays close to family, every morning.", fill: "bg-paper-deep", drama: 0.55 },
  { age: 63, title: "Becomes the aunt", calmTitle: "Welcomes the next generation", joke: "Full circle. You now ask every single cousin: and when is YOUR turn?", calm: "Welcomes the next generation to every celebration.", fill: "bg-match", drama: 0.95 },
  { age: 41, title: "Name day number 41", calmTitle: "A name day", joke: "The barista still spells it Polihronis. You let it go. Growth.", calm: "Another name day among friends.", fill: "bg-paper-deep", drama: 0.4 },
  { age: 31, title: "The wedding", joke: "412 guests. 380 cousins. One aunt detected at minute three.", calm: "A celebration of two families becoming one.", href: "/match", cta: "Plan Match", fill: "bg-match", drama: 0.85 },
  { age: 18, title: "Moves out", calmTitle: "A home of their own", joke: "Returns every Sunday with laundry and leaves with six containers of moussaka.", calm: "Starts a home of their own.", fill: "bg-paper-deep", drama: 0.5 },
  { age: 0, title: "The baptism", joke: "Two grandpas enter. One gets the name. The other gets the sweets.", calm: "A new life, welcomed with love.", href: "/hatch", cta: "Plan Hatch", fill: "bg-hatch", drama: 0.7 },
];

/** The road from 100 down: x is the family drama level, y is the scroll. */
function roadPath(): string {
  const n = STOPS.length;
  const pts = STOPS.map((s, i) => [12 + s.drama * 76, ((i + 0.5) / n) * 100] as const);
  let d = `M ${pts[0][0]} 0 L ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < n; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const my = (y0 + y1) / 2;
    d += ` C ${x0} ${my}, ${x1} ${my}, ${x1} ${y1}`;
  }
  return d + ` L ${pts[n - 1][0]} 100`;
}
const ROAD = roadPath();

export function LifeLine() {
  const respect = useRespect();

  return (
    <section aria-labelledby="lifeline-title" className="mt-10 flex flex-col gap-4">
      <div>
        <p className="hud text-ink-soft">{respect ? "A life, in ceremonies" : "Speedrun, reversed"}</p>
        <h2 id="lifeline-title" className="shine mt-1 text-[2.6rem] leading-[1.02]">
          {respect ? "Plan from the end." : "Plan backwards. Start at the end."}
        </h2>
        <p className="mt-2 text-ink-soft">
          {respect ? "Scroll through a long life and the ceremonies along it." : "Scroll down a life of many years. The line is the family drama level."}
        </p>
      </div>

      <div className="relative">
        {/* the drama graph, drawn as you scroll */}
        <svg className="pointer-events-none absolute inset-y-0 left-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[25, 50, 75].map((x) => (
            <line key={x} x1={x} x2={x} y1="0" y2="100" stroke="var(--color-ink-faint)" strokeWidth="1" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" opacity="0.5" />
          ))}
          <path d={ROAD} fill="none" stroke="var(--color-dispatch)" strokeWidth="14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <path className="draw-on-scroll" pathLength={1} d={ROAD} fill="none" stroke="var(--color-ink)" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className={`hud pointer-events-none sticky top-24 z-10 -mb-6 flex justify-between px-1 text-ink-faint ${respect ? "invisible" : ""}`} aria-hidden="true">
          <span>calm</span>
          <span>drama</span>
        </div>

        <ol className="relative flex flex-col">
          {STOPS.map((s, i) => {
            const left = s.drama > 0.5;
            return (
              <li key={s.age} className="relative flex min-h-[22rem] items-center py-6">
                {/* the node where the line passes this age */}
                <span
                  className={`chunky absolute z-10 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-full ${s.fill}`}
                  style={{ left: `${12 + s.drama * 76}%` }}
                  aria-hidden="true"
                >
                  <span className="hud text-ink">{s.age}</span>
                </span>
                <article
                  className={`reveal chunky relative z-20 w-[72%] rounded-[var(--radius-m)] bg-white p-4 ${left ? "mr-auto" : "ml-auto"}`}
                  style={{ ["--from" as string]: left ? "-48px" : "48px", marginTop: i % 2 ? "7rem" : "-7rem" }}
                >
                  <p className="age font-display text-6xl leading-none text-ink">
                    {s.age}
                    <span className="ml-1 text-lg text-ink-soft">{s.age === 1 ? "year" : "years"}</span>
                  </p>
                  <h3 className="mt-2 text-2xl leading-tight text-ink">{respect ? s.calmTitle ?? s.title : s.title}</h3>
                  <p className="mt-1 text-ink-soft">{respect ? s.calm : s.joke}</p>
                  {s.href && (
                    <Link href={s.href} className={`chunky mt-3 inline-block rounded-full px-4 py-2 font-medium text-ink ${s.fill}`}>
                      {s.cta}
                    </Link>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="text-center font-display text-2xl text-ink">{respect ? "For every ceremony of your life." : "Polychronis. Many years. Then a very nice send-off."}</p>
    </section>
  );
}
