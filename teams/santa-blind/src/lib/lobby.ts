import { MAX_PLAYERS, MIN_PLAYERS, NAME_MAX, ONLINE_WINDOW_MS, ROOM_TTL_SECONDS } from "./config";
import { phaseDeadline, poolFor, remainingMs, tick } from "./phases";
import { isCorrect, scoreRoom } from "./scoring";
import { defaultSettings } from "./roomDefaults";
import type { Store } from "./store";
import { cleanName, graphemeLength, nameKey, normalizeCode, randomCode } from "./text";
import type {
  Player,
  PoolGift,
  PoolGiftView,
  PoolSlot,
  RevealEntry,
  RevealView,
  Room,
  RoomView,
  Session,
} from "./types";

export type ErrorCode =
  | "invalid_name"
  | "name_taken"
  | "invalid_code"
  | "room_not_found"
  | "game_started"
  | "room_full"
  | "already_in_room"
  | "not_in_room"
  | "not_host"
  | "not_enough_players"
  | "player_not_found"
  | "invalid_settings"
  | "wrong_phase"
  | "phase_over"
  | "empty_wish"
  | "wish_too_long"
  | "invalid_pick"
  | "picks_missing"
  | "invalid_reveal"
  | "busy";

/** An expected failure with a message that's safe to show the player. */
export class GameError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function validName(raw: unknown): string {
  const name = cleanName(raw);
  const len = graphemeLength(name);
  if (len < 1 || len > NAME_MAX) {
    throw new GameError("invalid_name", 400, `Names must be 1 to ${NAME_MAX} characters.`);
  }
  return name;
}

export function validCode(raw: unknown): string {
  const code = normalizeCode(raw);
  if (!code) throw new GameError("invalid_code", 400, "That doesn't look like a room code.");
  return code;
}

/**
 * Applies `change` to the latest copy of the room and saves it, retrying if
 * another request wrote in between. `change` may throw a GameError to abort.
 */
export async function updateRoom(
  store: Store,
  code: string,
  change: (room: Room) => Room,
): Promise<Room> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const current = await store.getRoom(code);
    if (!current) throw new GameError("room_not_found", 404, "This room doesn't exist anymore.");
    const next = { ...change(structuredClone(current)), version: current.version + 1 };
    if (await store.replaceRoom(next, current.version, ROOM_TTL_SECONDS)) return next;
    // Lost the race: back off a little (with jitter) so contenders spread out.
    await new Promise((r) => setTimeout(r, Math.random() * 10 * (attempt + 1)));
  }
  throw new GameError("busy", 503, "The room is busy. Please try again.");
}

/** Returns the caller's session if it still points at a live seat in a live room. */
export async function currentSession(
  store: Store,
  token: string | undefined,
): Promise<{ session: Session; room: Room } | null> {
  if (!token) return null;
  const session = await store.getSession(token);
  if (!session) return null;
  const room = await store.getRoom(session.code);
  if (!room || !room.players.some((p) => p.id === session.playerId)) {
    await store.deleteSession(token);
    return null;
  }
  return { session, room };
}

/**
 * The game is over: the reveal has reached the final scores. A finished game doesn't
 * hold its players: they can start or join another room from the same browser, and
 * nothing routes them back to this one. During the reveal itself players are still
 * in the game.
 */
export function isFinished(room: Room): boolean {
  return room.phase === "done" && room.revealIndex >= room.players.length;
}

/** Like currentSession, but only for a game still in play (lobby or a phase), not a finished one. */
export async function activeSession(
  store: Store,
  token: string | undefined,
): Promise<{ session: Session; room: Room } | null> {
  const current = await currentSession(store, token);
  return current && !isFinished(current.room) ? current : null;
}

/** A finished game doesn't count: the new seat simply replaces its session. */
async function assertNotSeatedElsewhere(store: Store, token: string | undefined) {
  const existing = await activeSession(store, token);
  if (existing) {
    throw new GameError(
      "already_in_room",
      409,
      `You're already in room ${existing.room.code}. Leave it first.`,
    );
  }
}

function newPlayer(name: string, isHost: boolean, now: number): Player {
  return { id: crypto.randomUUID(), name, isHost, joinedAt: now };
}

async function seat(store: Store, code: string, playerId: string): Promise<Session> {
  const session = { token: crypto.randomUUID(), code, playerId };
  await store.setSession(session, ROOM_TTL_SECONDS);
  return session;
}

