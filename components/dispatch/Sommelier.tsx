"use client";

import { useState } from "react";
import { itemsBy } from "@/data";
import type { Item, Persona } from "@/types";
import { useGame } from "../game";
import { VerdictCard } from "./VerdictCard";

const SOILS = itemsBy("dispatch", "soil");
const DEFAULT_SOIL = SOILS.find((soil) => soil.id === "santorini-pumice") ?? SOILS[0];

export function Sommelier({ initialSoil, onPair, persona, respect }: {
  initialSoil?: Item;
  onPair: (soil: Item) => void;
  persona: Persona;
  respect: boolean;
}) {
  const [soil, setSoil] = useState(initialSoil ?? DEFAULT_SOIL);
  const { unlock } = useGame();

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-4xl leading-tight text-ink">{respect ? "The resting place" : "Soil Sommelier"}</h2>
        <p className="mt-1 text-ink-soft">{respect ? "A quiet place, chosen with care." : "Every soil has a terroir. Yours has a view."}</p>
      </div>
      <label className="flex flex-col gap-2 text-ink">
        {respect ? "Resting place" : "Choose a soil"}
        <select value={soil.id} onChange={(event) => {
          const selected = SOILS.find((item) => item.id === event.target.value);
          if (selected) setSoil(selected);
        }} className="chunky rounded-[var(--radius-s)] bg-white p-3">
          {SOILS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <article className="chunky overflow-hidden rounded-[var(--radius-l)] bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={soil.image} alt="" className="h-56 w-full bg-dispatch object-cover" />
        <div className="p-5">
          <h3 className="text-3xl leading-tight text-ink">{soil.name}</h3>
          {!respect && <p className="mt-1 text-ink-soft">{soil.blurb}</p>}
        </div>
      </article>
      <VerdictCard item={soil} persona={persona} respect={respect} narrate />
      <button type="button" onClick={() => {
        unlock({ id: "terroir", title: "Terroir connoisseur", detail: "Tasted a soil." });
        onPair(soil);
      }} className="chunky rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink">
        {respect ? "Choose this place" : "Pair it with my trunk"}
      </button>
    </section>
  );
}
