import { hydrateRoom } from "../roomDefaults";
import type { Room, Session } from "../types";
import type { Store } from "./types";

type Entry<T> = { value: T; expiresAt: number };

/**
 * In-process store for local development and tests.
 * Not for production: serverless instances don't share memory.
 */
export class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private rooms = new Map<string, Entry<string>>();
  private sessions = new Map<string, Entry<string>>();
  private seen = new Map<string, Entry<Record<string, number>>>();
  private counters = new Map<string, Entry<number>>();

  constructor(private now: () => number = Date.now) {}

  private read<T>(map: Map<string, Entry<T>>, key: string): T | null {
    const e = map.get(key);
    if (!e) return null;
    if (e.expiresAt <= this.now()) {
      map.delete(key);
      return null;
    }
    return e.value;
  }

  private write<T>(map: Map<string, Entry<T>>, key: string, value: T, ttl: number) {
    map.set(key, { value, expiresAt: this.now() + ttl * 1000 });
  }

  private refresh<T>(map: Map<string, Entry<T>>, key: string, ttl: number) {
    const e = map.get(key);
    if (e && e.expiresAt > this.now()) e.expiresAt = this.now() + ttl * 1000;
  }

  async ping() {}

  async getRoom(code: string) {
    const raw = this.read(this.rooms, code);
    return raw ? hydrateRoom(JSON.parse(raw)) : null;
  }

  async createRoom(room: Room, ttl: number) {
    if (this.read(this.rooms, room.code)) return false;
    this.write(this.rooms, room.code, JSON.stringify(room), ttl);
    return true;
  }

  async replaceRoom(next: Room, expectedVersion: number, ttl: number) {
    // Read and write with no await in between, so the compare-and-set is atomic.
    const raw = this.read(this.rooms, next.code);
    if (!raw || (JSON.parse(raw) as Room).version !== expectedVersion) return false;
    this.write(this.rooms, next.code, JSON.stringify(next), ttl);
    return true;
  }

  async deleteRoom(code: string) {
    this.rooms.delete(code);
    this.seen.delete(code);
  }

  async getSession(token: string) {
    const raw = this.read(this.sessions, token);
    return raw ? (JSON.parse(raw) as Session) : null;
  }

  async setSession(session: Session, ttl: number) {
    this.write(this.sessions, session.token, JSON.stringify(session), ttl);
  }

  async deleteSession(token: string) {
    this.sessions.delete(token);
  }

  async touch(code: string, playerId: string, token: string, ttl: number) {
    const seen = this.read(this.seen, code) ?? {};
    seen[playerId] = this.now();
    this.write(this.seen, code, seen, ttl);
    this.refresh(this.rooms, code, ttl);
    this.refresh(this.sessions, token, ttl);
  }

  async lastSeen(code: string) {
    return { ...(this.read(this.seen, code) ?? {}) };
  }

  async hit(key: string, windowSeconds: number) {
    const n = (this.read(this.counters, key) ?? 0) + 1;
    const existing = this.counters.get(key);
    const expiresAt =
      existing && existing.expiresAt > this.now()
        ? existing.expiresAt
        : this.now() + windowSeconds * 1000;
    this.counters.set(key, { value: n, expiresAt });
    return n;
  }
}
