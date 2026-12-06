import type { Room, Session } from "../types";

/**
 * Persistence for rooms, sessions and presence.
 * Two implementations: Redis (Upstash) in production, memory for local dev and tests.
 */
export interface Store {
  readonly kind: "redis" | "memory";
  /** Round-trips to the backing store; throws if it's unreachable. */
  ping(): Promise<void>;

  getRoom(code: string): Promise<Room | null>;
  /** Writes the room only if the code is free. Returns false if it's taken. */
  createRoom(room: Room, ttlSeconds: number): Promise<boolean>;
  /**
   * Writes `next` only if the stored room still has version `expectedVersion`.
   * Returns false on a conflict (someone else wrote first) or if the room is gone.
   */
  replaceRoom(next: Room, expectedVersion: number, ttlSeconds: number): Promise<boolean>;
  deleteRoom(code: string): Promise<void>;

  getSession(token: string): Promise<Session | null>;
  setSession(session: Session, ttlSeconds: number): Promise<void>;
  deleteSession(token: string): Promise<void>;

  /** Records that a player's page is open, and keeps the room and session alive. */
  touch(code: string, playerId: string, token: string, ttlSeconds: number): Promise<void>;
  /** playerId → last-seen epoch ms. */
  lastSeen(code: string): Promise<Record<string, number>>;

  /** Increments a counter that resets after `windowSeconds`; returns the new count. */
  hit(key: string, windowSeconds: number): Promise<number>;
}
