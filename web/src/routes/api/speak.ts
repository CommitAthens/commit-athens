import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { z } from "zod";

import { AiError, speak } from "@/server/ai";
import { bad, room, UUID } from "@/server/http";

const body = z.object({ roundId: z.string().regex(UUID), index: z.number().int().min(0).max(40) });

// Voices one vendor line. It only ever speaks a line the round already holds, so it cannot be used as an open
// text-to-speech service.
export const Route = createFileRoute("/api/speak")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return bad(400, "bad_request");
        const line = await room(parsed.data.roundId).lineFor(parsed.data.index);
        if (!line) return bad(404, "no_line");
        try {
          const audio = await speak(env, line.text, line.voice, `${parsed.data.roundId}:speak:${parsed.data.index}`);
          return new Response(new Uint8Array(audio), { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
        } catch (e) {
          return bad(e instanceof AiError && e.status === 402 ? 402 : 503, "speech_unavailable");
        }
      },
    },
  },
});
