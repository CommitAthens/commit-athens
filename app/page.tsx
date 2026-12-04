"use client";

import { FaceStage } from "@/components/face/FaceStage";
import { LifeMap } from "@/components/LifeMap";
import { Dialogue } from "@/components/Dialogue";
import { LifeLine } from "@/components/LifeLine";
import { useGame, useRespect } from "@/components/game";

const INTRO = [
  {
    text: "[warmly] Kalimera! I am Polychronis. [proudly] Baptisms, weddings, send-offs: I plan every ceremony of your life.",
    respect: "Welcome. I am Polychronis, and I will help you plan each ceremony of your life with care.",
  },
  {
    text: "[mischievously] Three worlds, one road. Pick a world, darling. [whispers] I recommend the one with the ocean views.",
    respect: "Choose a ceremony below whenever you are ready.",
  },
];

export default function Home() {
  const respect = useRespect();
  const { unlock } = useGame();

  return (
    <main className="flex flex-1 flex-col gap-6">
      <section className="anim-rise">
        <h1 className="text-[2.75rem] leading-[1.02] text-ink">
          {respect ? "Every ceremony, planned with care." : "Your life has three levels."}
        </h1>
        <p className="mt-3 max-w-[22rem] text-lg text-ink-soft">
          {respect ? "Baptism, wedding and farewell, with one concierge." : "Polychronis is the concierge for all of them. Many years."}
        </p>
      </section>

      <LifeMap />

      <Dialogue
        lines={INTRO}
        tone="gold"
        onDone={() => unlock({ id: "met", title: "Met the concierge", detail: "Said kalimera back." })}
      />

      <FaceStage />

      <LifeLine />
    </main>
  );
}
