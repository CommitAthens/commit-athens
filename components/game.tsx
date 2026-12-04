"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useAppState } from "./app-state";
import { StarIcon } from "./icons";

export type Achievement = { id: string; title: string; detail: string };

type Game = {
  unlocked: string[];
  unlock: (a: Achievement) => void;
  toast: Achievement | null;
};

const Ctx = createContext<Game | null>(null);

/** Front-end only: achievements and the toast that announces them. App state stays in lib/state. */
export function GameProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [toast, setToast] = useState<Achievement | null>(null);
  const seen = useRef(new Set<string>());

  const unlock = useCallback((a: Achievement) => {
    if (seen.current.has(a.id)) return;
    seen.current.add(a.id);
    setUnlocked((u) => [...u, a.id]);
    setToast(a);
    window.setTimeout(() => setToast((t) => (t?.id === a.id ? null : t)), 3800);
  }, []);

  const value = useMemo(() => ({ unlocked, unlock, toast }), [unlocked, unlock, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <Toast />
    </Ctx.Provider>
  );
}

export function useGame(): Game {
  const v = useContext(Ctx);
  if (!v) throw new Error("useGame outside GameProvider");
  return v;
}

/** Respect Mode, read from the shared reducer. */
export function useRespect(): boolean {
  return useAppState().state.respectMode;
}

function Toast() {
  const { toast } = useGame();
  const respect = useRespect();
  if (!toast || respect) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3" role="status" aria-live="polite">
      <div key={toast.id} className="chunky flex items-center gap-3 rounded-full bg-gold py-2 pl-2 pr-5" style={{ animation: "toast 3.8s var(--ease-lift) both" }}>
        <span className="grid h-9 w-9 place-items-center rounded-full bg-ink font-display text-lg text-gold" aria-hidden="true"><StarIcon /></span>
        <span className="flex flex-col leading-tight">
          <span className="hud text-ink">Achievement unlocked</span>
          <span className="font-display text-lg text-ink">{toast.title}</span>
        </span>
      </div>
    </div>
  );
}

const CONFETTI = Array.from({ length: 36 }, (_, k) => {
  const a = (k / 36) * Math.PI * 2;
  const r = 140 + ((k * 53) % 120);
  return {
    dx: `${Math.round(Math.cos(a) * r)}px`,
    dy: `${Math.round(Math.sin(a) * r + 120)}px`,
    rot: `${(k * 97) % 720 - 360}deg`,
    color: ["var(--color-hatch)", "var(--color-match)", "var(--color-dispatch)", "var(--color-gold)"][k % 4],
    w: 8 + (k % 3) * 4,
    delay: (k % 6) * 18,
  };
});

/** A one-shot burst of pastel confetti from the middle of its box. Re-key it to fire again. */
export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 grid place-items-center overflow-visible motion-reduce:hidden">
      {CONFETTI.map((c, k) => (
        <span
          key={k}
          className="absolute block rounded-[3px] border-2 border-ink"
          style={
            {
              width: c.w,
              height: c.w * 0.6,
              background: c.color,
              "--dx": c.dx,
              "--dy": c.dy,
              "--rot": c.rot,
              animation: `confetti 1400ms var(--ease-lift) ${c.delay}ms both`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
