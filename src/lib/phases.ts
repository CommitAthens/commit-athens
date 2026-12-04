import { NO_WISH_TEXT, SUBMIT_GRACE_MS } from "./config";
import { randomGift } from "./gift-emoji";
import type { Room, Settings } from "./types";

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

/**
 * Ends Phase 1 on `room` in place. Drafts count as the player's wish; anyone with
 * nothing typed gets the "no wish" placeholder. Then Phase 2 starts.
 */
export function finishWishPhase(room: Room, now: number): void {
  for (const p of room.players) {
    const wish = room.wishes[p.id];
    if (wish?.text) {
      wish.done = true;
    } else {
      room.wishes[p.id] = { text: NO_WISH_TEXT, done: true, autoFilled: true, updatedAt: now };
    }
  }
  room.phase = "give";
  room.phaseEndsAt = phaseDeadline(room.settings, now);
  room.pausedAt = null;
}

export function everyoneDone(room: Room): boolean {
  return room.players.every((p) => room.wishes[p.id]?.done);
}

/** The players `giverId` gives to: everyone but themselves. */
export function recipientsOf(room: Room, giverId: string): string[] {
  return room.players.filter((p) => p.id !== giverId).map((p) => p.id);
}

export function everyoneGave(room: Room): boolean {
  return room.players.every((p) => room.gives[p.id]?.done);
}

/**
 * Ends Phase 2 on `room` in place. Typed gifts (drafts too) count; every missing
 * gift is auto-picked from the matcher's curated list (FR17), so every player ends
 * up with a gift from everyone else.
 */
export function finishGivePhase(room: Room, now: number, random: () => number = Math.random): void {
  for (const p of room.players) {
    const sheet = (room.gives[p.id] ??= { gifts: {}, done: false });
    for (const to of recipientsOf(room, p.id)) {
      if (!sheet.gifts[to]?.text) {
        sheet.gifts[to] = { ...randomGift(random), confident: true, autoPicked: true, updatedAt: now };
      }
    }
    sheet.done = true;
  }
  room.phase = "done";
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
    finishGivePhase(next, now);
    changed = true;
  }

  return changed ? next : null;
}
