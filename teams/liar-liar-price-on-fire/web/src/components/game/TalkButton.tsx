import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef } from "react";
import { cx } from "./util";

export type Phase = "loading" | "ready" | "recording" | "transcribing" | "thinking" | "speaking" | "over";

interface Props {
  phase: Phase;
  disabled: boolean;
  micBlocked: boolean;
  level: () => number;
  onPress: () => void;
  onRelease: () => void;
  onCancel: () => void;
  compact?: boolean;
  touch?: boolean;
}

const LABEL: Record<Phase, string> = {
  loading: "Setting up the stall…",
  ready: "Hold SPACE to speak",
  recording: "Listening…",
  transcribing: "Transcribing…",
  thinking: "Vendor is thinking…",
  speaking: "Hold SPACE to cut in",
  over: "Round over",
};

export function TalkButton({ phase, disabled, micBlocked, level, onPress, onRelease, onCancel, compact, touch }: Props) {
  const bars = useRef<HTMLSpanElement>(null);
  const held = useRef(false);

  // Live level meter, drawn without re-rendering React.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = bars.current;
      if (!el) return;
      const l = phase === "recording" ? level() : 0;
      const kids = el.children;
      for (let i = 0; i < kids.length; i++) {
        const on = phase === "recording" ? l * kids.length * 1.3 > i : false;
        (kids[i] as HTMLElement).style.opacity = on ? "1" : phase === "recording" ? "0.3" : "0.45";
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [phase, level]);

  let label = LABEL[phase];
  if (touch && (phase === "ready" || phase === "speaking")) label = phase === "ready" ? "Hold to talk" : "Hold to cut in";
  if (micBlocked && (phase === "ready" || phase === "speaking")) label = "Mic off: type below";
  const busy = phase === "transcribing" || phase === "thinking";

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={micBlocked ? "Microphone unavailable" : "Hold to talk"}
      aria-pressed={phase === "recording"}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled || e.button > 0) return;
        e.preventDefault();
        (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
        held.current = true;
        onPress();
      }}
      onPointerUp={() => {
        if (!held.current) return;
        held.current = false;
        onRelease();
      }}
      onPointerCancel={() => {
        if (!held.current) return;
        held.current = false;
        onCancel();
      }}
      onLostPointerCapture={() => {
        if (!held.current) return;
        held.current = false;
        onRelease();
      }}
      onKeyDown={(e) => {
        // Enter on the focused button behaves like a short tap: nothing to hold, so do nothing.
        if (e.key === "Enter") e.preventDefault();
      }}
      className={cx(
        "group flex touch-none items-center gap-3 rounded-full font-semibold select-none [-webkit-touch-callout:none] transition-colors",
        compact ? "h-14 w-full px-3 text-[15px]" : "h-14 min-w-0 flex-1 px-3 text-[17px]",
        phase === "recording" ? "bg-bone text-ink" : "bg-brass text-ink hover:bg-brass-deep",
        disabled && "opacity-60",
      )}
    >
      {touch ? (
        <span className={cx("grid size-9 shrink-0 place-items-center rounded-full", phase === "recording" ? "bg-up text-bone" : "bg-ink text-bone")}>
          {micBlocked ? <MicOff className="size-4" /> : <Mic className="size-4" />}
        </span>
      ) : (
        <kbd className={cx("tnum shrink-0 rounded-[4px] px-2.5 py-1.5 text-[13px]", phase === "recording" ? "bg-up text-bone" : "bg-ink text-bone")}>SPACE</kbd>
      )}
      <span className="min-w-0 flex-1 truncate text-left" aria-live="polite">
        {label}
        {busy && <span className="ml-1 inline-block animate-pulse-dot">●</span>}
      </span>
      <span ref={bars} className="flex shrink-0 items-center gap-[3px]" aria-hidden>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="h-5 w-[5px] rounded-[2px] bg-ink" style={{ opacity: 0.45 }} />
        ))}
      </span>
    </button>
  );
}
