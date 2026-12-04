import { MemoryStore } from "./memory";
import { RedisStore } from "./redis";
import type { Store } from "./types";

export type { Store } from "./types";

const globalForStore = globalThis as unknown as { __santaBlindStore?: Store };

const URL_SUFFIXES = ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"];

/**
 * Finds Upstash credentials. The Vercel Marketplace integration sets
 * KV_REST_API_URL/TOKEN (possibly with a custom prefix, e.g. STORAGE_KV_REST_API_URL);
 * a direct Upstash setup uses UPSTASH_REDIS_REST_URL/TOKEN. Exact names win over prefixed ones.
 */
export function findRedisCredentials(
  env: Record<string, string | undefined> = process.env,
): { url: string; token: string; urlVar: string } | null {
  const keys = Object.keys(env);
  for (const suffix of URL_SUFFIXES) {
    const candidates = keys
      .filter((k) => k === suffix || k.endsWith(`_${suffix}`))
      .sort((a, b) => a.length - b.length);
    for (const urlVar of candidates) {
      const tokenVar = urlVar.replace(/URL$/, "TOKEN");
      const url = env[urlVar];
      const token = env[tokenVar];
      if (url && token) return { url, token, urlVar };
    }
  }
  return null;
}

/**
 * Uses Upstash Redis when its credentials are set. Otherwise falls back to memory,
 * which is fine locally but loses rooms across serverless instances, so production
 * must have Redis configured. Check /api/health to see which one is active.
 */
export function getStore(): Store {
  if (globalForStore.__santaBlindStore) return globalForStore.__santaBlindStore;

  const creds = findRedisCredentials();
  let store: Store;
  if (creds) {
    store = new RedisStore(creds.url, creds.token);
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
