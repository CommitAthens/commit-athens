"use client";

import { useState } from "react";
import type { Item, Persona } from "@/types";
import { useAppState } from "./app-state";
import { useGame, useRespect } from "./game";
import { CoffinCreator } from "./CoffinCreator";
import { SwipeDeck } from "./SwipeDeck";
import { itemsBy } from "@/data";
import { topMatches } from "@/lib/match";
import { BoardingPass } from "./dispatch/BoardingPass";
import { Sommelier } from "./dispatch/Sommelier";
import { VerdictCard } from "./dispatch/VerdictCard";

const TINTS = ["var(--color-dispatch)", "var(--color-hatch)", "var(--color-match)", "var(--color-gold)", "var(--color-paper-deep)"];
const COFFINS = itemsBy("dispatch", "coffin");
const DEFAULT_PERSONA: Persona = { smile: 0.7, elegance: 0.65, drama: 0.35, energy: 0.5, ageBand: "adult" };

const STAGES = [
  { id: "create", label: "Create", calm: "Casket" },
  { id: "match", label: "Match", calm: "Compare" },
  { id: "soil", label: "Soil", calm: "Resting place" },
  { id: "checkout", label: "Board", calm: "Confirm" },
] as const;
type Stage = (typeof STAGES)[number]["id"];

export function DispatchLevel() {
  const respect = useRespect();
  const { state } = useAppState();
  const { unlock } = useGame();
  const [stage, setStage] = useState<Stage>("create");

  const [coffin, setCoffin] = useState<Item>();
  const [soil, setSoil] = useState<Item>();
  const persona = state.persona ?? DEFAULT_PERSONA;
  const matches = topMatches(persona, COFFINS, 8);
  const recommended = coffin ?? matches[0];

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
              setCoffin(item);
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
              key={matches.map((item) => item.id).join(",")}
              items={matches}
              showBlurb={!respect}
              tintOf={(i) => TINTS[matches.indexOf(i) % TINTS.length]}
              likeLabel={respect ? "Keep" : "Book"}
              passLabel={respect ? "Skip" : "Pass"}
              emptyText={respect ? "That is every casket." : "That's the whole showroom, darling."}
              onLike={(item) => {
                setCoffin(item);
                unlock({ id: "match", title: "It's a match", detail: "Swiped right on a coffin." });
              }}
            />
            <VerdictCard item={recommended} persona={persona} respect={respect} />
            <button type="button" className="chunky rounded-full bg-gold px-6 py-4 text-ink" onClick={() => {
              setCoffin(recommended);
              setStage("soil");
            }}>
              {respect ? "Continue with this casket" : "Continue to Soil"}
            </button>
          </section>
        )}

        {stage === "soil" && <Sommelier persona={persona} respect={respect} initialSoil={soil} onPair={(item) => { setSoil(item); setStage("checkout"); }} />}

        {stage === "checkout" && <BoardingPass coffin={coffin} soil={soil} persona={persona} onClear={() => { setCoffin(undefined); setSoil(undefined); setStage("create"); }} />}
      </div>
    </main>
  );
}
