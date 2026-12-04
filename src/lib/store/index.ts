import { MemoryStore } from "./memory";
import { RedisStore } from "./redis";
import type { Store } from "./types";

export type { Store } from "./types";

const globalForStore = globalThis as unknown as { __santaBlindStore?: Store };

/**
 * Uses Upstash Redis when its credentials are set (the Vercel Marketplace
 * integration sets KV_REST_API_*; a direct Upstash setup uses UPSTASH_REDIS_REST_*).
 * Otherwise falls back to memory, which is fine locally but loses rooms across
 * serverless instances, so production must have Redis configured.
 */
export function getStore(): Store {
  if (globalForStore.__santaBlindStore) return globalForStore.__santaBlindStore;

  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

  let store: Store;
  if (url && token) {
    store = new RedisStore(url, token);
  } else {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[santa-blind] No Redis credentials found; using in-memory store. Rooms will not survive across instances.",
      );
    }
    store = new MemoryStore();
  }
  globalForStore.__santaBlindStore = store;
  return store;
}
