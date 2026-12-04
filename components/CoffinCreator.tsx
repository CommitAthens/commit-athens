"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties } from "react";
import { itemsBy } from "@/data";
import { topMatches } from "@/lib/match";
import type { Item } from "@/types";
import { HairlineFigure } from "./HairlineFigure";
import { FigurativeCoffin, SHAPES, type Shape } from "./FigurativeCoffin";

type Stats = { comfort: number; elegance: number; drama: number; legroom: number };
type Finish = { id: string; name: string; color: string; hi: string; price: number; stats: Partial<Stats> };
type Lining = { id: string; name: string; price: number; stats: Partial<Stats> };
type Extra = { id: string; name: string; price: number; stats: Partial<Stats> };

const FINISHES: Finish[] = [
  { id: "lavender", name: "Lavender lacquer", color: "var(--color-dispatch)", hi: "var(--color-dispatch-deep)", price: 0, stats: { elegance: 2 } },
  { id: "aegean", name: "Aegean blue", color: "var(--color-hatch)", hi: "var(--color-hatch-deep)", price: 300, stats: { comfort: 1, elegance: 1 } },
  { id: "rose", name: "Champagne rose", color: "var(--color-match)", hi: "var(--color-match-deep)", price: 450, stats: { drama: 2 } },
  { id: "gold", name: "Byzantine gold", color: "var(--color-gold)", hi: "var(--color-gold-deep)", price: 1900, stats: { drama: 3, elegance: 1 } },
];

const LININGS: Lining[] = [
  { id: "silk", name: "Silk", price: 600, stats: { comfort: 2, elegance: 1 } },
  { id: "velvet", name: "Velvet", price: 800, stats: { comfort: 3, drama: 1 } },
  { id: "linen", name: "Island linen", price: 250, stats: { comfort: 1, legroom: 1 } },
  { id: "kente", name: "Kente weave", price: 950, stats: { drama: 2, elegance: 2 } },
];

const EXTRAS: Extra[] = [
  { id: "porthole", name: "Sea-view porthole", price: 1200, stats: { drama: 1, elegance: 1 } },
  { id: "pillow", name: "Heated pillow", price: 340, stats: { comfort: 2 } },
  { id: "legroom", name: "Extra legroom, business class", price: 900, stats: { legroom: 3 } },
  { id: "bouzouki", name: "Built-in bouzouki speaker", price: 480, stats: { drama: 2 } },
  { id: "dancers", name: "Pallbearers who dance (Ghana style)", price: 1500, stats: { drama: 3, comfort: 1 } },
];

const BASE: Stats = { comfort: 3, elegance: 3, drama: 2, legroom: 2 };
const BASE_PRICE = 4200;
const CUSTOM_PRICE = 650;
// the cream stage draws the figure in night ink, whatever the page around it is
const PLATE = {
  "--hairline-plate": "var(--color-cream)",
  "--hairline-edge": "oklch(0.32 0.07 300)",
  "--hairline-mid": "oklch(0.55 0.05 300)",
} as CSSProperties;
const STAT_NAMES: Record<keyof Stats, string> = { comfort: "Comfort", elegance: "Elegance", drama: "Drama", legroom: "Leg room" };
const SHAPE_STATS: Record<string, Partial<Stats>> = {
  fish: { drama: 2, comfort: 1 },
  caique: { legroom: 3, drama: 1 },
  plane: { drama: 3, legroom: 2 },
  bouzouki: { drama: 4 },
  olive: { comfort: 2, elegance: 1 },
};

function add(into: Stats, s: Partial<Stats> = {}) {
  for (const k of Object.keys(s) as (keyof Stats)[]) into[k] += s[k] ?? 0;
}

