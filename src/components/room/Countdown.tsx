"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/lib/text";

/**
 * Counts down from the server's `remainingMs`, measured on this device's monotonic
 * clock from when the value arrived, so a wrong phone clock doesn't matter.
 */
export function Countdown({ remainingMs, paused }: { remainingMs: number; paused: boolean }) {
  const [left, setLeft] = useState(remainingMs);

  // Re-anchor on every fresh value from the server, then tick locally.
  useEffect(() => {
    const anchoredAt = performance.now();
    const update = () => setLeft(Math.max(0, remainingMs - (performance.now() - anchoredAt)));
    update();
    if (paused) return;
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [remainingMs, paused]);

  const urgent = !paused && left <= 10_000;
  return (
    <span
      className={`clock${urgent ? " urgent" : ""}${paused ? " paused" : ""}`}
      role="timer"
      aria-label={paused ? `Timer paused at ${formatClock(left)}` : `${formatClock(left)} left`}
    >
      {paused ? "⏸ " : "⏱ "}
      {formatClock(left)}
    </span>
  );
}
