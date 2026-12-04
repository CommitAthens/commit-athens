"use client";

import { useState } from "react";
import type { Item } from "@/types";
import { useAppState } from "./app-state";
import { Confetti, useGame, useRespect } from "./game";
import { CoffinCreator } from "./CoffinCreator";
import { SwipeDeck } from "./SwipeDeck";
import { Dialogue } from "./Dialogue";
import { PlaneIcon } from "./icons";
import { coffins, soils } from "@/data/dispatch";
import { SOIL_LINES } from "./stubs";

const TINTS = ["var(--color-dispatch)", "var(--color-hatch)", "var(--color-match)", "var(--color-gold)", "var(--color-paper-deep)"];
// images for these land with the photo set; until then the cards show their letter tiles
const COFFINS = coffins.slice(0, 8).map((i) => ({ ...i, image: "" }));
const SOIL = soils.find((s) => s.id === "santorini-pumice") ?? soils[0];
const NOTES = ["pumice", "sea salt", "a hint of oregano"];

const STAGES = [
  { id: "create", label: "Create", calm: "Casket" },
  { id: "match", label: "Match", calm: "Compare" },
  { id: "soil", label: "Soil", calm: "Resting place" },
  { id: "checkout", label: "Board", calm: "Confirm" },
] as const;
type Stage = (typeof STAGES)[number]["id"];

export function DispatchLevel() {
  const respect = useRespect();
  const { state, dispatch } = useAppState();
  const { unlock } = useGame();
  const [stage, setStage] = useState<Stage>("create");

  const book = (item: Item) => dispatch({ type: "addToCart", item });

  return (
    <main className="anim-rise mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6">
      <section className="holo chunky rounded-[var(--radius-l)] bg-white px-5 pb-6 pt-5">
        <p className="hud text-ink-soft">Dispatch, the send-off</p>
        <h1 className="shine mt-1 text-[2.6rem] leading-[1.02]">
          {respect ? "A farewell, on your terms." : "Your final vacation."}
        </h1>
        <p className="mt-2 text-ink-soft">{respect ? "Planned by you, for you, with care." : "All inclusive. Ocean views. Checkout: never."}</p>
      </section>

      <nav aria-label="Stages" className="grid grid-cols-4 gap-2 md:max-w-2xl">
        {STAGES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-current={stage === s.id ? "step" : undefined}
            onClick={() => setStage(s.id)}
            className={`chunky flex flex-col items-center rounded-[var(--radius-s)] px-1 py-2 ${stage === s.id ? "bg-ink text-paper" : "bg-white text-ink"}`}
          >
            <span className="hud opacity-70">Step {i + 1}</span>
            <span className="text-sm">{respect ? s.calm : s.label}</span>
          </button>
        ))}
      </nav>

      <div key={stage} className="anim-rise">
        {stage === "create" && (
          <CoffinCreator
            onBook={(item) => {
              book(item);
              unlock({ id: "creator", title: "Interior designer", detail: "Built a trunk from scratch." });
              setStage("match");
            }}
          />
        )}

        {stage === "match" && (
          <section className="flex flex-col gap-5">
            <div>
              <h2 className="text-4xl leading-tight text-ink">{respect ? "Compare caskets" : "Coffin Match"}</h2>
              <p className="mt-1 text-ink-soft">{respect ? "Keep the ones that feel right." : "Swipe right on your forever home."}</p>
            </div>
            <SwipeDeck
              items={COFFINS}
              tintOf={(i) => TINTS[COFFINS.indexOf(i) % TINTS.length]}
              likeLabel={respect ? "Keep" : "Book"}
              passLabel={respect ? "Skip" : "Pass"}
              emptyText={respect ? "That is every casket." : "That's the whole showroom, darling."}
              onLike={(item) => {
                book(item);
                unlock({ id: "match", title: "It's a match", detail: "Swiped right on a coffin." });
              }}
              onEmpty={() => setStage("soil")}
            />
          </section>
        )}

        {stage === "soil" && <Sommelier onNext={() => setStage("checkout")} onPair={() => book(SOIL)} />}

        {stage === "checkout" && <BoardingPass cart={state.cart} onClear={() => dispatch({ type: "clearCart" })} />}
      </div>
    </main>
  );
}

