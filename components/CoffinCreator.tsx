"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { Item } from "@/types";
import { HairlineFigure } from "./HairlineFigure";
import { useRespect } from "./game";

type Finish = { id: string; name: string; fill: string; hi: string; lo: string; price: number; stats: Partial<Stats> };
type Lining = { id: string; name: string; price: number; stats: Partial<Stats> };
type Extra = { id: string; name: string; calm: string; price: number; stats: Partial<Stats> };
type Stats = { comfort: number; elegance: number; drama: number; legroom: number };

const FINISHES: Finish[] = [
  { id: "lavender", name: "Lavender lacquer", fill: "bg-dispatch", hi: "var(--color-dispatch-deep)", lo: "var(--color-dispatch)", price: 0, stats: { elegance: 2 } },
  { id: "aegean", name: "Aegean blue", fill: "bg-hatch", hi: "var(--color-hatch-deep)", lo: "var(--color-hatch)", price: 300, stats: { comfort: 1, elegance: 1 } },
  { id: "rose", name: "Champagne rose", fill: "bg-match", hi: "var(--color-match-deep)", lo: "var(--color-match)", price: 450, stats: { drama: 2 } },
  { id: "gold", name: "Byzantine gold", fill: "bg-gold", hi: "var(--color-gold-deep)", lo: "var(--color-gold)", price: 1900, stats: { drama: 3, elegance: 1 } },
];

const LININGS: Lining[] = [
  { id: "silk", name: "Silk", price: 600, stats: { comfort: 2, elegance: 1 } },
  { id: "velvet", name: "Velvet", price: 800, stats: { comfort: 3, drama: 1 } },
  { id: "linen", name: "Island linen", price: 250, stats: { comfort: 1, legroom: 1 } },
];

const EXTRAS: Extra[] = [
  { id: "porthole", name: "Sea-view porthole", calm: "A small window", price: 1200, stats: { drama: 1, elegance: 1 } },
  { id: "pillow", name: "Heated pillow", calm: "A soft pillow", price: 340, stats: { comfort: 2 } },
  { id: "legroom", name: "Extra legroom, business class", calm: "Extra length", price: 900, stats: { legroom: 3 } },
  { id: "bouzouki", name: "Built-in bouzouki speaker", calm: "A music speaker", price: 480, stats: { drama: 2 } },
];

const BASE: Stats = { comfort: 3, elegance: 3, drama: 2, legroom: 2 };
const BASE_PRICE = 4200;
const STAT_NAMES: Record<keyof Stats, string> = { comfort: "Comfort", elegance: "Elegance", drama: "Drama", legroom: "Leg room" };

function add(into: Stats, s: Partial<Stats>) {
  for (const k of Object.keys(s) as (keyof Stats)[]) into[k] += s[k] ?? 0;
}

