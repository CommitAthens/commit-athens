"use client";

import Link from "next/link";
import { useState } from "react";
import type { Ceremony } from "@/types";
import { useRespect } from "./game";

type Node = {
  id: Ceremony;
  name: string;
  world: string;
  rite: string;
  joke: string;
  calm: string;
  x: number;
  y: number;
  fill: string;
  deep: string;
  numeral: string;
};

const NODES: Node[] = [
  { id: "hatch", name: "Hatch", world: "World 1", rite: "Baptism", joke: "Two grandpas enter. One gets the name.", calm: "Welcome a new life.", x: 22, y: 14, fill: "bg-hatch", deep: "var(--color-hatch-deep)", numeral: "I" },
  { id: "match", name: "Match", world: "World 2", rite: "Wedding", joke: "Boss fight: the aunts.", calm: "Celebrate a marriage.", x: 74, y: 46, fill: "bg-match", deep: "var(--color-match-deep)", numeral: "II" },
  { id: "dispatch", name: "Dispatch", world: "World 3", rite: "Send-off", joke: "Your final vacation. Ocean views.", calm: "A farewell on your own terms.", x: 28, y: 80, fill: "bg-dispatch", deep: "var(--color-dispatch-deep)", numeral: "III" },
];

/** The home screen's signature: a life as a three-level world map, with Polychronis as the player token. */
export function LifeMap() {
  const respect = useRespect();
  const [at, setAt] = useState(0);
  const here = NODES[at];

  return (
    <nav aria-label="Ceremonies" className="relative mx-auto aspect-[4/5] w-full [container-type:inline-size]">
      {/* the road between the three worlds */}
      <svg viewBox="0 0 100 125" className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
        <path
          d="M22 17 C 40 20, 90 30, 74 57 S 10 70, 28 100"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="3.2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          opacity="0.9"
        />
        <path
          className="anim-march"
          d="M22 17 C 40 20, 90 30, 74 57 S 10 70, 28 100"
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth="1.6"
          strokeDasharray="6 10"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* the player token rides to whichever world you point at */}
      <span
        aria-hidden="true"
        className="absolute z-20 grid h-12 w-12 place-items-center"
        style={{
          left: 0,
          top: 0,
          transform: `translate(calc(${here.x}cqw - 50%), calc(${here.y * 1.25}cqw - 135%))`,
          transition: "transform 700ms var(--ease-pop)",
        }}
      >
        <span className="chunky grid h-12 w-12 place-items-center rounded-full bg-gold font-display text-2xl text-ink anim-float">Π</span>
      </span>

      {NODES.map((n, i) => (
        <Link
          key={n.id}
          href={`/${n.id}`}
          aria-label={n.name}
          onPointerEnter={() => setAt(i)}
          onFocus={() => setAt(i)}
          className="group absolute z-10 flex w-[46%] flex-col items-center text-center"
          style={{ left: `${n.x}%`, top: `${n.y}%`, transform: "translate(-50%, 0)" }}
        >
          <span className="relative grid place-items-center">
            <span className="absolute inset-0 rounded-full opacity-60" style={{ background: n.deep, animation: "pulse-ring 2.4s var(--ease-lift) infinite", animationDelay: `${i * 0.6}s` }} />
            <span
              className={`chunky relative grid h-24 w-24 place-items-center rounded-full ${n.fill} transition-transform duration-300 group-hover:scale-110`}
              style={{ ["--tilt" as string]: `${i % 2 ? -4 : 4}deg` }}
            >
              <span className="font-display text-4xl text-ink">{n.numeral}</span>
            </span>
          </span>
          <span className="hud mt-3 text-ink-soft">{respect ? n.rite : n.world}</span>
          <span className="font-display text-3xl leading-tight text-ink">{n.name}</span>
          <span className="mt-0.5 max-w-[12rem] text-sm text-ink-soft">{respect ? n.calm : n.joke}</span>
        </Link>
      ))}
    </nav>
  );
}
