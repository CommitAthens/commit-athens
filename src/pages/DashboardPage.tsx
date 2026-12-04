import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Game } from "../features/game/Game";
import {
  useHandControl,
  type HandStatus,
} from "../features/hands/useHandControl";
import { Viewer } from "../features/viewer/Viewer";
import { attachMouseControl } from "../shared/mouseControl";
import type { Session } from "../shared/types";

const POLL_MS = 1000;

/** Laptop screen: QR -> processing -> 3D viewer + hands + game. Owner: Person 1 (flow), shared. */
export function DashboardPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");

  // Create a session, then poll until the model is ready. Polling survives network
  // blips, and a 404 (dev server restarted, store emptied) starts a fresh session.
  useEffect(() => {
    let stopped = false;
    let timer = 0;
    let sessionId = "";
    const schedule = () => {
      if (!stopped) timer = window.setTimeout(() => void poll(), POLL_MS);
    };

    async function startSession() {
      const res = await fetch("/api/sessions", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const created = (await res.json()) as Session;
      const qrUrl = await QRCode.toDataURL(
        `${location.origin}/capture?s=${created.id}`,
        { margin: 1, width: 320 },
      );
      if (stopped) return;
      sessionId = created.id;
      setSession(created);
      setQr(qrUrl);
      setError("");
    }

    async function poll() {
      try {
        if (!sessionId) {
          await startSession();
        } else {
          const res = await fetch(`/api/sessions/${sessionId}`);
          if (stopped) return;
          if (res.status === 404) {
            sessionId = "";
            await startSession();
          } else if (res.ok) {
            const s = (await res.json()) as Session;
            if (stopped) return;
            setSession(s);
            if (s.status === "ready") return;
          }
        }
      } catch (err) {
        // Only show the error screen if we never got a session; otherwise keep the QR up and retry.
        if (!stopped && !sessionId)
          setError(err instanceof Error ? err.message : String(err));
      }
      schedule();
    }

    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  if (error) return <Centered>Could not reach the server: {error}</Centered>;
  if (!session) return <Centered>Starting…</Centered>;
  if (session.status === "ready" && session.modelUrl)
    return <Playground modelUrl={session.modelUrl} />;

  return (
    <main className="flex min-h-dvh items-center justify-center p-8">
      {session.status === "waiting" ? (
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="text-4xl font-bold">Scan an object</h1>
          <p className="text-lg text-slate-300">
            Scan the QR code with your phone, then film the object.
          </p>
          {qr && (
            <img
              src={qr}
              alt="QR code to open the capture page"
              className="rounded-2xl bg-white p-3"
              data-testid="qr"
              data-session-id={session.id}
            />
          )}
          {isLocalhost() && (
            <p className="max-w-md rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-300">
              You opened this on localhost, so phones can't use this QR. Run{" "}
              <code>npm run tunnel</code> and open the trycloudflare.com link
              instead.
            </p>
          )}
          <p className="animate-pulse text-slate-400">Waiting for phone…</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="text-4xl font-bold" data-testid="processing">
            Reconstructing 3D model…
          </h1>
          <div className="grid grid-cols-3 gap-3">
            {session.frames.map((f, i) => (
              <img
                key={i}
                src={f}
                alt={`Frame ${i + 1}`}
                className="h-28 w-40 animate-pulse rounded-lg object-cover"
              />
            ))}
          </div>
          <div className="h-2 w-80 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-1/2 animate-[progress_1.2s_ease-in-out_infinite] rounded-full bg-emerald-400" />
          </div>
        </div>
      )}
    </main>
  );
}

function Playground({ modelUrl }: { modelUrl: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const { videoRef, status } = useHandControl(true);

  useEffect(() => {
    if (stageRef.current) return attachMouseControl(stageRef.current);
  }, []);

  return (
    <main
      ref={stageRef}
      className="relative h-dvh w-full touch-none overflow-hidden select-none"
      data-testid="playground"
    >
      <Viewer modelUrl={modelUrl} />
      <Game />
      <div className="absolute top-4 left-4 flex flex-col gap-2">
        <video
          ref={videoRef}
          muted
          playsInline
          className="w-48 -scale-x-100 rounded-xl opacity-80"
        />
        <HandBadge status={status} />
      </div>
    </main>
  );
}

const HAND_LABEL: Record<HandStatus, string> = {
  starting: "Starting camera…",
  tracking: "✋ Hand tracked",
  "no-hand": "Show your hand",
  unavailable: "Camera off: drag + scroll",
};

function HandBadge({ status }: { status: HandStatus }) {
  return (
    <span
      className="w-fit rounded-full bg-black/60 px-3 py-1 text-sm"
      data-testid="hand-status"
    >
      {HAND_LABEL[status]}
    </span>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-8 text-xl">
      {children}
    </main>
  );
}

function isLocalhost() {
  return ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
}
