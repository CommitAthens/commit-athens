import { randomBytes } from "node:crypto";
import {
  MAX_FRAMES,
  MODEL_URL,
  PROCESSING_MS,
  type Session,
} from "../src/shared/types.ts";

interface StoredSession {
  id: string;
  frames: string[];
  uploadedAt: number | null;
  createdAt: number;
}

/** In-memory session store. Restarting the dev server clears it (fine for a demo). */
export function createSessionStore() {
  const sessions = new Map<string, StoredSession>();

  function view(s: StoredSession, now: number): Session {
    const status =
      s.uploadedAt === null
        ? "waiting"
        : now - s.uploadedAt >= PROCESSING_MS
          ? "ready"
          : "processing";
    return {
      id: s.id,
      status,
      frames: s.frames,
      modelUrl: status === "ready" ? MODEL_URL : null,
      createdAt: s.createdAt,
    };
  }

  return {
    create(now = Date.now()): Session {
      const s: StoredSession = {
        id: randomBytes(4).toString("hex"),
        frames: [],
        uploadedAt: null,
        createdAt: now,
      };
      sessions.set(s.id, s);
      return view(s, now);
    },
    get(id: string, now = Date.now()): Session | null {
      const s = sessions.get(id);
      return s ? view(s, now) : null;
    },
    /** Returns null if the session does not exist, or an error string for bad input. */
    upload(
      id: string,
      frames: unknown,
      now = Date.now(),
    ): Session | null | string {
      const s = sessions.get(id);
      if (!s) return null;
      if (!Array.isArray(frames) || frames.length > MAX_FRAMES)
        return `frames must be an array of at most ${MAX_FRAMES}`;
      if (
        !frames.every(
          (f) => typeof f === "string" && f.startsWith("data:image/"),
        )
      )
        return "frames must be image data URLs";
      s.frames = frames;
      s.uploadedAt = now;
      return view(s, now);
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
