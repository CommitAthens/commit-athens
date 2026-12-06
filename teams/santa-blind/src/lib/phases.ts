import { NO_WISH_LABEL, NO_WISH_TEXT, SUBMIT_GRACE_MS } from "./config";
import { matchGift } from "./gift-emoji";
import type { PoolGift, Room, Settings } from "./types";

/** Pure, clock-driven phase rules. Every function here mutates nothing it doesn't return. */

export function phaseDeadline(settings: Settings, now: number): number | null {
  return settings.timerEnabled ? now + settings.phaseSeconds * 1000 : null;
}

/** Time left on the timer: frozen while paused, never negative. Null when there's no timer. */
export function remainingMs(room: Room, now: number): number | null {
  if (room.phaseEndsAt === null) return null;
  return Math.max(0, room.phaseEndsAt - (room.pausedAt ?? now));
}

/** True once the timer (plus a short grace period) has run out and isn't paused. */
export function deadlinePassed(room: Room, now: number): boolean {
  return (
    room.phaseEndsAt !== null && room.pausedAt === null && now >= room.phaseEndsAt + SUBMIT_GRACE_MS
  );
}

/** Fisher–Yates shuffle into a new array. */
function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A short random ID that says nothing about whose wish a gift is. */
function giftId(random: () => number): string {
  return Math.floor(random() * 2 ** 48).toString(36).padStart(10, "0");
}

/**
 * Ends Phase 1 on `room` in place. Drafts count as the player's wish; anyone with
 * nothing typed gets the "no wish" placeholder. Every wish then becomes a gift in
 * the shuffled Phase 2 pool, with its emoji from the gift matcher. Then Phase 2 starts.
 */
export function finishWishPhase(room: Room, now: number, random: () => number = Math.random): void {
  for (const p of room.players) {
    const wish = room.wishes[p.id];
    if (wish?.text) {
      wish.done = true;
    } else {
      room.wishes[p.id] = { text: NO_WISH_TEXT, done: true, autoFilled: true, updatedAt: now };
    }
  }
  const ids = new Set<string>();
  room.pool = shuffled(
    room.players.map((p) => {
      const wish = room.wishes[p.id];
      const { emoji, confident } = matchGift(wish.text);
      let id = giftId(random);
      while (ids.has(id)) id = giftId(random);
      ids.add(id);
      return { id, ownerId: p.id, text: wish.autoFilled ? NO_WISH_LABEL : wish.text, emoji, confident };
    }),
    random,
  );
  room.guesses = {};
  room.phase = "give";
  room.phaseEndsAt = phaseDeadline(room.settings, now);
  room.pausedAt = null;
}

export function everyoneDone(room: Room): boolean {
  return room.players.every((p) => room.wishes[p.id]?.done);
}

/** The players `playerId` sends gifts to: everyone but themselves. */
export function recipientsOf(room: Room, playerId: string): string[] {
  return room.players.filter((p) => p.id !== playerId).map((p) => p.id);
}

/** The gifts in `playerId`'s copy of the pool: every wish but their own. */
export function poolFor(room: Room, playerId: string): PoolGift[] {
  return room.pool.filter((g) => g.ownerId !== playerId);
}

export function everyoneGuessed(room: Room): boolean {
  return room.players.every((p) => room.guesses[p.id]?.done);
}

/**
 * Ends Phase 2 on `room` in place. Placements made so far count (drafts too); any
 * gift still unplaced goes to a random player who has none, marked auto-picked,
 * so every player ends up with a full set of guesses. Then the reveal starts.
 */
export function finishGivePhase(room: Room, random: () => number = Math.random): void {
  for (const p of room.players) {
    const sheet = (room.guesses[p.id] ??= { picks: {}, done: false });
    const used = new Set(Object.values(sheet.picks).map((pick) => pick.giftId));
    const unplaced = shuffled(poolFor(room, p.id).filter((g) => !used.has(g.id)), random);
    for (const to of recipientsOf(room, p.id)) {
      if (!sheet.picks[to]) sheet.picks[to] = { giftId: unplaced.shift()!.id, autoPicked: true };
    }
    sheet.done = true;
  }
  room.phase = "done";
  room.revealIndex = 0;
  room.phaseEndsAt = null;
  room.pausedAt = null;
}

/**
 * Applies what the clock implies: pause the timer while the host is away, resume it
 * (pushing the deadline back by the time lost) when they return, and end the current phase when
 * time runs out. Returns a changed copy, or null if nothing needs to change.
 */
export function tick(room: Room, hostOnline: boolean, now: number): Room | null {
  if (room.phase !== "wish" && room.phase !== "give") return null;
  if (room.phaseEndsAt === null) return null;

  const next = structuredClone(room);
  let changed = false;

  if (!hostOnline && next.pausedAt === null) {
    next.pausedAt = now;
    changed = true;
  } else if (hostOnline && next.pausedAt !== null) {
    next.phaseEndsAt = next.phaseEndsAt! + (now - next.pausedAt);
    next.pausedAt = null;
    changed = true;
  }

  if (next.phase === "wish" && deadlinePassed(next, now)) {
    finishWishPhase(next, now);
    changed = true;
  } else if (next.phase === "give" && deadlinePassed(next, now)) {
    finishGivePhase(next);
    changed = true;
  }

  return changed ? next : null;
}
