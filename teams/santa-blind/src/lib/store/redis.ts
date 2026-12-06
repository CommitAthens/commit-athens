import { Redis } from "@upstash/redis";
import { hydrateRoom } from "../roomDefaults";
import type { Room, Session } from "../types";
import type { Store } from "./types";

const roomKey = (code: string) => `sb:room:${code}`;
const sessionKey = (token: string) => `sb:session:${token}`;
const seenKey = (code: string) => `sb:seen:${code}`;
const counterKey = (key: string) => `sb:rl:${key}`;

/** Atomic compare-and-set on the room's version field. */
const REPLACE_IF_VERSION = `
local cur = redis.call('GET', KEYS[1])
if not cur then return 0 end
if cjson.decode(cur).version ~= tonumber(ARGV[2]) then return 0 end
redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[3]))
return 1
`;

export class RedisStore implements Store {
  readonly kind = "redis" as const;
  private redis: Redis;

  constructor(url: string, token: string) {
    // Values are JSON strings we parse ourselves, so turn off the client's own parsing.
    this.redis = new Redis({ url, token, automaticDeserialization: false });
  }

  async ping() {
    await this.redis.ping();
  }

  async getRoom(code: string) {
    const raw = await this.redis.get<string>(roomKey(code));
    return raw ? hydrateRoom(JSON.parse(raw)) : null;
  }

  async createRoom(room: Room, ttl: number) {
    const ok = await this.redis.set(roomKey(room.code), JSON.stringify(room), { nx: true, ex: ttl });
    return ok === "OK";
  }

  async replaceRoom(next: Room, expectedVersion: number, ttl: number) {
    const ok = await this.redis.eval(
      REPLACE_IF_VERSION,
      [roomKey(next.code)],
      [JSON.stringify(next), String(expectedVersion), String(ttl)],
    );
    return Number(ok) === 1;
  }

  async deleteRoom(code: string) {
    await this.redis.del(roomKey(code), seenKey(code));
  }

  async getSession(token: string) {
    const raw = await this.redis.get<string>(sessionKey(token));
    return raw ? (JSON.parse(raw) as Session) : null;
  }

  async setSession(session: Session, ttl: number) {
    await this.redis.set(sessionKey(session.token), JSON.stringify(session), { ex: ttl });
  }

  async deleteSession(token: string) {
    await this.redis.del(sessionKey(token));
  }

  async touch(code: string, playerId: string, token: string, ttl: number) {
    const p = this.redis.pipeline();
    p.hset(seenKey(code), { [playerId]: String(Date.now()) });
    p.expire(seenKey(code), ttl);
    p.expire(roomKey(code), ttl);
    p.expire(sessionKey(token), ttl);
    await p.exec();
  }

  async lastSeen(code: string) {
    // With automatic deserialization off, HGETALL comes back as a flat [field, value, ...] array.
    const raw: unknown = await this.redis.hgetall(seenKey(code));
    const seen: Record<string, number> = {};
    if (Array.isArray(raw)) {
      for (let i = 0; i + 1 < raw.length; i += 2) seen[String(raw[i])] = Number(raw[i + 1]);
    } else if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw)) seen[k] = Number(v);
    }
    return seen;
  }

  async hit(key: string, windowSeconds: number) {
    const k = counterKey(key);
    const n = await this.redis.incr(k);
    if (n === 1) await this.redis.expire(k, windowSeconds);
    return n;
  }
}
