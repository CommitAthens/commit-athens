import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Face } from "../features/face/Face";
import { Game } from "../features/game/Game";
import {
  useHandControl,
  type HandStatus,
} from "../features/hands/useHandControl";
import { useVoiceReactions } from "../features/voice/useVoiceReactions";
import { Viewer } from "../features/viewer/Viewer";
import { attachMouseControl } from "../shared/mouseControl";
import {
  itemByModelUrl,
  removeFromLibrary,
  removedIds,
  restoreAllToLibrary,
  restoreToLibrary,
  visibleLibrary,
} from "../shared/library";
import { loadProgress, removeItem } from "../features/room/progress";
import { MODEL_URL, PROCESSING_MS, type Session } from "../shared/types";

const POLL_MS = 1000;

const SCANNED_KEY = "scanplay:scanned";

/** Laptop screen: QR -> processing -> 3D viewer + hands + game. Owner: Person 1 (flow), shared. */
export function DashboardPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  /**
   * Library pick: skip scanning and go straight to the 3D view. Nothing is remembered:
   * every page load (reload, reopen) starts at the QR again and needs a new scan.
   */
  const [picked, setPicked] = useState<string | null>(null);
  const choose = (modelUrl: string) => setPicked(modelUrl);
  /** The scanned object only joins the library after a scan, until this tab is closed. */
  const [scanned] = useState(() => sessionStorage.getItem(SCANNED_KEY) === "1");
  const [, setLibraryVersion] = useState(0); // re-render after remove/restore
  const library = visibleLibrary().filter(
    (i) => scanned || i.modelUrl !== MODEL_URL,
  );
  const removedCount = removedIds().length;
  const unlocked = loadProgress().unlocked;
  const [confirming, setConfirming] = useState<string | null>(null);

  // Create a session, then poll until the model is ready. Polling survives network
  // blips, and a 404 (dev server restarted, store emptied) starts a fresh session.
  useEffect(() => {
    if (picked) return;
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
      const tunnel = await fetch("/api/public-url")
        .then((r) => r.json() as Promise<{ url: string | null }>)
        .then((j) => j.url)
        .catch(() => null);
      const base = isLocalhost() && tunnel ? tunnel : location.origin;
      const qrUrl = await QRCode.toDataURL(`${base}/capture?s=${created.id}`, {
        margin: 1,
        width: 320,
      });
      if (stopped) return;
      sessionId = created.id;
      setPublicUrl(tunnel);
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
            if (s.status === "ready") {
              sessionStorage.setItem(SCANNED_KEY, "1");
              // Scanning the cup brings it back even if it was removed from the library.
              const scannedItem = itemByModelUrl(MODEL_URL);
              if (scannedItem) restoreToLibrary(scannedItem.id);
              return;
            }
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
  }, [picked]);

  // /?demo skips the phone step: straight to the 3D view + hands + game.
  if (new URLSearchParams(location.search).has("demo"))
    return <Playground modelUrl={MODEL_URL} />;
  if (picked) return <Playground modelUrl={picked} />;
  if (error) return <Centered>Could not reach the server: {error}</Centered>;
  if (!session) return <Centered>Starting…</Centered>;
  if (session.status === "ready" && session.modelUrl)
    return <Playground modelUrl={session.modelUrl} />;

  return (
    <main className="flex min-h-dvh items-center justify-center p-8">
      <a
        href="/room"
        className="absolute top-4 right-4 rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
      >
        🏠 My Room
      </a>
      {session.status === "waiting" ? (
        <div className="flex flex-wrap items-start justify-center gap-12">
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
            {isLocalhost() && !publicUrl && (
              <p className="max-w-md rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-300">
                You opened this on localhost, so phones can't use this QR. Run{" "}
                <code>npm run tunnel</code> in a terminal, then refresh this
                page.
              </p>
            )}
            <p className="animate-pulse text-slate-400">Waiting for phone…</p>
          </div>
          <section
            className="flex max-w-md flex-col gap-4"
            aria-labelledby="library-title"
          >
            <h2 id="library-title" className="text-2xl font-bold">
              …or pick an object
            </h2>
            <div className="grid grid-cols-3 gap-3" data-testid="library">
              {library.map((item) => {
                const isUnlocked = unlocked.includes(item.id);
                return (
                  <div key={item.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => choose(item.modelUrl)}
                      className="flex w-full flex-col overflow-hidden rounded-xl bg-white/5 text-left ring-1 ring-white/10 transition hover:bg-white/10 hover:ring-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
                    >
                      <img
                        src={item.thumbUrl}
                        alt=""
                        className="aspect-square w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="px-2 pt-1.5 text-sm font-medium">
                        {item.name}
                      </span>
                      <span
                        className={`px-2 pb-1.5 text-[11px] ${isUnlocked ? "text-emerald-400/80" : "text-slate-500"}`}
                        data-testid="unlock-status"
                      >
                        {isUnlocked
                          ? "🔓 Unlocked"
                          : `🔒 Score ${item.unlockScore}`}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name} from the library`}
                      title="Remove from library"
                      onClick={() => setConfirming(item.id)}
                      className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-sm text-slate-200 opacity-0 transition group-hover:opacity-100 hover:bg-red-500 focus-visible:opacity-100"
                    >
                      ×
                    </button>
                    {confirming === item.id && (
                      <div
                        role="alertdialog"
                        aria-label={`Remove ${item.name}?`}
                        className="absolute inset-0 flex flex-col justify-center gap-2 rounded-xl bg-slate-950/95 p-2 text-center ring-1 ring-red-400/60"
                      >
                        <p className="text-xs font-semibold">
                          ⚠️ Remove {item.name}?
                        </p>
                        <p className="text-[11px] leading-tight text-slate-400">
                          It leaves the library and your room.
                        </p>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirming(null)}
                            className="flex-1 rounded-md bg-white/10 py-1 text-xs hover:bg-white/20"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              removeFromLibrary(item.id);
                              removeItem(item.id);
                              setConfirming(null);
                              setLibraryVersion((v) => v + 1);
                            }}
                            className="flex-1 rounded-md bg-red-500/90 py-1 text-xs font-semibold hover:bg-red-500"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {removedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  restoreAllToLibrary();
                  setLibraryVersion((v) => v + 1);
                }}
                className="self-start text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline"
              >
                Restore removed objects ({removedCount})
              </button>
            )}
          </section>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="text-4xl font-bold" data-testid="processing">
            Processing your object…
          </h1>
          <ProcessingStage />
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
  useVoiceReactions();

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
      <Face />
      <Game item={itemByModelUrl(modelUrl)} />
      <div className="absolute top-4 left-4 flex flex-col gap-2">
        <video
          ref={videoRef}
          muted
          playsInline
          className="w-48 -scale-x-100 rounded-xl opacity-80"
        />
        <HandBadge status={status} />
      </div>
      <button
        type="button"
        onClick={() => location.assign("/")}
        className="absolute top-4 right-4 rounded-full bg-black/60 px-4 py-2 text-sm hover:bg-black/80"
      >
        New scan
      </button>
      <a
        href="/room"
        className="absolute top-4 right-32 rounded-full bg-black/60 px-4 py-2 text-sm hover:bg-black/80"
      >
        🏠 My Room
      </a>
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

const STAGES = [
  "Receiving video from phone",
  "Extracting key frames",
  "Matching features across frames",
  "Building 3D mesh",
  "Baking textures",
];

/** Fake reconstruction steps, spread over PROCESSING_MS (the cup is cached). */
function ProcessingStage() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(
      () => setI((n) => Math.min(n + 1, STAGES.length - 1)),
      PROCESSING_MS / STAGES.length,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <ul className="flex flex-col gap-1 text-left text-lg">
      {STAGES.map((s, n) => (
        <li
          key={s}
          className={
            n < i
              ? "text-emerald-400"
              : n === i
                ? "animate-pulse text-white"
                : "text-slate-600"
          }
        >
          {n < i ? "✓" : n === i ? "•" : "○"} {s}
          {n === i ? "…" : ""}
        </li>
      ))}
    </ul>
  );
}
