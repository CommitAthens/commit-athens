"use client";

import { GIFT_TRY_IT_ENABLED } from "@/lib/config";
import type { RoomView } from "@/lib/types";
import { GiftTryIt } from "../GiftTryIt";
import { PlayerList } from "./PlayerList";

/** Placeholder until Phase 2 (Give) is built: confirms the player's wish is locked in. */
export function GivePhase({ view }: { view: RoomView }) {
  const wish = view.myWish;
  return (
    <>
      <section className="card center">
        <span className="phase-label">Phase 2 · Give</span>
        <h2>🎁 Wishes are locked in</h2>
        {wish && (
          <>
            <p className="muted">{wish.autoFilled ? "You didn't make a wish in time:" : "Your wish:"}</p>
            <p className="wish">“{wish.text}”</p>
          </>
        )}
        <p className="muted small">
          Giving gifts arrives in the next update. You can lock your phone or refresh; you&apos;ll come
          straight back here.
        </p>
      </section>
      {GIFT_TRY_IT_ENABLED && <GiftTryIt />}
      <section className="card">
        <h2>
          Players <span className="count">{view.players.length}</span>
        </h2>
        <PlayerList view={view} />
      </section>
    </>
  );
}
