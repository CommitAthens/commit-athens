"use client";

import { FaceStage } from "@/components/face/FaceStage";
import Link from "next/link";
import { useState } from "react";
import { CeremonyCards } from "@/components/CeremonyCards";
import { Dialogue } from "@/components/Dialogue";
import { HairlineFigure } from "@/components/HairlineFigure";
import { LifeLine } from "@/components/LifeLine";
import { useGame } from "@/components/game";

const INTRO = [
  {
    text: "[warmly] Kalimera! I am Polychronis. [proudly] Baptisms, weddings, send-offs: I plan every ceremony of your life.",
    respect: "Welcome. I am Polychronis, and I will help you plan each ceremony of your life with care.",
  },
  {
    text: "[mischievously] Pick a ceremony, darling. [whispers] I recommend the one with the ocean views.",
    respect: "Choose a ceremony whenever you are ready.",
  },
];

export default function Home() {
  const { unlock } = useGame();
  const [read, setRead] = useState("rest");

  return (
    <main className="flex flex-1 flex-col gap-14 md:gap-20">
      <section className="grid items-center gap-10 pt-2 md:grid-cols-2 md:pt-8">
        <div className="anim-rise">
          <h1 className="shine text-[2.75rem] leading-[1.02] sm:text-[3.5rem] lg:text-[4.5rem]">Every ceremony of your life, handled.</h1>
          <p className="mt-5 max-w-[32rem] text-lg text-ink-soft">
            The five-star concierge for baptisms, weddings and send-offs. You talk, Polychronis plans. Many years.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/dispatch" className="chunky rounded-full bg-ink px-6 py-3 font-medium text-paper">
              Design your send-off
            </Link>
            <Link href="/match" className="chunky rounded-full bg-white px-6 py-3 text-ink">
              Plan a wedding
            </Link>
          </div>
        </div>

        {/* the hero object: the Forever Trunk, live */}
        <figure className="anim-rise relative" style={{ animationDelay: "150ms" }}>
          <div className="chunky relative overflow-hidden rounded-[var(--radius-l)] bg-dispatch p-3">
            <div className="rounded-[var(--radius-m)] bg-paper">
              <HairlineFigure name="coffin" value={74} onRead={setRead} className="w-full" />
            </div>
            <span className="hud absolute right-6 top-6 rounded-full bg-ink px-3 py-1 text-paper">{read}</span>
          </div>
          <figcaption className="mt-3 flex items-center justify-between gap-3 text-sm text-ink-soft">
            <span>The Forever Suite. Move toward the head end.</span>
            <Link href="/dispatch" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">
              Customise it
            </Link>
          </figcaption>
        </figure>
      </section>

      <section aria-label="Ceremonies" className="flex flex-col gap-5">
        <h2 className="text-3xl leading-tight text-ink md:text-4xl">Three ceremonies. One concierge.</h2>
        <CeremonyCards />
      </section>

      <section className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
        <div>
          <h2 className="text-3xl leading-tight text-ink md:text-4xl">He talks. Every line is acted.</h2>
          <p className="mt-3 max-w-[30rem] text-ink-soft">
            Polychronis speaks with ElevenLabs voices and audio tags, so a gasp is a gasp. Press play and say kalimera back.
          </p>
        </div>
        <Dialogue
          lines={INTRO}
          tone="gold"
          onDone={() => unlock({ id: "met", title: "Met the concierge", detail: "Said kalimera back." })}
        />
      </section>

      <FaceStage />

      <LifeLine />

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-edge pt-6 text-sm text-ink-soft">
        <span className="wordmark text-xl text-ink">Polychronis</span>
        <span>Many years. Then a very nice send-off.</span>
      </footer>
    </main>
  );
}
