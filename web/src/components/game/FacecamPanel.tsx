import { CameraOff, ScanFace } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { Facecam } from "@/game/facecam";
import type { DeliveryCues, Expression } from "@/game/types";
import { cueParts, EXPRESSION_LABEL, moodOf } from "@/game/voice";
import { cx } from "./util";

export function useFacecam() {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const camRef = useRef<Facecam | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  if (!camRef.current) camRef.current = new Facecam(bump);
  const cam = camRef.current;
  useEffect(() => () => cam.stop(videoRef.current), [cam]);
  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (cam.state === "on" || cam.state === "starting") cam.stop(video);
    else void cam.start(video);
  }, [cam]);
  return { cam, videoRef, toggle, state: cam.state, label: cam.label as Expression | null };
}

type CamHook = ReturnType<typeof useFacecam>;

export function FacecamTile({ fc, compact }: { fc: CamHook; compact?: boolean }) {
  const on = fc.state === "on" || fc.state === "starting";
  return (
    <div className={cx("relative overflow-hidden rounded-md border border-line bg-raised", compact ? "h-[104px] w-[78px]" : "aspect-[4/3] w-full")}>
      <video ref={fc.videoRef} className={cx("absolute inset-0 size-full -scale-x-100 object-cover", !on && "invisible")} muted playsInline aria-label="Your camera preview" />
      {!on && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center text-mute">
          <CameraOff className={compact ? "size-4" : "size-6"} />
          {!compact && (
            <span className="text-[12px] leading-tight">
              {fc.state === "denied"
                ? "Camera blocked. Allow it in the address bar to see your expression."
                : fc.state === "unavailable"
                  ? "No camera found. The round plays the same without it."
                  : "Camera off. Turn it on to read your expression."}
            </span>
          )}
        </div>
      )}
      {on && (
        <div className={cx("absolute flex items-center gap-1 rounded-[4px] bg-ink/80 text-bone", compact ? "bottom-1 left-1 px-1 py-0.5 text-[9px]" : "bottom-2 left-2 px-2 py-1 text-[12px]")} aria-live="polite">
          <ScanFace className={compact ? "size-2.5 text-down" : "size-3.5 text-down"} />
          {fc.state === "starting" ? "Starting…" : !fc.cam.modelReady ? "Loading face model…" : fc.label ? EXPRESSION_LABEL[fc.label] : "No face in view"}
        </div>
      )}
      {!compact && (
        <label className="absolute right-2 bottom-2 flex cursor-pointer items-center gap-2 rounded-[4px] bg-ink/80 px-2 py-1 text-[12px]">
          Camera
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Camera"
            onClick={fc.toggle}
            className={cx("relative h-5 w-9 rounded-full border border-line transition-colors", on ? "bg-down" : "bg-panel")}
          >
            <span className={cx("absolute top-0.5 size-3.5 rounded-full bg-bone transition-transform", on ? "translate-x-[18px]" : "translate-x-0.5")} />
          </button>
        </label>
      )}
      {compact && (
        <button type="button" onClick={fc.toggle} aria-label={on ? "Turn camera off" : "Turn camera on"} className="absolute inset-0" />
      )}
    </div>
  );
}

export function Readout({ cues, compact }: { cues: DeliveryCues | null; compact?: boolean }) {
  if (!cues || cues.source !== "voice") {
    return (
      <div className={cx("font-mono text-mute", compact ? "text-[11px]" : "text-[13px]")}>
        {cues?.source === "text" ? "Typed turn: no voice cues." : "Hold to talk: pace, volume and tone show here."}
      </div>
    );
  }
  const parts = cueParts(cues).filter(([k]) => ["Pace", "Volume", "Tone"].includes(k));
  const extra = cueParts(cues).filter(([k]) => ["Laugh", "Pause"].includes(k));
  const mood = moodOf(cues);
  return (
    <div aria-live="polite" className={cx("font-mono", compact ? "text-[11px]" : "text-[13px]")}>
      <div className="text-bone">
        {[...parts, ...extra].map(([k, v], i) => (
          <span key={k}>
            {i > 0 && <span className="text-mute"> · </span>}
            {k}: {v}
          </span>
        ))}
      </div>
      {mood && <span className={cx("mt-1.5 inline-block rounded-[4px] bg-raised text-mute", compact ? "px-1.5 py-0.5" : "px-2 py-1")}>Sounds {mood} · estimate</span>}
    </div>
  );
}