export async function createRoom(
  store: Store,
  rawName: unknown,
  existingToken?: string,
  now = Date.now(),
): Promise<{ room: Room; session: Session }> {
  const name = validName(rawName);
  await assertNotSeatedElsewhere(store, existingToken);

  const host = newPlayer(name, true, now);
  for (let attempt = 0; attempt < 10; attempt++) {
    const room: Room = {
      code: randomCode(),
      hostPlayerId: host.id,
      phase: "lobby",
      players: [host],
      settings: defaultSettings(),
      phaseEndsAt: null,
      pausedAt: null,
      wishes: {},
      pool: [],
      guesses: {},
      revealIndex: 0,
      createdAt: now,
      startedAt: null,
      version: 1,
    };
    if (await store.createRoom(room, ROOM_TTL_SECONDS)) {
      return { room, session: await seat(store, room.code, host.id) };
    }
  }
  throw new GameError("busy", 503, "Couldn't create a room. Please try again.");
}

export async function joinRoom(
  store: Store,
  rawCode: unknown,
  rawName: unknown,
  existingToken?: string,
  now = Date.now(),
): Promise<{ room: Room; session: Session }> {
  const code = validCode(rawCode);
  const name = validName(rawName);
  await assertNotSeatedElsewhere(store, existingToken);

  const player = newPlayer(name, false, now);
  const room = await updateRoom(store, code, (room) => {
    if (room.phase !== "lobby") {
      throw new GameError("game_started", 409, "This game has already started.");
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new GameError("room_full", 409, "This room is full.");
    }
    if (room.players.some((p) => nameKey(p.name) === nameKey(name))) {
      throw new GameError("name_taken", 409, "Someone in this room already has that name.");
    }
    room.players.push(player);
    return room;
  });
  return { room, session: await seat(store, code, player.id) };
}

export async function requireSeat(store: Store, rawCode: unknown, token: string | undefined) {
  const code = validCode(rawCode);
  const current = await currentSession(store, token);
  if (!current || current.session.code !== code) {
    if (!(await store.getRoom(code))) {
      throw new GameError("room_not_found", 404, "This room doesn't exist anymore.");
    }
    throw new GameError("not_in_room", 401, "You're not in this room.");
  }
  return current;
}

/** The caller's view of the room. Also marks them online. */
export async function viewRoom(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  now = Date.now(),
): Promise<RoomView> {
  const seat = await requireSeat(store, rawCode, token);
  const { session } = seat;
  let room = seat.room;
  await store.touch(room.code, session.playerId, session.token, ROOM_TTL_SECONDS);
  const seen = await store.lastSeen(room.code);
  seen[session.playerId] = now;

  // Polls drive the clock: pause/resume for the host, and ending a phase when time is up.
  const hostOnline = isOnline(seen[room.hostPlayerId], now);
  if (tick(room, hostOnline, now)) {
    room = await updateRoom(store, room.code, (r) => tick(r, hostOnline, now) ?? r);
  }
  return toView(room, session.playerId, seen, now);
}

function isOnline(lastSeen: number | undefined, now: number): boolean {
  return now - (lastSeen ?? 0) < ONLINE_WINDOW_MS;
}

/** View for a page render (no presence write; the page's first poll does that). */
export async function initialView(store: Store, session: Session, room: Room): Promise<RoomView> {
  const now = Date.now();
  const seen = await store.lastSeen(room.code);
  seen[session.playerId] = now; // you're looking at the page, so you're online
  return toView(room, session.playerId, seen, now);
}

export function toView(
  room: Room,
  youId: string,
  seen: Record<string, number>,
  now: number,
): RoomView {
  const youAreHost = room.hostPlayerId === youId;
  return {
    code: room.code,
    phase: room.phase,
    youId,
    youAreHost,
    players: room.players.map((p) => ({
      ...p,
      online: isOnline(seen[p.id], now),
      done: room.phase === "wish" ? !!room.wishes[p.id]?.done : !!room.guesses[p.id]?.done,
    })),
    minPlayers: MIN_PLAYERS,
    canStart: youAreHost && room.phase === "lobby" && room.players.length >= MIN_PLAYERS,
    settings: room.settings,
    remainingMs: remainingMs(room, now),
    paused: room.pausedAt !== null,
    myWish: room.wishes[youId] ?? null,
    pool: poolSlots(poolFor(room, youId)),
    myPicks: room.guesses[youId]?.picks ?? {},
    reveal: room.phase === "done" ? revealView(room) : null,
  };
}

