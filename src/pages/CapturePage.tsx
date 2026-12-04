import { useState } from "react";
import { FRAME_COUNT } from "../shared/types";

type Step = "ready" | "extracting" | "uploading" | "done" | "error";

/** Phone page opened from the QR code: record a video, upload FRAME_COUNT stills. Owner: Person 1. */
export function CapturePage({ sessionId }: { sessionId: string | null }) {
  const [step, setStep] = useState<Step>("ready");
  const [error, setError] = useState("");

  async function onVideo(file: File) {
    try {
      setStep("extracting");
      const frames = await extractFrames(file, FRAME_COUNT);
      setStep("uploading");
      const res = await fetch(`/api/sessions/${sessionId}/frames`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames }),
      });
      if (!res.ok)
        throw new Error(
          ((await res.json()) as { error?: string }).error ??
            `HTTP ${res.status}`,
        );
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStep("error");
    }
  }

  if (!sessionId) {
    return (
      <Shell title="No session">Scan the QR code on the laptop screen.</Shell>
    );
  }

  return (
    <Shell title={step === "done" ? "Uploaded ✓" : "Scan an object"}>
      {step === "ready" && (
        <>
          <p className="mb-6 text-slate-300">
            Walk slowly all the way around the object (10–20 s).
          </p>
          <label className="block w-full cursor-pointer rounded-2xl bg-emerald-500 py-5 text-center text-xl font-bold text-black active:bg-emerald-400">
            Record video
            <input
              type="file"
              accept="video/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onVideo(f);
              }}
            />
          </label>
        </>
      )}
      {step === "extracting" && (
        <p className="text-slate-300">Preparing frames…</p>
      )}
      {step === "uploading" && <p className="text-slate-300">Uploading…</p>}
      {step === "done" && (
        <p className="text-slate-300">Look at the laptop screen.</p>
      )}
      {step === "error" && (
        <>
          <p className="mb-4 text-red-400">Something went wrong: {error}</p>
          <button
            type="button"
            className="rounded-xl bg-white/10 px-4 py-2"
            onClick={() => setStep("ready")}
          >
            Try again
          </button>
        </>
      )}
    </Shell>
  );
}

function Shell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6">
      <h1 className="mb-3 text-3xl font-bold">{title}</h1>
      {children}
    </main>
  );
}

/**
 * Grabs `count` evenly spaced JPEG frames from a local video file.
 * Never throws for decoding problems: returns whatever frames it managed (maybe none),
 * so the demo keeps going even if the phone's browser cannot seek the video.
 */
async function extractFrames(file: File, count: number): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  // iOS Safari only decodes a detached video after play(). We are still inside the
  // file-pick gesture here (no await yet), so play() is allowed.
  const primed = video
    .play()
    .then(() => video.pause())
    .catch(() => undefined);
  const frames: string[] = [];
  try {
    await withTimeout(
      new Promise((r) =>
        video.addEventListener("loadedmetadata", r, { once: true }),
      ),
      5000,
    );
    await withTimeout(primed, 3000);
    const duration = Number.isFinite(video.duration) ? video.duration : 1;
    const canvas = document.createElement("canvas");
    const width = 480;
    canvas.width = width;
    canvas.height =
      Math.round((width * video.videoHeight) / (video.videoWidth || 1)) || 360;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < count && ctx; i++) {
      video.currentTime = (duration * (i + 0.5)) / count;
      const ok = await withTimeout(
        new Promise((r) => video.addEventListener("seeked", r, { once: true })),
        3000,
      );
      if (!ok) break;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.7));
    }
  } finally {
    URL.revokeObjectURL(url);
  }
  // Zero frames still uploads on purpose: the demo continues, the dashboard just shows no thumbnails.
  if (frames.length === 0) console.warn("[capture] could not extract frames");
  return frames;
}

/** Resolves true if `p` settles within `ms`, false otherwise. */
function withTimeout(p: Promise<unknown>, ms: number): Promise<boolean> {
  return Promise.race([
    p.then(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), ms)),
  ]);
}
