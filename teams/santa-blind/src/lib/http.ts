import { cookies, headers } from "next/headers";
import { RATE_LIMIT_PER_MINUTE, ROOM_TTL_SECONDS, SESSION_COOKIE } from "./config";
import { GameError } from "./lobby";
import { getStore } from "./store";

export async function readToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/**
 * The session lives in a cookie for as long as the room does, so locking the
 * phone, refreshing or reopening the browser puts the player back in their seat.
 */
export async function writeToken(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ROOM_TTL_SECONDS,
  });
}

export async function clearToken() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Limits create/join attempts per IP so nobody can guess room codes by brute force. */
export async function rateLimit(action: string) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const count = await getStore().hit(`${action}:${ip}`, 60);
  if (count > RATE_LIMIT_PER_MINUTE) {
    throw new GameError("busy", 429, "Too many attempts. Wait a minute and try again.");
  }
}

/** Runs a handler and turns GameErrors into JSON error responses. */
export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const data = await fn();
    return Response.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof GameError) {
      return Response.json({ error: err.code, message: err.message }, { status: err.status });
    }
    console.error(err);
    return Response.json(
      { error: "server_error", message: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
