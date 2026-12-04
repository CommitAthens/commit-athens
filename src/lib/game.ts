import { TIMER_OPTIONS_SECONDS, WISH_MAX } from "./config";
import { GameError, requireSeat, updateRoom } from "./lobby";
import { deadlinePassed, everyoneDone, finishWishPhase } from "./phases";
import type { Store } from "./store";
import { graphemeLength } from "./text";
import type { Room, Settings } from "./types";

/** Host only, lobby only: turn the timer on or off and pick its length. */
export async function updateSettings(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  input: { timerEnabled?: unknown; phaseSeconds?: unknown },
): Promise<Settings> {
  const { session } = await requireSeat(store, rawCode, token);
  const room = await updateRoom(store, session.code, (r) => {
    if (r.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can change the timer.");
    }
    if (r.phase !== "lobby") {
      throw new GameError("game_started", 409, "The timer can't change after the game starts.");
    }
    const timerEnabled =
      typeof input.timerEnabled === "boolean" ? input.timerEnabled : r.settings.timerEnabled;
    const phaseSeconds =
      input.phaseSeconds === undefined ? r.settings.phaseSeconds : Number(input.phaseSeconds);
    if (!TIMER_OPTIONS_SECONDS.includes(phaseSeconds)) {
      throw new GameError("invalid_settings", 400, "That timer length isn't available.");
    }
    r.settings = { timerEnabled, phaseSeconds };
    return r;
  });
  return room.settings;
}

function cleanWish(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (graphemeLength(text) > WISH_MAX) {
    throw new GameError("wish_too_long", 400, `Wishes can be at most ${WISH_MAX} characters.`);
  }
  return text;
}

/**
 * Saves the caller's wish. Called for every draft (done = false) and when the player
 * presses Done. A player can edit until Phase 1 ends. When everyone is done, Phase 1
 * ends right away.
 */
export async function saveWish(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  input: { text?: unknown; done?: unknown },
  now = Date.now(),
): Promise<Room> {
  const text = cleanWish(input.text);
  const done = input.done === true;
  if (done && !text) throw new GameError("empty_wish", 400, "Type a wish first.");

  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.phase !== "wish" || deadlinePassed(r, now)) {
      throw new GameError("phase_over", 409, "Time's up: wishes are closed.");
    }
    r.wishes[session.playerId] = { text, done, updatedAt: now };
    if (everyoneDone(r)) finishWishPhase(r, now);
    return r;
  });
}

/** Host only: end Phase 1 now. Drafts count; empty wishes are auto-filled. */
export async function endWishPhase(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  now = Date.now(),
): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can end the phase.");
    }
    if (r.phase !== "wish") {
      throw new GameError("wrong_phase", 409, "The wish phase is already over.");
    }
    finishWishPhase(r, now);
    return r;
  });
}
