import { matchGift, normalizeGift } from "./gift-emoji";
import type { Gift, Results, Room, Wish } from "./types";

/**
 * The end-of-game results: every gift given, which ones guessed right, and the points.
 * All pure. Scoring rule: a giver earns one point for each gift that matches what the
 * recipient wished for.
 */

/**
 * The emoji a text surely matches, or null when the matcher is only guessing (its
 * "no guarantees" result) or found nothing. Guesses never score: two unrelated words
 * can land on the same guessed emoji.
 */
function realEmoji(text: string): string | null {
  const { emoji, confident } = matchGift(text, "");
  return confident && emoji ? emoji : null;
}

/**
 * True if `gift` guesses `wish`. Loose on purpose (no exact matching, PRD D2): the same
 * emoji counts when the matcher is sure of both ("bike" and "a red bicycle" are both
 * 🚲), and so does the same wording.
 * Gifts the game picked (🎲) and the "no wish" placeholder never count.
 */
export function isCorrectGift(gift: Gift | undefined, wish: Wish | undefined): boolean {
  if (!gift?.text || gift.autoPicked || !wish?.text || wish.autoFilled) return false;
  if (normalizeGift(gift.text) !== "" && normalizeGift(gift.text) === normalizeGift(wish.text)) return true;
  const emoji = realEmoji(wish.text);
  return emoji !== null && emoji === realEmoji(gift.text);
}

/** Everyone's wishes, every gift with whether it was right, and points per giver (join order). */
export function buildResults(room: Room): Results {
  const players = room.players.map((p) => {
    const wish = room.wishes[p.id];
    return {
      id: p.id,
      name: p.name,
      wish: wish?.text && !wish.autoFilled ? { text: wish.text, emoji: realEmoji(wish.text) } : null,
      points: 0,
      winner: false,
    };
  });
  const gifts: Results["gifts"] = [];
  for (const giver of players) {
    for (const recipient of players) {
      if (giver.id === recipient.id) continue;
      const gift = room.gives[giver.id]?.gifts[recipient.id];
      if (!gift) continue;
      const correct = isCorrectGift(gift, room.wishes[recipient.id]);
      if (correct) giver.points++;
      gifts.push({
        from: giver.id,
        to: recipient.id,
        text: gift.text,
        emoji: gift.emoji,
        confident: gift.confident,
        autoPicked: !!gift.autoPicked,
        correct,
      });
    }
  }
  const best = Math.max(...players.map((p) => p.points));
  if (best > 0) for (const p of players) p.winner = p.points === best;
  return { players, gifts };
}
