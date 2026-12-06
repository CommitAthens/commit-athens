import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { bad, room, UUID } from "@/server/http";

const id = z.string().regex(UUID);
const cues = z.object({
  source: z.enum(["voice", "text"]),
  pace: z.enum(["slow", "steady", "fast"]).optional(),
  volume: z.enum(["quiet", "normal", "loud"]).optional(),
  tone: z.enum(["firm", "hesitant", "playful", "flat"]).optional(),
  laugh: z.boolean().optional(),
  longPause: z.boolean().optional(),
  mood: z.enum(["tense", "relaxed"]).nullable().optional(),
  expression: z.enum(["smiling", "raised", "frowning", "neutral"]).nullable().optional(),
});
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), roundId: id, itemId: z.string().min(1).max(40) }),
  z.object({ action: z.literal("state"), roundId: id }),
  z.object({ action: z.literal("turn"), roundId: id, turnId: id, text: z.string().trim().min(1).max(300), cues }),
  z.object({ action: z.literal("accept"), roundId: id, actionId: id }),
  z.object({ action: z.literal("walk"), roundId: id, actionId: id }),
]);

// The whole round API: start, turn, accept, walk away, and re-reading the state. Every price comes from the
// Durable Object; the browser only sends words and how they were said.
export const Route = createFileRoute("/api/round")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return bad(400, "bad_request");
        const b = parsed.data;
        const r = room(b.roundId);
        const result =
          b.action === "start" ? await r.start(b.roundId, b.itemId)
          : b.action === "state" ? await r.state()
          : b.action === "turn" ? await r.turn(b.turnId, b.text, b.cues)
          : b.action === "accept" ? await r.accept(b.actionId)
          : await r.walk(b.actionId);
        if (!result.ok) return bad(result.error === "not_found" ? 404 : 400, result.error);
        return Response.json(result.round, { headers: { "cache-control": "no-store" } });
      },
    },
  },
});
