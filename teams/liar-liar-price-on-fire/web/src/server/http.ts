import { env } from "cloudflare:workers";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function room(roundId: string) {
  return env.ROUNDS.get(env.ROUNDS.idFromName(roundId));
}

export function bad(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
}
