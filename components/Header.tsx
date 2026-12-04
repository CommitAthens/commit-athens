"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/components/app-state";
import { useGame } from "@/components/game";
import { FairyLights, SantaHat } from "@/components/Festive";

const LEVEL: Record<string, string> = { "/hatch": "World 1", "/match": "World 2", "/dispatch": "World 3" };

export function Header() {
  const { state, dispatch } = useAppState();
  const { unlocked } = useGame();
  const path = usePathname();
  const on = state.respectMode;

  return (
    <header className="sticky top-0 z-30 -mx-4 mb-4 bg-paper px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="group flex items-center gap-2 rounded-full">
          <span className="chunky relative grid h-10 w-10 place-items-center rounded-full bg-gold font-display text-xl text-ink transition-transform group-hover:rotate-[-8deg]">
            Π
            {!on && <SantaHat className="-right-2 -top-4 h-5 w-7 rotate-12" />}
          </span>
          <span className="font-display text-2xl leading-none text-ink">Polychronis</span>
        </Link>

        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => dispatch({ type: "toggleRespect" })}
          className="group flex cursor-pointer items-center gap-2 rounded-full py-1 text-sm font-medium text-ink"
        >
          Respect Mode
          <span
            aria-hidden="true"
            className={`chunky relative h-7 w-12 rounded-full ${on ? "bg-dispatch" : "bg-paper-deep"}`}
          >
            <span
              className="absolute left-1 top-1 h-4 w-4 rounded-full bg-ink"
              style={{ transform: on ? "translateX(1.25rem)" : "translateX(0)", transition: "transform var(--dur-short) var(--ease-pop)" }}
            />
          </span>
        </button>
      </div>

      {!on && <FairyLights />}
      {!on && (
        <div className="hud mt-2 flex items-center justify-between text-ink-soft">
          <span>{LEVEL[path] ?? "World map"}</span>
          <span className="flex gap-4">
            <span aria-label={`${unlocked.length} achievements`}>★ {unlocked.length}</span>
            <span aria-label="Lives: many years">∞ years</span>
          </span>
        </div>
      )}
    </header>
  );
}
