"use client";

import type { RoomView } from "@/lib/types";
import { GiftList } from "./GiftList";

/**
 * After Phase 2. What happens next (the reveal) is deferred (PRD D1), so for now
 * players see only the gifts they gave.
 */
export function DonePhase({ view }: { view: RoomView }) {
  return (
    <>
      <section className="card center">
        <span className="phase-label">All done</span>
        <h2>🎉 Every gift is in</h2>
        <p className="muted small">
          The reveal arrives in a later update. You can lock your phone or refresh; you&apos;ll come
          straight back here.
        </p>
      </section>
      <section className="card">
        <h2>Your gifts</h2>
        <GiftList view={view} />
      </section>
    </>
  );
}
