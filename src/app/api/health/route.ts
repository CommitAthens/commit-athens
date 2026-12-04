import { findRedisCredentials, getStore } from "@/lib/store";

/**
 * Reports which store the app is using and whether it's reachable.
 * Never returns secrets: only the store kind, the variable name it found and timing.
 */
export async function GET() {
  const store = getStore();
  const started = Date.now();
  let reachable = true;
  let error: string | undefined;
  try {
    await store.ping();
  } catch (err) {
    reachable = false;
    error = err instanceof Error ? err.message.slice(0, 200) : "unknown error";
  }
  const production = process.env.NODE_ENV === "production";
  const ok = reachable && (store.kind === "redis" || !production);
  return Response.json(
    {
      ok,
      store: store.kind,
      reachable,
      latencyMs: Date.now() - started,
      credentialsVar: findRedisCredentials()?.urlVar ?? null,
      ...(store.kind === "memory" && production
        ? { warning: "No Redis credentials found. Rooms will be lost between requests." }
        : {}),
      ...(error ? { error } : {}),
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
