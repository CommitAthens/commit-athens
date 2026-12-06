import { TIMER_OPTIONS_SECONDS, WISH_MAX } from "./config";
import { GameError, requireSeat, updateRoom } from "./lobby";
import {
  deadlinePassed,
  everyoneDone,
  everyoneGuessed,
  finishGivePhase,
  finishWishPhase,
  poolFor,
  recipientsOf,
} from "./phases";
import type { Store } from "./store";
import { graphemeLength } from "./text";
import type { Pick, Room, Settings } from "./types";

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

/**
 * Saves the caller's Phase 2 answers: `picks` maps each other player to the gift
 * (pool ID) the caller thinks they wished for. It's the caller's whole set each
 * time (drafts while placing, or final); a missing or empty entry means "not
 * placed yet". Each gift goes to one player only, and never your own wish. Any
 * save un-marks Done unless `done` is true; Done needs every player to have a
 * gift. When everyone is done, Phase 2 ends right away.
 */
export async function savePicks(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  input: { picks?: unknown; done?: unknown },
  now = Date.now(),
): Promise<Room> {
  const raw = input.picks ?? {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new GameError("invalid_pick", 400, "Those picks don't look right.");
  }
  const entries = Object.entries(raw).filter(([, giftId]) => giftId !== null && giftId !== "");
  const done = input.done === true;

  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.phase !== "give" || deadlinePassed(r, now)) {
      throw new GameError("phase_over", 409, "Time's up: guesses are closed.");
    }
    const recipients = recipientsOf(r, session.playerId);
    const myPool = new Set(poolFor(r, session.playerId).map((g) => g.id));
    const used = new Set<unknown>();
    const picks: Record<string, Pick> = {};
    for (const [to, giftId] of entries) {
      if (!recipients.includes(to) || typeof giftId !== "string" || !myPool.has(giftId)) {
        throw new GameError("invalid_pick", 400, "You can only send gifts from your pool to the other players.");
      }
      if (used.has(giftId)) {
        throw new GameError("invalid_pick", 400, "Each gift can only go to one player.");
      }
      used.add(giftId);
      picks[to] = { giftId };
    }
    if (done && recipients.some((to) => !picks[to])) {
      throw new GameError("picks_missing", 400, "Send a gift to every player first.");
    }
    r.guesses[session.playerId] = { picks, done };
    if (everyoneGuessed(r)) finishGivePhase(r);
    return r;
  });
}

/** Host only: end Phase 2 now. Placements so far count; the rest are placed at random. */
export async function endGivePhase(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can end the phase.");
    }
    if (r.phase !== "give") {
      throw new GameError("wrong_phase", 409, "The give phase isn't running.");
    }
    finishGivePhase(r);
    return r;
  });
}

/**
 * Host only, after Phase 2: show player `index` (or the summary when index equals
 * the number of players). Takes the target step rather than "next", so a double
 * tap can't skip a player.
 */
export async function setReveal(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  input: { index?: unknown },
): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can move the reveal along.");
    }
    if (r.phase !== "done") {
      throw new GameError("wrong_phase", 409, "The reveal starts after Phase 2.");
    }
    const index = input.index;
    if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > r.players.length) {
      throw new GameError("invalid_reveal", 400, "There's no such step in the reveal.");
    }
    r.revealIndex = index;
    return r;
  });
}

/**
 * Host only, once the game is over: back to the lobby with the same room, code
 * and players. Wishes, guesses and scores are cleared; the timer setting stays.
 * New players can join and anyone can leave before the host starts again.
 */
export async function restartGame(store: Store, rawCode: unknown, token: string | undefined): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can restart the game.");
    }
    if (r.phase === "lobby") return r; // already restarted; pressing twice is harmless
    if (r.phase !== "done") {
      throw new GameError("wrong_phase", 409, "You can restart once the game is over.");
    }
    r.phase = "lobby";
    r.wishes = {};
    r.pool = [];
    r.guesses = {};
    r.revealIndex = 0;
    r.phaseEndsAt = null;
    r.pausedAt = null;
    r.startedAt = null;
    return r;
  });
}
