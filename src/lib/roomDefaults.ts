import { DEFAULT_PHASE_SECONDS, TIMER_DEFAULT_ON } from "./config";
import type { Room, Settings } from "./types";

export function defaultSettings(): Settings {
  return { timerEnabled: TIMER_DEFAULT_ON, phaseSeconds: DEFAULT_PHASE_SECONDS };
}

/** Fills fields added after a room was stored, so older rooms keep working after a deploy. */
export function hydrateRoom(raw: Partial<Room> & Pick<Room, "code" | "version">): Room {
  return {
    hostPlayerId: "",
    phase: "lobby",
    players: [],
    createdAt: 0,
    startedAt: null,
    ...raw,
    settings: raw.settings ?? defaultSettings(),
    phaseEndsAt: raw.phaseEndsAt ?? null,
    pausedAt: raw.pausedAt ?? null,
    wishes: raw.wishes ?? {},
    pool: raw.pool ?? [],
    guesses: raw.guesses ?? {},
    revealIndex: raw.revealIndex ?? 0,
  };
}
