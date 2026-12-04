"use client";

import type { RoomView } from "@/lib/types";
import { GiftEmoji } from "../GiftEmoji";

/** The gifts the viewer gives, one row per other player. Uses the server's emoji. */
export function GiftList({ view }: { view: RoomView }) {
  const others = view.players.filter((p) => p.id !== view.youId);
  return (
    <ul className="players gift-list">
      {others.map((p) => {
        const gift = view.myGifts[p.id];
        return (
          <li key={p.id}>
            <span className="name">{p.name}</span>
            {gift ? (
              <>
                {gift.autoPicked && <span className="tag">🎲 auto-picked</span>}
                <GiftEmoji match={{ ...gift, message: null }} text={gift.text} variant="chip" />
              </>
            ) : (
              <span className="muted small gift-missing">No gift</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
