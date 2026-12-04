import { useEffect, useState } from "react";

type Step = "connecting" | "done" | "error";

/**
 * Phone page opened from the QR code. Opening it is the "scan": it tells the laptop
 * to start processing, and the laptop then shows the cached 3D model.
 * (The record-video + frame upload version is in git history: commit "Set up ScanPlay".)
 * Owner: Person 1.
 */
export function CapturePage({ sessionId }: { sessionId: string | null }) {
  const [step, setStep] = useState<Step>("connecting");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    fetch(`/api/sessions/${sessionId}/frames`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frames: [] }),
    })
      .then(async (res) => {
        if (!res.ok)
          throw new Error(
            ((await res.json()) as { error?: string }).error ??
              `HTTP ${res.status}`,
          );
        if (!cancelled) setStep("done");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setStep("error");
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (!sessionId)
    return (
      <Shell title="No session">Scan the QR code on the laptop screen.</Shell>
    );

  if (step === "error")
    return (
      <Shell title="Couldn't connect">
        <p className="text-red-400">{error}</p>
        <p className="mt-2 text-slate-300">
          Refresh the laptop page and scan the new QR code.
        </p>
      </Shell>
    );

  return (
    <Shell title={step === "done" ? "Scanned ✓" : "Connecting…"}>
      <p className="text-slate-300">
        {step === "done"
          ? "Look at the laptop screen."
          : "Sending to the laptop…"}
      </p>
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