/** Dispatch, stage one: design the coffin, every part of it, and see it live. */
export function CoffinCreator({ onBook }: { onBook: (item: Item) => void }) {
  const photoId = useId();
  const [shape, setShape] = useState<Shape>(SHAPES[0]);
  const [finish, setFinish] = useState(FINISHES[0]);
  const [custom, setCustom] = useState<string | null>(null);
  const [lining, setLining] = useState(LININGS[0]);
  const [extras, setExtras] = useState<string[]>(["pillow"]);
  const [lid, setLid] = useState(62);
  const [engraving, setEngraving] = useState("Many years.");
  const [photo, setPhoto] = useState<string | null>(null);
  const [read, setRead] = useState("rest");

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const color = custom ?? finish.color;
  const hi = custom ? `color-mix(in oklch, ${custom} 55%, var(--color-night))` : finish.hi;

  const { stats, price } = useMemo(() => {
    const s = { ...BASE };
    add(s, custom ? { drama: 1, elegance: 1 } : finish.stats);
    add(s, lining.stats);
    add(s, SHAPE_STATS[shape.id]);
    let p = BASE_PRICE + (custom ? CUSTOM_PRICE : finish.price) + lining.price + shape.price + (photo ? 280 : 0);
    for (const e of EXTRAS) if (extras.includes(e.id)) { add(s, e.stats); p += e.price; }
    return { stats: s, price: p };
  }, [finish, custom, lining, extras, shape, photo]);

  const toggle = (id: string) => setExtras((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]));

  function book() {
    const [match] = topMatches(
      {
        elegance: Math.min(stats.elegance, 10) / 10,
        drama: Math.min(stats.drama, 10) / 10,
        smile: Math.min(stats.comfort, 10) / 10,
        energy: Math.min(stats.legroom, 10) / 10,
        ageBand: "adult",
      },
      itemsBy("dispatch", "coffin"),
      1,
    );
    // the catalogue item keeps its id (the backend knows it); the design rides along in name, blurb and price
    if (match)
      onBook({
        ...match,
        name: shape.id === "classic" ? `${match.name}, made to order` : `${shape.name} figurative coffin`,
        blurb: `${custom ? "Custom colour" : finish.name}, ${lining.name.toLowerCase()} lining${photo ? ", your portrait on the lid" : ""}. Engraved: ${engraving || "nothing"}.`,
        price,
      });
  }

  const stageVars = { "--hairline-hi": hi, "--hairline-lo": color, background: color } as CSSProperties;

  return (
    <section aria-labelledby="creator-title" className="grid gap-6 md:grid-cols-2 md:items-start md:gap-10">
      <div className="flex flex-col gap-5 md:sticky md:top-24">
        <div>
          <h2 id="creator-title" className="text-4xl leading-tight text-ink">Design the coffin</h2>
          <p className="mt-1 text-ink-soft">
            {shape.id === "classic"
              ? "Move toward the head end and the lid opens."
              : "A figurative coffin, after Ghana's tradition: shaped like the life you lived."}
          </p>
        </div>

        {/* the stage */}
        <div className="chunky relative overflow-hidden rounded-[var(--radius-l)] p-3" style={stageVars}>
          <div className="relative rounded-[var(--radius-m)] bg-cream" style={PLATE}>
            {shape.id === "classic" ? (
              <>
                <HairlineFigure name="coffin" value={lid} onRead={setRead} className="relative z-10 w-full" />
                {photo && (
                  // the portrait as a plaque on the lid, set in the drawing's own 2:1 view; it lifts away when the lid opens
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute z-20 block h-[17%] w-[17%] overflow-hidden rounded-full border-[3px] border-gold-deep"
                    style={{
                      left: "50%",
                      top: "47%",
                      transform: "translate(-50%, -50%) rotateX(60deg) rotateZ(45deg)",
                      opacity: read === "rest" ? 1 : 0,
                      transition: "opacity var(--dur-short) var(--ease-lift)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  </span>
                )}
                <span className="hud absolute right-3 top-3 z-20 rounded-full bg-ink px-2.5 py-1 text-paper">{read}</span>
              </>
            ) : (
              <div className="px-4 pb-2 pt-8">
                <FigurativeCoffin shape={shape.id} color={color} photo={photo} name={shape.name} />
              </div>
            )}
            <p className="relative z-10 -mt-2 pb-5 text-center font-display text-2xl text-night" aria-label="Engraving">
              {engraving}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-5 gap-y-3">
          {(Object.keys(STAT_NAMES) as (keyof Stats)[]).map((k) => (
            <div key={k}>
              <dt className="hud flex justify-between text-ink-soft">
                <span>{STAT_NAMES[k]}</span>
                <span className="tabular-nums">{Math.min(stats[k], 10)}/10</span>
              </dt>
              <dd className="mt-1 h-2 overflow-hidden rounded-full bg-paper-deep">
                <span
                  className="block h-full w-full origin-left"
                  style={{ background: color, transform: `scaleX(${Math.min(stats[k], 10) / 10})`, transition: "transform 600ms var(--ease-pop)" }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="mb-1 font-display text-xl text-ink">Shape</legend>
          <p className="mb-3 text-sm text-ink-soft">
            In Ghana, figurative coffins are carved to match a life: a fish for a fisherman, a plane for a traveller.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={shape.id === s.id}
                onClick={() => setShape(s)}
                className={`chunky flex flex-col items-start rounded-[var(--radius-s)] px-3 py-2.5 text-left ${shape.id === s.id ? "bg-ink text-paper" : "bg-white text-ink"}`}
              >
                <span className="font-medium">{s.name}</span>
                <span className="text-xs opacity-75">{s.forWhom}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-display text-xl text-ink">Finish</legend>
          <div className="grid grid-cols-5 gap-3">
            {FINISHES.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={!custom && finish.id === f.id}
                aria-label={f.name}
                onClick={() => { setFinish(f); setCustom(null); }}
                className={`chunky aspect-square rounded-[var(--radius-m)] ${!custom && finish.id === f.id ? "ring-2 ring-cream ring-offset-2 ring-offset-paper" : ""}`}
                style={{ background: f.color }}
              />
            ))}
            <label
              className={`chunky relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-[var(--radius-m)] focus-within:outline focus-within:outline-2 focus-within:outline-gold ${custom ? "ring-2 ring-cream ring-offset-2 ring-offset-paper" : ""}`}
              style={{ background: custom ?? "conic-gradient(var(--color-hatch), var(--color-match), var(--color-gold), var(--color-dispatch), var(--color-hatch))" }}
            >
              <span className="sr-only">Any colour</span>
              <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(e) => setCustom(e.target.value)} />
            </label>
          </div>
          <p className="mt-2 text-sm text-ink-soft">{custom ? `Custom colour ${custom.toUpperCase()}` : finish.name}</p>
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-display text-xl text-ink">Portrait</legend>
          <div className="flex items-center gap-3">
            <label
              htmlFor={photoId}
              className="chunky cursor-pointer rounded-full bg-white px-4 py-2.5 text-sm text-ink focus-within:outline focus-within:outline-2 focus-within:outline-gold"
            >
              {photo ? "Change photo" : "Upload a photo"}
              <input
                id={photoId}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPhoto(URL.createObjectURL(f));
                }}
              />
            </label>
            {photo && (
              <button type="button" onClick={() => setPhoto(null)} className="text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
                Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-sm text-ink-soft">Set on the lid in a gold frame. It stays on this device.</p>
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
                    <span className="text-ink">{e.name}</span>
                    <span className="text-sm tabular-nums text-ink-soft">+€{e.price.toLocaleString("en-US")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <div className="grid grid-cols-2 gap-4">
          <label className={`flex flex-col gap-2 ${shape.id === "classic" ? "" : "opacity-40"}`}>
            <span className="font-display text-xl text-ink">Lid</span>
            <input
              type="range"
              min={40}
              max={80}
              value={lid}
              disabled={shape.id !== "classic"}
              onChange={(e) => setLid(Number(e.target.value))}
              className="accent-[var(--color-dispatch)]"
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
            Reserve this coffin
          </button>
        </div>
      </div>
    </section>
  );
}
