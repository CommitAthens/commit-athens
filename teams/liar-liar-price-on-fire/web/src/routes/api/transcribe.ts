import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";

import { AiError, transcribe } from "@/server/ai";
import { bad, room, UUID } from "@/server/http";

const MAX_BYTES = 2_000_000;

// Turns one push-to-talk recording into text. The audio is passed to the transcription model and not stored.
export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const roundId = request.headers.get("x-round-id") ?? "";
        const clipId = request.headers.get("x-clip-id") ?? "";
        const type = (request.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
        if (!UUID.test(roundId) || !UUID.test(clipId) || !/^audio\/(webm|mp4|ogg|mpeg|wav|x-wav|aac|m4a)$/.test(type)) return bad(400, "bad_request");
        if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return bad(413, "too_large");
        const audio = await request.arrayBuffer();
        if (audio.byteLength === 0 || audio.byteLength > MAX_BYTES) return bad(audio.byteLength === 0 ? 400 : 413, "bad_audio");
        if (!(await room(roundId).allowTranscription())) return bad(404, "no_round");
        try {
          const t = await transcribe(env, audio, type, `${roundId}:stt:${clipId}`);
          return Response.json(t, { headers: { "cache-control": "no-store" } });
        } catch (e) {
          return bad(e instanceof AiError && e.status === 402 ? 402 : 503, "transcription_unavailable");
        }
      },
    },
  },
});
