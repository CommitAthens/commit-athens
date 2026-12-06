// Shared between the browser app and the dev-server API (server/).

export type SessionStatus = "waiting" | "processing" | "ready";

export interface Session {
  id: string;
  status: SessionStatus;
  /** JPEG data URLs taken from the phone video. */
  frames: string[];
  /** Set once status is 'ready'. The cached demo model. */
  modelUrl: string | null;
  createdAt: number;
}

export const MAX_FRAMES = 8;
export const FRAME_COUNT = 6;
/** Fake "reconstruction" time shown on the dashboard. */
export const PROCESSING_MS = 4000;
/** What a QR "scan" turns into: our real Polycam scan, cleaned up in Blender. */
export const MODEL_URL = "/models/library/paper-cup.glb";
