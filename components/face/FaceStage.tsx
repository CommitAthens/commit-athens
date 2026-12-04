"use client";

import { useEffect, useRef, useState } from "react";
import { auntLines } from "@/data/match";
import { api } from "@/lib/client/api";
import { dispatchAction, getBus, useBusState, useToolEvents } from "@/lib/client/store";
import { auntMinutes, auntScore } from "@/lib/vision/aunt";
import { startCamera, type FaceResult } from "@/lib/vision/browser";
import { useGame } from "@/components/game";
import { untag } from "@/components/voice";
import { loadPhoto, playVoice, usePlayback } from "./media";
import { useScanner } from "./useScanner";

// The scanner supplies expressions and geometry, so ageBand is unknown.
const AUNT_THRESHOLD = 0.3;
const FACE_LINE = "This is what your face sounds like.";
type Finding = Pick<FaceResult, "box" | "persona">;
type Voice = Awaited<ReturnType<typeof api.voiceDesign>>;

export function FaceStage({ aunt = false }: { aunt?: boolean }) {
  const { respectMode: respect, cameraOpen } = useBusState();
  const { unlock } = useGame();
  const { begin, stop } = usePlayback();
  const getScanner = useScanner(aunt ? 8 : 1);
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stopCamera = useRef<(() => void) | null>(null);
  const scanRun = useRef<AbortController | null>(null);
  const [camera, setCamera] = useState(false);
  const [starting, setStarting] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [ratio, setRatio] = useState(1);
  const [faces, setFaces] = useState<Finding[]>([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ voice: Voice; line: string; pitch: number } | null>(null);

  useEffect(() => () => {
    scanRun.current?.abort();
    stopCamera.current?.();
  }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const openRequested = useRef<(() => void) | null>(null);
  useToolEvents((event) => {
    if (!aunt && event.kind === "openCamera") openRequested.current?.();
  });

  function reset() {
    scanRun.current?.abort();
    stop();
    setScanning(false);
    setFaces([]);
    setResult(null);
    setError("");
  }

  async function openCamera() {
    if (camera || starting || !video.current) return;
    reset();
    const run = new AbortController();
    scanRun.current = run;
    setStarting(true);
    try {
      const close = await startCamera(video.current);
      if (run.signal.aborted) return close();
      stopCamera.current = close;
      setRatio(video.current.videoWidth / video.current.videoHeight);
      setPhoto(null);
      setCamera(true);
    } catch {
      if (!run.signal.aborted) setError("Camera unavailable. Allow camera access or add a photo.");
    } finally {
      if (!run.signal.aborted) setStarting(false);
    }
  }

  useEffect(() => {
    openRequested.current = () => {
      section.current?.scrollIntoView({ block: "start" });
      dispatchAction({ type: "setCamera", open: false });
      void openCamera();
    };
  });

  useEffect(() => {
    if (aunt || !cameraOpen) return;
    const request = window.setTimeout(() => openRequested.current?.(), 0);
    return () => window.clearTimeout(request);
  }, [aunt, cameraOpen]);

  async function announce(face: Finding, signal: AbortSignal) {
    if (!aunt) dispatchAction({ type: "setPersona", persona: face.persona });
    const voice = await api.voiceDesign({ persona: face.persona, purpose: aunt ? "aunt" : "face" });
    if (signal.aborted) return;
    const line = aunt ? auntLines[Math.floor(Math.random() * auntLines.length)] : FACE_LINE;
    const pitch = aunt ? 1.22 : 0.85 + face.persona.smile * 0.45;
    setResult({ voice, line, pitch });
    if (aunt && !getBus().getState().respectMode) {
      unlock({ id: "aunt", title: "Aunt spotted", detail: "Saw her before she saw you." });
    }
    await playVoice(currentLine(line), voice.voiceId, pitch, begin());
  }

  function currentLine(line: string) {
    if (!getBus().getState().respectMode) return line;
    return aunt ? "Welcome. Enjoy the celebration." : "Here is your voice preview.";
  }

  async function scan() {
    reset();
    const run = new AbortController();
    scanRun.current = run;
    setScanning(true);
    try {
      const scanner = await getScanner();
      if (run.signal.aborted) return;
      if (photo) {
        const image = await loadPhoto(photo);
        if (run.signal.aborted) return;
        setRatio(image.naturalWidth / image.naturalHeight);
        const found = scanner.scanImage(image);
        setFaces(found);
        if (found.length === 0) setError("No faces found. Try a clear photo with faces looking forward.");
        const top = strongest(found);
        if (top && (!aunt || auntScore(top.persona) >= AUNT_THRESHOLD)) await announce(top, run.signal);
      } else if (video.current) {
        const frame = video.current;
        let lastFrame = -1;
        let announced = false;
        while (!run.signal.aborted) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 200));
          if (run.signal.aborted) return;
          if (frame.readyState < 2 || frame.currentTime === lastFrame) continue;
          lastFrame = frame.currentTime;
          const found = scanner.scanVideoFrame(frame, performance.now());
          setFaces(found);
          const top = strongest(found);
          if (!top || announced || (aunt && auntScore(top.persona) < AUNT_THRESHOLD)) continue;
          announced = true;
          if (aunt) {
            void announce(top, run.signal).catch(() => {
              if (!run.signal.aborted) setError("The voice preview could not play.");
            });
          } else {
            await announce(top, run.signal);
            break;
          }
        }
      }
    } catch {
      if (!run.signal.aborted) setError("The scan or voice preview could not finish. Please try again.");
    } finally {
      if (!run.signal.aborted) setScanning(false);
    }
  }

  const top = strongest(faces);
  const ratioStyle = {
    width: `min(100cqw, ${ratio * 100}cqh)`,
    height: `min(100cqh, ${100 / ratio}cqw)`,
  };

  return (
    <section ref={section} id={aunt ? undefined : "face"} aria-label={aunt ? "Viewfinder" : "Face-to-Voice"} className="flex scroll-mt-24 flex-col gap-3">
      {!aunt && <h2 className="text-[2.4rem] leading-tight text-ink">Face-to-Voice</h2>}
      <div className={`chunky relative grid place-items-center overflow-hidden rounded-[var(--radius-l)] [container-type:size] ${aunt ? "aspect-[3/4] bg-match" : "aspect-video bg-hatch"}`}>
        {!camera && !photo && (
          <div className="grid grid-cols-6 gap-3 opacity-50" aria-hidden="true">
            {Array.from({ length: 36 }, (_, i) => <span key={i} className="h-6 w-6 rounded-full bg-match-deep/40" />)}
          </div>
        )}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={ratioStyle}>
          <video ref={video} hidden={!camera} autoPlay playsInline muted className="h-full w-full object-contain" />
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt={aunt ? "Wedding guests" : "Your selected portrait"} className="h-full w-full object-contain"
              onLoad={(event) => setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)} />
          )}
          {aunt && faces.map((face, index) => {
            const { x, y, w, h } = face.box;
            const score = auntScore(face.persona);
            const highlighted = !respect && face === top && score >= AUNT_THRESHOLD;
            return (
              <div key={index} className={`pointer-events-none absolute rounded-[var(--radius-s)] border-[3px] ${highlighted ? "border-gold" : "border-paper"}`}
                style={{ left: `${100 * x}%`, top: `${100 * y}%`, width: `${100 * w}%`, height: `${100 * h}%` }}>
                <span className={`hud absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-ink ${highlighted ? "bg-gold" : "bg-paper"}`}>
                  {respect ? `Guest ${index + 1}` : `${Math.round(score * 100)}% · asks in ${auntMinutes(score)} min`}
                </span>
              </div>
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-3 rounded-[calc(var(--radius-l)-0.75rem)] border-2 border-paper/80" />
        <span className="hud absolute left-5 top-5 rounded-full bg-paper px-3 py-1 text-ink">
          {faces.length ? `${faces.length} ${faces.length === 1 ? "face" : "faces"}` : scanning ? "Scanning" : "Ready"}
        </span>
        {scanning && !faces.length && <span className="pointer-events-none absolute inset-x-3 top-3 h-1 rounded-full bg-gold" style={{ "--scan": "calc(100cqh - 1.5rem)", animation: "scanline 900ms ease-in-out infinite alternate" } as React.CSSProperties} />}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={starting} onClick={() => {
          if (!camera) return void openCamera();
          reset();
          stopCamera.current?.();
          stopCamera.current = null;
          setCamera(false);
        }} className="chunky rounded-full bg-white px-4 py-3 text-ink">
          {starting ? "Opening camera" : camera ? "Stop camera" : "Use camera"}
        </button>
        <label className="chunky cursor-pointer rounded-full bg-white px-4 py-3 text-center text-ink">
          Add a photo
          <input type="file" accept="image/*" className="sr-only" disabled={starting} onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            reset();
            stopCamera.current?.();
            stopCamera.current = null;
            setCamera(false);
            setPhoto(URL.createObjectURL(file));
            event.target.value = "";
          }} />
        </label>
      </div>
      <p className="text-sm text-ink-soft">Face images stay on this device.</p>
      <button type="button" disabled={!camera && !photo} onClick={() => scanning ? reset() : void scan()}
        className="chunky rounded-full bg-gold px-6 py-4 text-lg font-medium text-ink disabled:opacity-50">
        {scanning ? "Stop scan" : aunt ? (respect ? "Scan for guests" : "Scan the room") : "Scan face"}
      </button>
      {error && <p role="alert" className="text-ink">{error}</p>}
      {aunt && top && !respect && (
        <p className="chunky rounded-[var(--radius-m)] bg-white p-4 text-ink">
          Top aunt score {Math.round(auntScore(top.persona) * 100)}%. Asks in {auntMinutes(auntScore(top.persona))} minutes.
          {photo && auntScore(top.persona) < AUNT_THRESHOLD && " Try a more expressive portrait to hear the aunt."}
        </p>
      )}
      {result && (
        <div className="chunky rounded-[var(--radius-m)] bg-white p-4 text-ink">
          <p>{respect ? (aunt ? "Welcome. Enjoy the celebration." : "Here is your voice preview.") : untag(result.line)}</p>
          {!aunt && <p className="mt-2 text-sm text-ink-soft">{result.voice.description}</p>}
          <button type="button" className="chunky mt-3 rounded-full bg-paper px-4 py-2" onClick={() => {
            void playVoice(currentLine(result.line), result.voice.voiceId, respect ? 0.95 : result.pitch, begin())
              .catch((failure: Error) => setError(failure.message));
          }}>Hear {aunt && !respect ? "the aunt" : "the voice"}</button>
        </div>
      )}
    </section>
  );
}

function strongest(faces: Finding[]) {
  return faces.reduce<Finding | undefined>((top, face) =>
    !top || auntScore(face.persona) > auntScore(top.persona) ? face : top, undefined);
}
