import { recipientsOf } from "./phases";
import type { Pick, PoolGift, Room, Score } from "./types";

/**
 * Scoring rules, all pure. A player gets one point for every gift they sent to
 * the player who wished for it. Gifts the game placed (auto-picked) never score.
 */

/**
 * True if `pick` sends `recipientId` their own wish. Players only see emojis in
 * Phase 2, so two wishes with the same emoji ("socks" and "wool socks", both 🧦)
 * look identical and are interchangeable: either way round counts.
 */
export function isCorrect(room: Room, recipientId: string, pick: Pick | undefined): boolean {
  if (!pick || pick.autoPicked) return false;
  const gift = room.pool.find((g) => g.id === pick.giftId);
  const wish = room.pool.find((g) => g.ownerId === recipientId);
  if (!gift || !wish) return false;
  return gift.ownerId === recipientId || looksTheSame(gift, wish);
}

function looksTheSame(a: PoolGift, b: PoolGift): boolean {
  return a.emoji === b.emoji;
}

/** Everyone's points, best first (ties keep join order). Top scorers are winners if anyone scored. */
export function scoreRoom(room: Room): Score[] {
  const scores = room.players.map((p) => {
    const picks = room.guesses[p.id]?.picks ?? {};
    const points = recipientsOf(room, p.id).filter((to) => isCorrect(room, to, picks[to])).length;
    return { playerId: p.id, name: p.name, points, winner: false };
  });
  const best = Math.max(...scores.map((s) => s.points));
  for (const s of scores) s.winner = best > 0 && s.points === best;
  return scores.sort((a, b) => b.points - a.points);
}
