"use client";

import { useEffect } from "react";

/**
 * Nice to have (PRD FR20): asks the browser to keep the screen on while the room
 * is open. Browsers drop the lock when the tab is hidden, so it's requested again
 * whenever the tab becomes visible. Silently does nothing where unsupported.
 */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) await lock.release();
      } catch {
        // Denied (battery saver, permissions policy). Session restore still covers us.
      }
    };

    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      lock?.release().catch(() => {});
    };
  }, [enabled]);
}
