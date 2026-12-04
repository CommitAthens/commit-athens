import { GIFT_SHOW_LOW_CONFIDENCE_MESSAGE } from "@/lib/config";
import type { GiftMatch } from "@/lib/gift-emoji";

/**
 * The one place a gift-emoji result is drawn. Change how and where the emoji,
 * the typed word and the low-confidence message appear here, not at call sites.
 *
 * - "preview": big emoji with the note under it (while the giver is typing).
 * - "chip": emoji + typed word on one line (lists, the reveal).
 */
export function GiftEmoji({
  match,
  text,
  variant = "preview",
  noteStyle = "full",
}: {
  match: GiftMatch;
  /** What the player typed, shown next to the emoji when given. */
  text?: string;
  variant?: "preview" | "chip";
  /** "full": the whole message (while typing). "tag": a short badge, full text on hover (lists). */
  noteStyle?: "full" | "tag";
}) {
  const note = GIFT_SHOW_LOW_CONFIDENCE_MESSAGE ? match.message : null;
  const label = text ? `Gift: ${text}` : "Gift";
  return (
    <div className={`gift gift-${variant}`} data-confident={match.confident}>
      <span className="gift-emoji" role="img" aria-label={label}>
        {match.emoji}
      </span>
      {text && <span className="gift-text">{text}</span>}
      {note && noteStyle === "tag" && (
        <span className="tag guess" title={note}>
          no guarantees
        </span>
      )}
      {note && noteStyle === "full" && (
        <p className="gift-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
