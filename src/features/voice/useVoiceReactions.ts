import { useEffect } from "react";
import { getObjectState } from "../../shared/objectState";
import { say } from "./voice";

/** Seconds with no movement before it complains. */
const IDLE_S = 7;
/** Screen speed (px/s) that counts as "shaking". */
const FAST_PX_S = 1400;
const SMALL_SCALE = 0.5;
/** Per-event cooldowns so the same kind of line doesn't repeat too often. */
const COOLDOWN_S = { idle: 12, fast: 6, small: 10 };

/** Watches the object and makes it talk: hello, idle, shaking, too small. */
export function useVoiceReactions() {
  useEffect(() => {
    say("hello");
    let raf = 0;
    let last = performance.now();
    let prev = { ...getObjectState() };
    let speed = 0;
    let lastMove = last;
    const lastSaid = { idle: last, fast: 0, small: 0 };

    const ready = (k: keyof typeof COOLDOWN_S, now: number) =>
      now - lastSaid[k] > COOLDOWN_S[k] * 1000;

    const tick = (now: number) => {
      const dt = Math.max(1, now - last) / 1000;
      last = now;
      const s = getObjectState();
      const dx = (s.x - prev.x) * window.innerWidth;
      const dy = (s.y - prev.y) * window.innerHeight;
      const moved =
        Math.hypot(dx, dy) > 1.5 || Math.abs(s.scale - prev.scale) > 0.01;
      prev = { ...s };
      speed += (Math.hypot(dx, dy) / dt - speed) * 0.2;
      if (moved) lastMove = now;

      if (speed > FAST_PX_S && ready("fast", now)) {
        lastSaid.fast = now;
        say("fast");
      } else if (s.scale < SMALL_SCALE && ready("small", now)) {
        lastSaid.small = now;
        say("small");
      } else if (now - lastMove > IDLE_S * 1000 && ready("idle", now)) {
        lastSaid.idle = now;
        say("idle");
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
}
