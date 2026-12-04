import { useEffect, useRef, useState } from "react";
import { getObjectState, objectRadiusPx } from "../../shared/objectState";
import type { LibraryItem } from "../../shared/library";
import { isUnlocked, unlock } from "../room/progress";
import { say } from "../voice/voice";
import {
  HOLD_SECONDS,
  ROUND_SECONDS,
  isFit,
  difficulty,
  pointsFor,
  spawnTarget,
  stepTarget,
  type Target,
} from "./logic";

/** Taunt if a ring isn't filled within this many seconds. */
const MISS_AFTER_S = 6;

type Phase = "idle" | "playing" | "over";

interface Frame {
  target: Target;
  hold: number; // 0..1
  fit: boolean;
  timeLeft: number;
  score: number;
  filled: number;
}

/**
 * Mini game overlay: move/resize the object into the ring, hold 1 s to score.
 * Reads objectState only, so it works with the mouse before hand tracking is done.
 * Owner: Person 3.
 */
export function Game({ item }: { item?: LibraryItem }) {
  const hostRef = useRef<HTMLDivElement>(null);
  /** Set when this object got unlocked during the current round (drives toast + end screen). */
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [alreadyUnlocked, setAlreadyUnlocked] = useState(() =>
    item ? isUnlocked(item.id) : false,
  );
  const [phase, setPhase] = useState<Phase>("idle");
  const [frame, setFrame] = useState<Frame | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const update = () => setSize({ w: host.clientWidth, h: host.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const host = hostRef.current;
    if (!host) return;

    const start = performance.now();
    let targetShownAt = start;
    let mocked = false; // "miss" taunt said for this ring already
    let holdStart: number | null = null;
    let score = 0;
    let filled = 0;
    let moving = spawnTarget(host.clientWidth, host.clientHeight, 0);
    let target: Target = moving.base;
    let raf = 0;
    let last = start;

    const tick = (now: number) => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      target = stepTarget(moving, (now - start) / 1000, dt, w, h);
      const timeLeft = Math.max(0, ROUND_SECONDS - (now - start) / 1000);
      const fit = isFit(getObjectState(), target, w, h);

      if (fit) holdStart ??= now;
      else holdStart = null;
      let hold =
        holdStart === null ? 0 : (now - holdStart) / 1000 / HOLD_SECONDS;

      if (hold >= 1) {
        score += pointsFor((now - targetShownAt) / 1000);
        if (item && score >= item.unlockScore && unlock(item.id)) {
          setJustUnlocked(true);
          setAlreadyUnlocked(true);
        }
        filled += 1;
        say("score");
        moving = spawnTarget(w, h, filled);
        target = moving.base;
        targetShownAt = now;
        mocked = false;
        holdStart = null;
        hold = 0;
      }

      if (!mocked && now - targetShownAt > MISS_AFTER_S * 1000) {
        mocked = true;
        say("miss");
      }

      setFrame({ target, hold, fit, timeLeft, score, filled });
      if (timeLeft <= 0) {
        say("gameover", { interrupt: true });
        setPhase("over");
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, item]);

  const ringR = frame ? objectRadiusPx(frame.target.scale, size.w, size.h) : 0;
  const circumference = 2 * Math.PI * ringR;

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0">
      {phase === "playing" && frame && (
        <>
          <svg
            className="absolute inset-0 h-full w-full"
            data-testid="game-ring"
          >
            <circle
              cx={frame.target.x * size.w}
              cy={frame.target.y * size.h}
              r={ringR}
              fill="none"
              stroke={frame.fit ? "#34d399" : "#ffffff"}
              strokeOpacity={frame.fit ? 0.9 : 0.6}
              strokeWidth={4}
              strokeDasharray="10 8"
            />
            <circle
              cx={frame.target.x * size.w}
              cy={frame.target.y * size.h}
              r={ringR}
              fill="none"
              stroke="#34d399"
              strokeWidth={8}
              strokeLinecap="round"
              strokeOpacity={frame.hold > 0 ? 1 : 0}
              strokeDasharray={`${circumference * frame.hold} ${circumference}`}
              transform={`rotate(-90 ${frame.target.x * size.w} ${frame.target.y * size.h})`}
            />
          </svg>
          <div className="absolute top-4 left-1/2 flex -translate-x-1/2 gap-6 rounded-full bg-black/60 px-6 py-2 text-lg font-semibold tabular-nums">
            <span>⏱ {Math.ceil(frame.timeLeft)}s</span>
            <span data-testid="game-score">★ {frame.score}</span>
            <span>Lv {difficulty(frame.filled).level}</span>
            {item && (
              <span
                className={
                  alreadyUnlocked ? "text-emerald-400" : "text-amber-300"
                }
              >
                {alreadyUnlocked ? "🔓 Unlocked" : `🔒 ${item.unlockScore}`}
              </span>
            )}
          </div>
        </>
      )}

      {phase === "playing" && justUnlocked && item && (
        <div className="unlock-toast absolute top-20 left-1/2 -translate-x-1/2 rounded-2xl bg-amber-400 px-6 py-3 text-xl font-bold text-black shadow-xl">
          🔓 {item.name} unlocked for your room!
        </div>
      )}
      {phase !== "playing" && (
        <div className="pointer-events-auto absolute right-4 bottom-4 flex items-center gap-4 rounded-2xl bg-black/60 p-4">
          {phase === "over" && justUnlocked && item && (
            <a
              href="/room"
              className="rounded-xl bg-amber-400 px-4 py-2 font-bold text-black hover:bg-amber-300"
            >
              🎉 {item.name} unlocked! Put it in your room →
            </a>
          )}
          {phase === "over" && frame && (
            <p className="text-lg">
              Score <b className="text-2xl text-emerald-400">{frame.score}</b> ·{" "}
              {frame.filled} rings
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setFrame(null);
              setJustUnlocked(false);
              setPhase("playing");
            }}
            className="rounded-xl bg-emerald-500 px-5 py-2 text-lg font-bold text-black hover:bg-emerald-400"
          >
            {phase === "over" ? "Play again" : "Play"}
          </button>
        </div>
      )}
    </div>
  );
}
