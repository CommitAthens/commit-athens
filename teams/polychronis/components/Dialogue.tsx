"use client";

import { useEffect, useRef, useState } from "react";
import { useRespect } from "./game";
import { speak, tagsOf, untag, type SpeakHandle } from "./voice";

export type Line = { text: string; respect: string };

type Props = {
  lines: Line[];
  /** Colour family of the box edge: the ceremony the line belongs to. */
  tone?: "hatch" | "match" | "dispatch" | "gold";
  onDone?: () => void;
  speaker?: string;
};

const TONE: Record<NonNullable<Props["tone"]>, string> = {
  hatch: "bg-hatch",
  match: "bg-match",
  dispatch: "bg-dispatch",
  gold: "bg-gold",
};

/** A game dialogue box: the line types itself out, the voice acts it, the waveform answers each word. */
export function Dialogue({ lines, tone = "dispatch", onDone, speaker = "Polychronis" }: Props) {
  const respectMode = useRespect();
  const [i, setI] = useState(0);
  const [talking, setTalking] = useState(false);
  const [beat, setBeat] = useState(0);
  const handle = useRef<SpeakHandle | null>(null);

  const raw = respectMode ? lines[i]?.respect ?? "" : lines[i]?.text ?? "";
  const plain = untag(raw);
  const tags = respectMode ? [] : tagsOf(raw);

  // the typed count belongs to one line: a new line, or Respect Mode flipping, starts it at 0
  const lineKey = `${i}|${respectMode}`;
  const [typed, setTyped] = useState({ key: lineKey, n: 0 });
  const shown = typed.key === lineKey ? typed.n : 0;
  const setShown = (n: number) => setTyped({ key: lineKey, n });
  const typing = shown < plain.length;

  useEffect(() => {
    if (!typing) return;
    const t = window.setTimeout(() => setTyped({ key: lineKey, n: Math.min(plain.length, shown + 2) }), 22);
    return () => window.clearTimeout(t);
  }, [shown, typing, plain.length, lineKey]);

  // a new line, or Respect Mode flipping, silences whatever was still being said
  useEffect(() => {
    return () => {
      handle.current?.stop();
      handle.current = null;
    };
  }, [lineKey]);

  function play() {
    handle.current?.stop();
    setTalking(true);
    handle.current = speak(raw, respectMode, {
      onWord: (w) => setBeat(w + 1),
      onEnd: () => setTalking(false),
    });
  }

  function next() {
    if (typing) return setShown(plain.length);
    handle.current?.stop();
    setTalking(false);
    if (i < lines.length - 1) setI(i + 1);
    else onDone?.();
  }

  return (
    <section
      aria-label={`${speaker} says`}
      className="chunky relative rounded-[var(--radius-m)] bg-white p-4 pt-5"
    >
      <div className={`absolute -top-4 left-4 flex items-center gap-2 rounded-full ${TONE[tone]} chunky px-3 py-1`}>
        <span className="font-display text-lg leading-none" aria-hidden="true">Π</span>
        <span className="hud text-ink">{speaker}</span>
      </div>

      <p aria-live="polite" className="min-h-[4.5rem] text-[1.0625rem] leading-relaxed text-ink">
        <span>{plain.slice(0, shown)}</span>
        {typing && <span aria-hidden="true" className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-ink" />}
      </p>

      {tags.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="How the voice acts it">
          {tags.map((t, k) => (
            <li key={k} className="hud rounded-full bg-paper-deep px-2 py-0.5 text-ink-soft">
              {t}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={play}
          aria-label={talking ? `${speaker} is speaking` : `Hear ${speaker}`}
          className={`chunky grid h-11 w-11 shrink-0 place-items-center rounded-full ${talking ? "bg-gold" : "bg-paper"}`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-ink">
            <path d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4Zm-2.5-8.8v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z" />
          </svg>
        </button>
        <Waveform active={talking} beat={beat} />
        <button type="button" onClick={next} className="chunky hud shrink-0 rounded-full bg-ink px-4 py-2 text-paper">
          {typing ? "skip" : i < lines.length - 1 ? "next" : "ok"}
        </button>
      </div>
    </section>
  );
}

const BARS = Array.from({ length: 22 }, (_, k) => Math.round((0.35 + 0.65 * Math.abs(Math.sin(k * 1.7 + 0.4))) * 100) / 100);

/** Bars that bounce while the voice talks and kick on every word boundary. */
export function Waveform({ active, beat = 0 }: { active: boolean; beat?: number }) {
  return (
    <div className="flex h-10 min-w-0 flex-1 items-center gap-[3px]" aria-hidden="true">
      {BARS.map((h, k) => (
        <span
          key={k}
          className="flex h-full flex-1 items-center"
          style={{
            transform: `scaleY(${active ? (0.45 + h * 0.55 * (((k + beat) % 4) / 4 + 0.25)).toFixed(3) : 0.14})`,
            opacity: active ? 1 : 0.35,
            transition: "transform 160ms var(--ease-pop), opacity 260ms var(--ease-lift)",
          }}
        >
          <span
            className="block h-full w-full origin-center rounded-full bg-dispatch-deep"
            style={{ animation: active ? `bar ${520 + (k % 5) * 90}ms ease-in-out ${k * 30}ms infinite` : "none" }}
          />
        </span>
      ))}
    </div>
  );
}
