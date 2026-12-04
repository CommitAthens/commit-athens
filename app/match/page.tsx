"use client";

import { FaceStage } from "@/components/face/FaceStage";
import { BestManSpeech } from "@/components/match/BestManSpeech";
import { useRespect } from "@/components/game";

export default function MatchPage() {
  const respect = useRespect();
  return (
    <main className="anim-rise mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
      <section className="holo chunky rounded-[var(--radius-l)] bg-white px-5 pb-6 pt-5">
        <p className="hud text-ink-soft">Match, the wedding</p>
        <h1 className="shine mt-1 text-[2.6rem] leading-[1.02]">{respect ? "Welcome every guest." : "The Aunt Detector."}</h1>
        <p className="mt-2 text-ink-soft">{respect ? "See who has arrived." : "Point it at the room. Know who will ask before they ask."}</p>
      </section>

      <FaceStage aunt />
      <BestManSpeech />
    </main>
  );
}