/** Phase 2 view of a pool: emoji and ID only, with identical emojis numbered 1, 2… */
function poolSlots(gifts: PoolGift[]): PoolSlot[] {
  const total = new Map<string, number>();
  for (const g of gifts) total.set(g.emoji, (total.get(g.emoji) ?? 0) + 1);
  const seen = new Map<string, number>();
  return gifts.map((g) => {
    const n = (seen.get(g.emoji) ?? 0) + 1;
    seen.set(g.emoji, n);
    return { id: g.id, emoji: g.emoji, n: total.get(g.emoji)! > 1 ? n : null };
  });
}

/** A pool gift as the reveal shows it: everything but whose wish it is. */
function withoutOwner({ id, text, emoji, confident }: PoolGift): PoolGiftView {
  return { id, text, emoji, confident };
}

/** The reveal as everyone sees it: players up to the current one, in join order. */
function revealView(room: Room): RevealView {
  const total = room.players.length;
  const index = Math.min(Math.max(0, room.revealIndex), total);
  const giftById = new Map(room.pool.map((g) => [g.id, g]));
  const entries = room.players.slice(0, index + 1).flatMap((p): RevealEntry[] => {
    const wish = room.pool.find((g) => g.ownerId === p.id);
    if (!wish) return [];
    return [
      {
        playerId: p.id,
        name: p.name,
        wish: withoutOwner(wish),
        wishAutoFilled: !!room.wishes[p.id]?.autoFilled,
        guesses: room.players.flatMap((from) => {
          const pick = room.guesses[from.id]?.picks[p.id];
          const gift = pick && giftById.get(pick.giftId);
          if (from.id === p.id || !pick || !gift) return [];
          return [
            {
              fromId: from.id,
              fromName: from.name,
              gift: withoutOwner(gift),
              correct: isCorrect(room, p.id, pick),
              autoPicked: !!pick.autoPicked,
            },
          ];
        }),
      },
    ];
  });
  return { index, total, entries, scores: index >= total ? scoreRoom(room) : null, maxPoints: total - 1 };
}

/** Host only. Locks the room and moves to Phase 1. */
export async function startGame(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  now = Date.now(),
): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (room) => {
    if (room.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can start the game.");
    }
    if (room.phase !== "lobby") return room; // already started; starting twice is harmless
    if (room.players.length < MIN_PLAYERS) {
      throw new GameError(
        "not_enough_players",
        409,
        `You need at least ${MIN_PLAYERS} players to start.`,
      );
    }
    room.phase = "wish";
    room.startedAt = now;
    room.wishes = {};
    room.pool = [];
    room.guesses = {};
    room.revealIndex = 0;
    room.pausedAt = null;
    room.phaseEndsAt = phaseDeadline(room.settings, now);
    return room;
  });
}

/**
 * Leaves the lobby. If the host leaves, the room closes for everyone.
 * Once the game has started nobody leaves: the session stays so they can come back.
 */
export async function leaveRoom(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
): Promise<{ closed: boolean }> {
  const { session, room } = await requireSeat(store, rawCode, token);
  if (room.phase !== "lobby") {
    throw new GameError("game_started", 409, "The game has started, so you can't leave now.");
  }
  if (room.hostPlayerId === session.playerId) {
    await store.deleteRoom(room.code);
    await store.deleteSession(session.token);
    return { closed: true };
  }
  await updateRoom(store, room.code, (r) => {
    r.players = r.players.filter((p) => p.id !== session.playerId);
    return r;
  });
  await store.deleteSession(session.token);
  return { closed: false };
}

/**
 * Host only, lobby only. Removes a player, for example someone who joined twice
 * from two devices. Their session stops working on its next request.
 */
export async function removePlayer(
  store: Store,
  rawCode: unknown,
  token: string | undefined,
  playerId: unknown,
): Promise<Room> {
  const { session } = await requireSeat(store, rawCode, token);
  return updateRoom(store, session.code, (room) => {
    if (room.hostPlayerId !== session.playerId) {
      throw new GameError("not_host", 403, "Only the host can remove players.");
    }
    if (room.phase !== "lobby") {
      throw new GameError("game_started", 409, "Players can't be removed after the game starts.");
    }
    if (playerId === session.playerId || !room.players.some((p) => p.id === playerId)) {
      throw new GameError("player_not_found", 404, "That player isn't in the room.");
    }
    room.players = room.players.filter((p) => p.id !== playerId);
    return room;
  });
}