function Sommelier({ onNext, onPair }: { onNext: () => void; onPair: () => void }) {
  const respect = useRespect();
  const { unlock } = useGame();
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-4xl leading-tight text-ink">{respect ? "The resting place" : "Soil Sommelier"}</h2>
        <p className="mt-1 text-ink-soft">{respect ? "A quiet place, chosen with care." : "Every soil has a terroir. Yours has a view."}</p>
      </div>

      <article className="chunky relative overflow-hidden rounded-[var(--radius-l)] bg-white">
        <div className="relative h-56 overflow-hidden bg-paper">
          {/* strata: pumice, ash, sea */}
          {[
            ["var(--color-hatch)", "0%", "22%"],
            ["var(--color-paper)", "22%", "40%"],
            ["var(--color-dispatch)", "40%", "64%"],
            ["var(--color-match)", "64%", "82%"],
            ["var(--color-gold)", "82%", "100%"],
          ].map(([c, a, b], k) => (
            <span
              key={k}
              className="absolute inset-x-0 block"
              style={{ background: c, top: a, height: `calc(${b} - ${a})`, clipPath: `polygon(0 ${8 + k * 3}%, 100% 0, 100% 100%, 0 100%)`, animation: `rise 800ms var(--ease-pop) ${k * 90}ms both` }}
            />
          ))}
          {!respect && <span className="absolute left-5 top-4 hud rounded-full bg-paper px-3 py-1 text-ink">Vintage 2026</span>}
        </div>
        <div className="p-5">
          <h3 className="text-3xl leading-tight text-ink">{SOIL.name}</h3>
          <p className="mt-1 text-ink-soft">{SOIL.blurb}</p>
          {!respect && (<ul className="mt-4 flex flex-wrap gap-2" aria-label="Tasting notes">
            {NOTES.map((n) => (
              <li key={n} className="chunky rounded-full bg-paper px-3 py-1 text-sm text-ink">
                {n}
              </li>
            ))}
          </ul>)}
        </div>
      </article>

      <Dialogue
        lines={[SOIL_LINES]}
        tone="dispatch"
        speaker={respect ? "Polychronis" : "The Sommelier"}
        onDone={() => unlock({ id: "terroir", title: "Terroir connoisseur", detail: "Tasted a soil." })}
      />

      <button
        type="button"
        onClick={() => {
          onPair();
          onNext();
        }}
        className="chunky rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink"
      >
        {respect ? "Choose this place" : "Pair it with my trunk"}
      </button>
    </section>
  );
}

function BoardingPass({ cart, onClear }: { cart: Item[]; onClear: () => void }) {
  const respect = useRespect();
  const { unlock } = useGame();
  const [booked, setBooked] = useState(false);
  const total = cart.reduce((s, i) => s + (i.price ?? 0), 0);

  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-4xl leading-tight text-ink">{respect ? "Your arrangements" : "The Forever Package"}</h2>

      <article className="holo chunky relative rounded-[var(--radius-l)] bg-white" aria-label="Boarding pass">
        {booked && !respect && <Confetti key="burst" />}
        <div className="rounded-t-[calc(var(--radius-l)-2px)] bg-dispatch px-5 py-4">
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
        </div>

        <dl className="grid grid-cols-3 gap-3 px-5 py-4 text-ink">
          <div>
            <dt className="hud text-ink-soft">Passenger</dt>
            <dd className="font-display text-xl">You</dd>
          </div>
          <div>
            <dt className="hud text-ink-soft">Class</dt>
            <dd className="font-display text-xl">Forever</dd>
          </div>
          <div>
            <dt className="hud text-ink-soft">Departs</dt>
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

      <div className="flex gap-3">
        <button
          type="button"
          disabled={cart.length === 0 || booked}
          onClick={() => {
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
