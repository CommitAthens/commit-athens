import { beforeEach, describe, expect, it } from "vitest";
import {
  activeSession,
  createRoom,
  currentSession,
  GameError,
  joinRoom,
  leaveRoom,
  removePlayer,
  startGame,
  updateRoom,
  viewRoom,
} from "./lobby";
import type { Store } from "./store";
import { MemoryStore } from "./store/memory";
import { RedisStore } from "./store/redis";
import { graphemeLength, normalizeCode } from "./text";

// Runs against memory always, and also against Redis when SB_TEST_REDIS_URL/TOKEN are set
// (point them at Upstash, or at a local Upstash-compatible REST proxy).
const redisUrl = process.env.SB_TEST_REDIS_URL;
const redisToken = process.env.SB_TEST_REDIS_TOKEN ?? "test";
const stores: [string, () => Store][] = [
  ["memory", () => new MemoryStore()],
  ...(redisUrl ? [["redis", () => new RedisStore(redisUrl, redisToken)] as [string, () => Store]] : []),
];

let store: Store;

async function expectError(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(GameError);
  await expect(p).rejects.toMatchObject({ code });
}

async function roomWith(names: string[]) {
  const host = await createRoom(store, names[0]);
  const others = [];
  for (const n of names.slice(1)) others.push(await joinRoom(store, host.room.code, n));
  return { code: host.room.code, host: host.session, others: others.map((o) => o.session) };
}

describe("text helpers", () => {
  it("counts emoji as single characters", () => {
    expect(graphemeLength("🎅🏽")).toBe(1);
    expect(graphemeLength("👨‍👩‍👧 gift")).toBe(6);
  });
  it("normalizes codes", () => {
    expect(normalizeCode("abcde")).toBe("ABCDE");
    expect(normalizeCode("ab-cde")).toBe("ABCDE");
    expect(normalizeCode("ABCD0")).toBeNull(); // 0 is not in the alphabet
    expect(normalizeCode("ABC")).toBeNull();
  });
});

