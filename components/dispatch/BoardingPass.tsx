"use client";

import { useState } from "react";
import type { Item, Persona } from "@/types";
import { dispatchTool } from "@/lib/client/store";
import { Confetti, useGame, useRespect } from "../game";
import { PlaneIcon } from "../icons";
import { SendOff } from "./SendOff";

export function BoardingPass({ coffin, soil, persona, onClear }: { coffin?: Item; soil?: Item; persona: Persona; onClear: () => void }) {
  const respect = useRespect();
  const { unlock } = useGame();
  const [booked, setBooked] = useState(false);
  const cart = [coffin, soil].filter((item): item is Item => !!item);
  const total = cart.reduce((s, i) => s + (i.price ?? 0), 0);

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-4xl leading-tight text-ink">{respect ? "Your arrangements" : "The Forever Package"}</h2>

      <article className="chunky relative rounded-[var(--radius-l)] bg-white" aria-label="Boarding pass">
        {booked && !respect && <Confetti key="burst" />}
        <div className="rounded-t-[calc(var(--radius-l)-2px)] bg-dispatch px-5 py-4">
          {respect ? (
            <p className="font-display text-3xl text-ink">Arrangement details</p>
          ) : (
            <div className="flex items-end justify-between">
              <div>
                <p className="hud text-ink-soft">From</p>
                <p className="font-display text-5xl leading-none text-ink">HRE</p>
                <p className="text-sm text-ink-soft">Here</p>
              </div>
              <span className="mb-4 anim-float"><PlaneIcon className="h-9 w-9 rotate-90" /></span>
              <div className="text-right">
                <p className="hud text-ink-soft">To</p>
                <p className="font-display text-5xl leading-none text-ink">ELY</p>
                <p className="text-sm text-ink-soft">Elysian Fields</p>
              </div>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-3 px-5 py-4 text-ink">
          <div>
            <dt className="hud text-ink-soft">{respect ? "For" : "Passenger"}</dt>
            <dd className="font-display text-xl">You</dd>
          </div>
          <div>
            <dt className="hud text-ink-soft">Class</dt>
            <dd className="font-display text-xl">{respect ? "Private" : "Forever"}</dd>
          </div>
          <div>
            <dt className="hud text-ink-soft">{respect ? "Date" : "Departs"}</dt>
            <dd className="font-display text-xl">{respect ? "When it is time" : "TBD"}</dd>
          </div>
        </dl>
        {!respect && <p className="-mt-2 px-5 text-sm text-ink-soft">Departure date: TBD (hopefully never).</p>}

        {/* perforation */}
        <div className="relative my-4 border-t-2 border-dashed border-ink/40">
          <span className="absolute -left-[14px] -top-[13px] h-6 w-6 rounded-full border-2 border-ink bg-paper" />
          <span className="absolute -right-[14px] -top-[13px] h-6 w-6 rounded-full border-2 border-ink bg-paper" />
        </div>

        <ul className="flex flex-col gap-2 px-5">
          {cart.length === 0 && <li className="text-ink-soft">{respect ? "Nothing chosen yet." : "Your suitcase is empty. Go build a trunk."}</li>}
          {cart.map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-3">
              <span className="text-ink">{i.name}</span>
              <span className="text-sm tabular-nums text-ink-soft">€{(i.price ?? 0).toLocaleString("en-US")}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-baseline justify-between px-5 pb-5">
          <span className="hud text-ink-soft">Total</span>
          <span className="font-display text-3xl tabular-nums text-ink">€{total.toLocaleString("en-US")}</span>
        </div>

        {/* barcode, made of the cart */}
        <div className="flex h-14 items-stretch gap-[3px] px-5 pb-5" aria-hidden="true">
          {Array.from({ length: 48 }, (_, k) => (
            <span key={k} className="bg-ink" style={{ width: 1 + ((k * 7 + cart.length * 3) % 4), opacity: (k * 13) % 5 === 0 ? 0.25 : 1 }} />
          ))}
        </div>
      </article>

      <SendOff persona={persona} respect={respect} />

      {(!coffin || !soil) && <p className="text-ink-soft">Choose a casket and resting place before confirming.</p>}
      <div className="flex gap-3">
        <button
          type="button"
          disabled={!coffin || !soil || booked}
          onClick={() => {
            if (!coffin || !soil) return;
            for (const item of [coffin, soil]) dispatchTool("bookItem", { itemId: item.id });
            setBooked(true);
            unlock({ id: "booked", title: "Pre-planned", detail: "Very responsible. Your relatives are relieved." });
          }}
          className="chunky flex-1 rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink"
        >
          {booked ? (respect ? "Confirmed" : "Bon voyage (eventually)") : respect ? "Confirm arrangements" : "Confirm reservation"}
        </button>
        <button type="button" onClick={() => { onClear(); setBooked(false); }} className="chunky rounded-full bg-white px-5 py-4 text-ink">
          {respect ? "Start over" : "Unpack"}
        </button>
      </div>
    </section>
  );
}
