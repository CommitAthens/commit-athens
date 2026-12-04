"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/components/app-state";
import { RespectSwitch } from "@/components/RespectSwitch";
import { useGame } from "@/components/game";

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
          <span className="chunky grid h-10 w-10 place-items-center rounded-full bg-gold font-display text-xl text-ink transition-transform group-hover:rotate-[-8deg]">
            Π
          </span>
          <span className="font-display text-2xl leading-none text-ink">Polychronis</span>
        </Link>

        <RespectSwitch checked={on} onChange={(on) => dispatch({ type: "setRespect", on })} />
      </div>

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