describe.each(stores)("with the %s store", (_kind, makeStore) => {
  beforeEach(() => {
    store = makeStore();
  });

  describe("create and join", () => {
    it("creates a room with the creator as host", async () => {
      const { room, session } = await createRoom(store, "  Ana  ");
      expect(room.phase).toBe("lobby");
      expect(room.players).toHaveLength(1);
      expect(room.players[0]).toMatchObject({ name: "Ana", isHost: true });
      expect(room.hostPlayerId).toBe(session.playerId);
    });

    it("enforces the 20-character name limit", async () => {
      await expectError(createRoom(store, ""), "invalid_name");
      await expectError(createRoom(store, "x".repeat(21)), "invalid_name");
      await expect(createRoom(store, "🎅".repeat(20))).resolves.toBeTruthy();
    });

    it("rejects duplicate names regardless of case", async () => {
      const { code } = await roomWith(["Ana"]);
      await expectError(joinRoom(store, code, "ana"), "name_taken");
    });

    it("rejects unknown rooms and bad codes", async () => {
      await expectError(joinRoom(store, "ZZZZZ", "Bo"), "room_not_found");
      await expectError(joinRoom(store, "nope", "Bo"), "invalid_code");
    });

    it("accepts lowercase codes", async () => {
      const { code } = await roomWith(["Ana"]);
      await expect(joinRoom(store, code.toLowerCase(), "Bo")).resolves.toBeTruthy();
    });

    it("does not let a seated player create or join another room", async () => {
      const { host } = await roomWith(["Ana"]);
      const other = await createRoom(store, "Cy");
      await expectError(createRoom(store, "Ana", host.token), "already_in_room");
      await expectError(joinRoom(store, other.room.code, "Ana", host.token), "already_in_room");
    });

    it("lets a player from a finished game host or join a new room", async () => {
      const { code, host } = await roomWith(["Ana", "Bo", "Cy"]);
      // Mid-reveal, the game still holds its players.
      await updateRoom(store, code, (r) => ({ ...r, phase: "done", revealIndex: 1 }));
      expect((await activeSession(store, host.token))?.room.code).toBe(code);
      await expectError(createRoom(store, "Ana", host.token), "already_in_room");
      // On the final scores it's finished.
      await updateRoom(store, code, (r) => ({ ...r, revealIndex: r.players.length }));
      expect(await activeSession(store, host.token)).toBeNull();
      expect((await currentSession(store, host.token))?.room.code).toBe(code); // results stay reachable

      const fresh = await createRoom(store, "Ana", host.token);
      expect(fresh.room.code).not.toBe(code);
      const other = await createRoom(store, "Di");
      await expect(joinRoom(store, other.room.code, "Ana", host.token)).resolves.toBeTruthy();
    });

    it("keeps every player when many join at once", async () => {
      const { code } = await roomWith(["Host"]);
      await Promise.all(Array.from({ length: 10 }, (_, i) => joinRoom(store, code, `P${i}`)));
      expect((await store.getRoom(code))!.players).toHaveLength(11);
    });
  });

  describe("session restore", () => {
    it("finds the player's room from their token", async () => {
      const { code, others } = await roomWith(["Ana", "Bo"]);
      const current = await currentSession(store, others[0].token);
      expect(current?.room.code).toBe(code);
      expect(current?.session.playerId).toBe(others[0].playerId);
    });

    it("returns nothing for unknown tokens", async () => {
      expect(await currentSession(store, "nope")).toBeNull();
      expect(await currentSession(store, undefined)).toBeNull();
    });

    it("shows the room to seated players only", async () => {
      const { code, host, others } = await roomWith(["Ana", "Bo", "Cy"]);
      const view = await viewRoom(store, code, others[0].token);
      expect(view.players.map((p) => p.name)).toEqual(["Ana", "Bo", "Cy"]);
      expect(view.youAreHost).toBe(false);
      expect(view.canStart).toBe(false);
      expect((await viewRoom(store, code, host.token)).canStart).toBe(true);
      await expectError(viewRoom(store, code, "stranger"), "not_in_room");
    });

    it("marks players online when they poll", async () => {
      const { code, host, others } = await roomWith(["Ana", "Bo"]);
      await viewRoom(store, code, others[0].token);
      const view = await viewRoom(store, code, host.token);
      expect(view.players.every((p) => p.online)).toBe(true);
    });
  });

  describe("starting", () => {
    it("needs at least 3 players", async () => {
      const { code, host } = await roomWith(["Ana", "Bo"]);
      await expectError(startGame(store, code, host.token), "not_enough_players");
    });

    it("only the host can start", async () => {
      const { code, others } = await roomWith(["Ana", "Bo", "Cy"]);
      await expectError(startGame(store, code, others[0].token), "not_host");
    });

    it("locks the room once started", async () => {
      const { code, host } = await roomWith(["Ana", "Bo", "Cy"]);
      const room = await startGame(store, code, host.token);
      expect(room.phase).toBe("wish");
      await expectError(joinRoom(store, code, "Late"), "game_started");
    });
  });

  describe("leaving and removing", () => {
    it("a player can leave the lobby", async () => {
      const { code, others } = await roomWith(["Ana", "Bo", "Cy"]);
      await leaveRoom(store, code, others[0].token);
      expect((await store.getRoom(code))!.players.map((p) => p.name)).toEqual(["Ana", "Cy"]);
      expect(await currentSession(store, others[0].token)).toBeNull();
    });

    it("the host leaving closes the room", async () => {
      const { code, host, others } = await roomWith(["Ana", "Bo"]);
      expect(await leaveRoom(store, code, host.token)).toEqual({ closed: true });
      expect(await store.getRoom(code)).toBeNull();
      expect(await currentSession(store, others[0].token)).toBeNull();
      await expectError(viewRoom(store, code, others[0].token), "room_not_found");
    });

    it("nobody leaves once the game has started", async () => {
      const { code, host, others } = await roomWith(["Ana", "Bo", "Cy"]);
      await startGame(store, code, host.token);
      await expectError(leaveRoom(store, code, others[0].token), "game_started");
      await expectError(leaveRoom(store, code, host.token), "game_started");
    });

    it("the host can remove a player in the lobby, and their session stops working", async () => {
      const { code, host, others } = await roomWith(["Ana", "Bo", "Cy"]);
      await removePlayer(store, code, host.token, others[0].playerId);
      expect(await currentSession(store, others[0].token)).toBeNull();
      await expectError(removePlayer(store, code, others[1].token, host.playerId), "not_host");
    });
  });
});

describe("expiry", () => {
  it("rooms and sessions expire after inactivity", async () => {
    let now = 0;
    store = new MemoryStore(() => now);
    const { room, session } = await createRoom(store, "Ana", undefined, now);
    now += 2 * 60 * 60 * 1000 + 1;
    expect(await store.getRoom(room.code)).toBeNull();
    expect(await currentSession(store, session.token)).toBeNull();
  });
});

describe("redis credential discovery", async () => {
  const { findRedisCredentials } = await import("./store");
  it("prefers exact names, then prefixed ones", () => {
    expect(findRedisCredentials({})).toBeNull();
    expect(
      findRedisCredentials({ STORAGE_KV_REST_API_URL: "u", STORAGE_KV_REST_API_TOKEN: "t" }),
    ).toEqual({ url: "u", token: "t", urlVar: "STORAGE_KV_REST_API_URL" });
    expect(
      findRedisCredentials({
        KV_REST_API_URL: "a",
        KV_REST_API_TOKEN: "b",
        STORAGE_KV_REST_API_URL: "u",
        STORAGE_KV_REST_API_TOKEN: "t",
      })?.urlVar,
    ).toBe("KV_REST_API_URL");
    expect(findRedisCredentials({ UPSTASH_REDIS_REST_URL: "u", UPSTASH_REDIS_REST_TOKEN: "t" })?.urlVar).toBe(
      "UPSTASH_REDIS_REST_URL",
    );
    expect(findRedisCredentials({ KV_REST_API_URL: "u" })).toBeNull(); // no token
  });
});
