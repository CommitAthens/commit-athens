"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The life rail (from the showcase mock): a line down the left edge that fills as you scroll a life,
 * with a station for each ceremony that lights when its section is in view.
 */
type Station = { id: string; label: string; age: string; color: string; icon: React.ReactNode };

const ink = "var(--color-night)";

const STATIONS: Station[] = [
  {
    id: "hatch",
    label: "Born",
    age: "0",
    color: "var(--color-hatch)",
    icon: (
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="56" r="28" fill="var(--color-cream)" stroke={ink} strokeWidth="3" />
        <path d="M24 50a26 24 0 0 1 52 0z" fill="var(--color-hatch)" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="50" cy="22" r="6" fill="var(--color-hatch)" stroke={ink} strokeWidth="3" />
        <circle cx="41" cy="60" r="3.5" fill={ink} />
        <circle cx="59" cy="60" r="3.5" fill={ink} />
        <path d="M43 70q7 6 14 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "match",
    label: "Married",
    age: "31",
    color: "var(--color-match)",
    icon: (
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M50 10c-20 0-28 20-28 42 9-6 18-8 28-8s19 2 28 8c0-22-8-42-28-42z" fill="var(--color-match)" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M28 90c0-28 9-42 22-42s22 14 22 42z" fill="var(--color-cream)" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <circle cx="50" cy="36" r="15" fill="var(--color-cream)" stroke={ink} strokeWidth="3" />
        <circle cx="45" cy="37" r="2.6" fill={ink} />
        <circle cx="56" cy="37" r="2.6" fill={ink} />
        <path d="M46 44q4 3 8 0" stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <circle cx="72" cy="66" r="8" fill="var(--color-match)" stroke={ink} strokeWidth="3" />
      </svg>
    ),
  },
  {
    id: "dispatch",
    label: "Booked",
    age: "104",
    color: "var(--color-dispatch)",
    icon: (
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M36 8h28l20 22-12 62H28L16 30z" fill="var(--color-dispatch)" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M38 14h24l15 17-9 54H32L23 31z" fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" opacity="0.5" />
        <circle cx="50" cy="38" r="9" fill="var(--color-cream)" stroke="var(--color-gold-deep)" strokeWidth="3" />
      </svg>
    ),
  },
];

export function LifeRail() {
  const rail = useRef<HTMLDivElement>(null);
  const [stops, setStops] = useState<number[]>([0.2, 0.5, 0.8]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const H = document.documentElement.scrollHeight - innerHeight;
      if (H <= 0) return;
      setStops(
        STATIONS.map((s) => {
          const el = document.getElementById(s.id);
          if (!el) return 0.5;
          const mid = el.offsetTop + el.offsetHeight / 2 - innerHeight / 2;
          return Math.min(1, Math.max(0, mid / H));
        }),
      );
    };
    const update = () => {
      frame = 0;
      const H = document.documentElement.scrollHeight - innerHeight;
      const p = H > 0 ? Math.min(1, Math.max(0, scrollY / H)) : 0;
      rail.current?.style.setProperty("--p", p.toFixed(4));
      const near = STATIONS.findIndex((s) => {
        const el = document.getElementById(s.id);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45;
      });
      setActive(near);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    measure();
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", measure);
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", measure);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <aside
      ref={rail}
      aria-label="Your life so far"
      className="pointer-events-none fixed bottom-[8vh] left-0 top-[14vh] z-20 w-3 lg:w-28"
      style={{ ["--p" as string]: 0 }}
    >
      {/* the rail and its fill */}
      <span className="absolute inset-y-0 left-1.5 w-px bg-edge lg:left-14" />
      <span
        className="absolute left-1.5 top-0 h-full w-0.5 origin-top bg-cream lg:left-14"
        style={{ transform: "translateX(-0.5px) scaleY(var(--p))" }}
      />
      <span
        className="absolute left-1.5 top-0 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cream lg:left-14"
        style={{ top: "calc(var(--p) * 100%)" }}
      />

      {/* the stations, on wide screens */}
      {STATIONS.map((s, i) => {
        const on = active === i;
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="pointer-events-auto absolute left-14 hidden w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-center lg:flex"
            style={{ top: `${stops[i] * 100}%` }}
          >
            <span
              className="block h-16 w-16 rounded-full border p-1.5 transition-[transform,opacity] duration-500"
              style={{
                background: "var(--color-paper)",
                borderColor: on ? s.color : "var(--color-edge)",
                opacity: on ? 1 : 0.55,
                transform: on ? "scale(1.08)" : "scale(0.86)",
              }}
            >
              {s.icon}
            </span>
            <span className={`text-xs transition-opacity duration-500 ${on ? "text-ink opacity-100" : "text-ink-soft opacity-70"}`}>
              {s.label}, {s.age}
            </span>
          </a>
        );
      })}
    </aside>
  );
}