/** Dispatch, stage one: build your own coffin like a game character, on a live Hairline figure. */
export function CoffinCreator({ onBook }: { onBook: (item: Item) => void }) {
  const respect = useRespect();
  const [finish, setFinish] = useState(FINISHES[0]);
  const [lining, setLining] = useState(LININGS[0]);
  const [extras, setExtras] = useState<string[]>(["pillow"]);
  const [lid, setLid] = useState(76);
  const [engraving, setEngraving] = useState("Many years.");
  const [read, setRead] = useState("rest");

  const { stats, price } = useMemo(() => {
    const s = { ...BASE };
    add(s, finish.stats);
    add(s, lining.stats);
    let p = BASE_PRICE + finish.price + lining.price;
    for (const e of EXTRAS) if (extras.includes(e.id)) { add(s, e.stats); p += e.price; }
    return { stats: s, price: p };
  }, [finish, lining, extras]);

  const toggle = (id: string) => setExtras((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));

  function book() {
    onBook({
      id: `custom-${finish.id}-${lining.id}-${[...extras].sort().join("-")}`,
      category: "dispatch",
      kind: "coffin",
      name: respect ? `Casket, ${finish.name.toLowerCase()}` : `Forever Trunk, ${finish.name.toLowerCase()}`,
      tags: { elegance: stats.elegance / 10, drama: stats.drama / 10, smile: stats.comfort / 10, energy: stats.legroom / 10 },
      image: "",
      blurb: `${lining.name} lining${extras.length ? `, ${extras.length} extras` : ""}. Engraved: ${engraving || (respect ? "none" : "nothing, very modern")}.`,
      price,
    });
  }

  const figureVars = { "--hairline-hi": finish.hi, "--hairline-lo": finish.lo } as CSSProperties;

  return (
    <section aria-labelledby="creator-title" className="grid gap-6 md:grid-cols-2 md:items-start md:gap-10">
      <div className="flex flex-col gap-5 md:sticky md:top-24">
      <div>
        <h2 id="creator-title" className="text-4xl leading-tight text-ink">
          {respect ? "Choose the casket" : "Build your forever trunk"}
        </h2>
        <p className="mt-1 text-ink-soft">
          {respect ? "Every detail, chosen by you." : "Move toward the clasp. It opens for you."}
        </p>
      </div>

      {/* the stage */}
      <div className={`chunky relative overflow-hidden rounded-[var(--radius-l)] ${finish.fill}`} style={figureVars}>
        <div className="absolute inset-x-6 bottom-5 top-5 rounded-[var(--radius-m)] bg-paper" />
        <HairlineFigure name="trunk" value={lid} onRead={setRead} className="relative z-10 w-full" />
        <span className="hud absolute right-5 top-7 z-10 rounded-full bg-ink px-2.5 py-1 text-paper">{read}</span>
        <p className="absolute inset-x-0 bottom-8 z-10 text-center font-display text-2xl text-ink" aria-label="Engraving">
          {engraving}
        </p>
      </div>

      {/* RPG stats */}
      <dl className={`grid grid-cols-2 gap-x-5 gap-y-3 ${respect ? "hidden" : ""}`}>
        {(Object.keys(STAT_NAMES) as (keyof Stats)[]).map((k) => (
          <div key={k}>
            <dt className="hud flex justify-between text-ink-soft">
              <span>{STAT_NAMES[k]}</span>
              <span className="tabular-nums">{Math.min(stats[k], 10)}/10</span>
            </dt>
            <dd className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-white">
              <span
                className="block h-full w-full origin-left bg-ink"
                style={{ transform: `scaleX(${Math.min(stats[k], 10) / 10})`, transition: "transform 600ms var(--ease-pop)" }}
              />
            </dd>
          </div>
        ))}
      </dl>

      </div>
      <div className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 font-display text-xl text-ink">Finish</legend>
        <div className="grid grid-cols-4 gap-3">
          {FINISHES.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={finish.id === f.id}
              aria-label={f.name}
              onClick={() => setFinish(f)}
              className={`chunky aspect-square rounded-[var(--radius-m)] ${f.fill} ${finish.id === f.id ? "ring-4 ring-ink ring-offset-2 ring-offset-paper" : ""}`}
            />
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-soft">{finish.name}</p>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-display text-xl text-ink">Lining</legend>
        <div className="flex flex-wrap gap-2">
          {LININGS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={lining.id === l.id}
              onClick={() => setLining(l)}
              className={`chunky rounded-full px-4 py-2 text-sm ${lining.id === l.id ? "bg-ink text-paper" : "bg-white text-ink"}`}
            >
              {l.name}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-display text-xl text-ink">Upgrades</legend>
        <ul className="flex flex-col gap-2">
          {EXTRAS.map((e) => {
            const on = extras.includes(e.id);
            return (
              <li key={e.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(e.id)}
                  className={`chunky flex w-full items-center justify-between rounded-[var(--radius-s)] px-4 py-3 text-left ${on ? "bg-dispatch" : "bg-white"}`}
                >
                  <span className="text-ink">{respect ? e.calm : e.name}</span>
                  <span className="text-sm tabular-nums text-ink-soft">+€{e.price.toLocaleString("en-US")}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-2">
          <span className="font-display text-xl text-ink">Lid</span>
          <input
            type="range"
            min={48}
            max={104}
            value={lid}
            onChange={(e) => setLid(Number(e.target.value))}
            className="accent-[var(--color-ink)]"
          />
          <span className="hud text-ink-soft">opens to {lid}°</span>
        </label>
        <label className="flex min-w-0 flex-col gap-2">
          <span className="font-display text-xl text-ink">Engraving</span>
          <input
            value={engraving}
            maxLength={22}
            onChange={(e) => setEngraving(e.target.value)}
            className="chunky w-full min-w-0 rounded-[var(--radius-s)] bg-white px-3 py-2 text-ink"
          />
        </label>
      </div>

      <div className="chunky flex items-center justify-between gap-3 rounded-full bg-ink py-2 pl-6 pr-2 text-paper">
        <span className="flex flex-col leading-tight">
          <span className="hud text-ink-soft">Total</span>
          <span className="font-display text-2xl tabular-nums">€{price.toLocaleString("en-US")}</span>
        </span>
        <button type="button" onClick={book} className="chunky rounded-full bg-gold px-5 py-3 font-medium text-ink">
          {respect ? "Reserve" : "Book this trunk"}
        </button>
      </div>
      </div>
    </section>
  );
}
