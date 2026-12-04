"use client";

import { useEffect, useMemo, useState } from "react";
import { GIFT_MAX, GIFT_PREVIEW_DELAY_MS } from "@/lib/config";
import { matchGift } from "@/lib/gift-emoji";
import { graphemeLength } from "@/lib/text";
import { GiftEmoji } from "./GiftEmoji";

/**
 * Type a gift, see the emoji it becomes. Phase 2 (Give) shows one per recipient.
 * The preview updates once typing pauses so it doesn't flicker per letter. It's
 * only a preview: the server runs matchGift again on save (saveGifts).
 */
export function GiftField({
  label,
  value,
  onChange,
  placeholder = "e.g. bike",
  compact = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Smaller inline preview, for a list of fields (Phase 2). */
  compact?: boolean;
}) {
  const settled = useSettled(value.trim(), GIFT_PREVIEW_DELAY_MS);
  const match = useMemo(() => (settled ? matchGift(settled) : null), [settled]);
  const len = graphemeLength(value.trim());

  return (
    <div className={`gift-field${compact ? " compact" : ""}`}>
      <label className="field">
        <span>
          {label} <em className={len > GIFT_MAX ? "over" : ""}>{len}/{GIFT_MAX}</em>
        </span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      {match && <GiftEmoji match={match} variant={compact ? "chip" : "preview"} />}
    </div>
  );
}

/** `value`, but only after it has stopped changing for `delayMs`. */
function useSettled(value: string, delayMs: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return settled;
}
