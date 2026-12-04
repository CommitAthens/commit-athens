import { useEffect, useRef, useState } from "react";
import { FRAME_COUNT } from "../shared/types";

type Step = "record" | "uploading" | "done" | "error";

/**
 * Phone page opened from the QR code. You film the object and "upload" it; the laptop then
 * "reconstructs" it and shows our cached paper-cup scan. The video itself is never uploaded:
 * we only grab a few small still frames from it so the laptop's processing screen shows
 * your footage. Owner: Person 1.
 */
export function CapturePage({ sessionId }: { sessionId: string | null }) {
  const [step, setStep] = useState<Step>("record");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState("");
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);

  async function submit(file: File) {
    if (!sessionId) return;
    setFileName(file.name);
    setStep("uploading");
    setProgress(0);
    // Fake upload bar: ~3 s, a bit longer for big videos; stalls at 92% until the real POST ends.
    const total = 2500 + Math.min(3000, file.size / 20_000);
    const start = performance.now();
    timer.current = window.setInterval(() => {
      setProgress(Math.min(92, ((performance.now() - start) / total) * 100));
    }, 80);
    try {
      const [frames] = await Promise.all([
        grabFrames(file).catch(() => [] as string[]),
        new Promise((r) => setTimeout(r, total)),
      ]);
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
      setProgress(100);
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStep("error");
    } finally {
      clearInterval(timer.current);
    }
  }

  if (!sessionId)
    return (
      <Shell title="No session">Scan the QR code on the laptop screen.</Shell>
    );

  if (step === "error")
    return (
      <Shell title="Upload failed">
        <p className="text-red-400">{error}</p>
        <p className="mt-2 text-slate-300">
          Refresh the laptop page and scan the new QR code.
        </p>
      </Shell>
    );

  if (step === "done")
    return (
      <Shell title="Uploaded ✓">
        <p className="text-slate-300">
          Your object is being processed. Look at the laptop screen.
        </p>
      </Shell>
    );

  if (step === "uploading")
    return (
      <Shell title="Uploading video…">
        <p className="mb-4 truncate text-sm text-slate-400">{fileName}</p>
        <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-emerald-400 transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-right text-sm text-slate-300 tabular-nums">
          {Math.round(progress)}%
        </p>
      </Shell>
    );

  return (
    <Shell title="Film your object">
      <ol className="mb-6 list-decimal space-y-1 pl-5 text-slate-300">
        <li>Put the object on a table in good light.</li>
        <li>Walk slowly all the way around it (10–20 s).</li>
        <li>Keep the whole object in the frame.</li>
      </ol>
      <label className="block cursor-pointer rounded-2xl bg-emerald-500 px-6 py-4 text-center text-lg font-bold text-black active:bg-emerald-400">
        🎥 Record video
        <input
          type="file"
          accept="video/*"
          capture="environment"
          className="hidden"
          data-testid="video-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void submit(f);
          }}
        />
      </label>
      <label className="mt-3 block cursor-pointer rounded-2xl bg-white/10 px-6 py-3 text-center text-slate-200">
        Choose a video from the gallery
        <input
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void submit(f);
          }}
        />
      </label>
    </Shell>
  );
}

/** A few small JPEG stills spread over the video (only for show on the laptop). 6 s max. */
async function grabFrames(file: File): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  const once = (ev: string) =>
    new Promise<void>((resolve, reject) => {
      video.addEventListener(ev, () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error("video")), {
        once: true,
      });
    });
  const work = (async () => {
    await once("loadeddata");
    const canvas = document.createElement("canvas");
    const w = 320;
    canvas.width = w;
    canvas.height =
      Math.round((w * video.videoHeight) / video.videoWidth) || 240;
    const ctx = canvas.getContext("2d");
    if (!ctx || !Number.isFinite(video.duration)) return [];
    const frames: string[] = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      video.currentTime = (video.duration * (i + 0.5)) / FRAME_COUNT;
      await once("seeked");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.6));
    }
    return frames;
  })();
  const timeout = new Promise<string[]>((r) => setTimeout(() => r([]), 6000));
  try {
    return await Promise.race([work, timeout]);
  } finally {
    URL.revokeObjectURL(url);
  }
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
