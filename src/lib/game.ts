import { GIFT_MAX, TIMER_OPTIONS_SECONDS, WISH_MAX } from "./config";
import { matchGift } from "./gift-emoji";
import { GameError, requireSeat, updateRoom } from "./lobby";
import {
  deadlinePassed,
  everyoneDone,
  everyoneGave,
  finishGivePhase,
  finishWishPhase,
  recipientsOf,
} from "./phases";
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

function cleanGift(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (graphemeLength(text) > GIFT_MAX) {
    throw new GameError("gift_too_long", 400, `Gifts can be at most ${GIFT_MAX} characters.`);
  }
  return text;
}

/**
 * Saves gifts the caller gives in Phase 2. `gifts` maps recipient → typed text and
 * may hold one recipient (a draft while typing) or all of them; empty text clears
 * that gift. The emoji is always worked out here with matchGift, never taken from
 * the browser. Any save un-marks Done unless `done` is true; Done needs a gift for
 * every other player. When everyone is done, Phase 2 ends right away.
 */
export async function saveGifts(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  input: { gifts?: unknown; done?: unknown },
  now = Date.now(),
): Promise<Room> {
  const raw = input.gifts ?? {};
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new GameError("invalid_recipient", 400, "Those gifts don't look right.");
  }
  const texts = Object.entries(raw).map(([to, text]) => [to, cleanGift(text)] as const);
  const done = input.done === true;

  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (r) => {
    if (r.phase !== "give" || deadlinePassed(r, now)) {
      throw new GameError("phase_over", 409, "Time's up: gifts are closed.");
    }
    const recipients = recipientsOf(r, session.playerId);
    const sheet = (r.gives[session.playerId] ??= { gifts: {}, done: false });
    for (const [to, text] of texts) {
      if (!recipients.includes(to)) {
        throw new GameError("invalid_recipient", 400, "You can only give gifts to the other players.");
      }
      const previous = sheet.gifts[to];
      if (!text) {
        delete sheet.gifts[to];
      } else if (previous?.text !== text) {
        const { emoji, confident } = matchGift(text);
        sheet.gifts[to] = { text, emoji, confident, updatedAt: now };
      }
    }
    if (done && recipients.some((to) => !sheet.gifts[to]?.text)) {
      throw new GameError("gifts_missing", 400, "Give every player a gift first.");
    }
    sheet.done = done;
    if (everyoneGave(r)) finishGivePhase(r, now);
    return r;
  });
}

/** Host only: end Phase 2 now. Drafts count; missing gifts are auto-picked. */
export async function endGivePhase(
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
    if (r.phase !== "give") {
      throw new GameError("wrong_phase", 409, "The give phase isn't running.");
    }
    finishGivePhase(r, now);
    return r;
  });
}
