"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The world behind every page (from the showcase mock): a sky whose palette follows the life you
 * scroll through, a sun that becomes the moon, three hills at different depths, and particles that
 * turn from bubbles (baptism) to hearts (wedding) to fireflies (night). On the home page it follows
 * the scroll; on a ceremony page it holds that ceremony's moment.
 */
type Pal = { b1: string; b2: string; fg: string; ac: string; ca: number; h: [string, string, string] };

export const PALETTES: Pal[] = [
  { b1: "#fff3c4", b2: "#bfe3ff", fg: "#2b3a55", ac: "#ff9ec4", ca: 0.7, h: ["#bfe8c4", "#9fd8b0", "#7cc79a"] },
  { b1: "#d8efff", b2: "#fff9f2", fg: "#2b4a6b", ac: "#6cb8ff", ca: 0.7, h: ["#c4ecd0", "#a4dfb8", "#82cfa2"] },
  { b1: "#ffd9e4", b2: "#ffb3c7", fg: "#6b2142", ac: "#ff5c8a", ca: 0.62, h: ["#f9c4d6", "#f2a8c2", "#e98cb0"] },
  { b1: "#2b2850", b2: "#12102a", fg: "#e3dcf7", ac: "#a995e6", ca: 0.09, h: ["#3a3566", "#2c2854", "#1f1c40"] },
  { b1: "#161432", b2: "#0b0a1c", fg: "#cfc7ea", ac: "#8f7fd0", ca: 0.07, h: ["#26224a", "#1b1838", "#12102a"] },
];

const HOME_SECTIONS = ["hero", "hatch", "match", "dispatch", "close"];
const FIXED: Record<string, number> = { "/hatch": 0.25, "/match": 0.5, "/dispatch": 0.75 };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c: number[]) => `rgb(${c.join(",")})`;

function wave(base: number, amp: number, f: number, ph: number) {
  let d = `M0 200L0 ${base}`;
  for (let x = 0; x <= 1000; x += 10) d += `L${x} ${(base + amp * Math.sin(x * f + ph) + amp * 0.45 * Math.sin(x * f * 2.3 + ph * 1.7)).toFixed(1)}`;
  return d + "L1000 200Z";
}
const HILLS = [wave(70, 34, 0.011, 0), wave(88, 30, 0.016, 2), wave(110, 24, 0.024, 4)];

/** Scroll progress through a life, shared with the walker on the timeline. */
export function lifeProgress(path: string): { p: number; stops: number[] } {
  if (path !== "/") {
    const p = FIXED[path] ?? 0;
    return { p, stops: [0, 0.25, 0.5, 0.75, 1] };
  }
  const H = document.documentElement.scrollHeight - innerHeight || 1;
  const stops = HOME_SECTIONS.map((id) => {
    const s = document.getElementById(id);
    return s ? clamp((s.offsetTop + s.offsetHeight / 2 - innerHeight / 2) / H) : 0;
  });
  stops[0] = 0;
  stops[stops.length - 1] = 1;
  return { p: clamp(scrollY / H), stops };
}

type Part = { k: string; x: number; y: number; z: number; a: number; rot: number; vr: number; vy: number; s: number; c: string; life?: number };
const PASTEL = ["#ffd1e8", "#bfe3ff", "#fff1a8", "#c9f2d6", "#e5d4ff"];

export function World() {
  const path = usePathname();
  const orb = useRef<HTMLDivElement>(null);
  const hills = useRef<(SVGSVGElement | null)[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext("2d")!;
    const root = document.documentElement.style;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let parts: Part[] = [];
    let lastY = scrollY,
      vel = 0,
      last = performance.now(),
      raf = 0;
    const stars = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random() * 0.65, r: 0.4 + Math.random() * 1.4, ph: Math.random() * 6.28 }));

    const size = () => {
      cv.width = innerWidth * devicePixelRatio;
      cv.height = innerHeight * devicePixelRatio;
    };
    size();
    addEventListener("resize", size);

    const heart = (x: number, y: number, s: number) => {
      g.beginPath();
      g.moveTo(x, y + s * 0.3);
      g.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.5, y - s * 1.2, x, y - s * 0.5);
      g.bezierCurveTo(x + s * 0.5, y - s * 1.2, x + s, y - s * 0.5, x, y + s * 0.3);
      g.fill();
    };
    const spawn = (wB: number, wL: number) => {
      const r = Math.random(),
        z = 0.4 + Math.random(),
        p: Part = { k: "", x: Math.random() * innerWidth, y: 0, z, a: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.04, vy: 0, s: 0, c: "" };
      if (r < wB) {
        const bub = Math.random() < 0.55;
        p.k = bub ? "bubble" : "confetti";
        p.c = PASTEL[Math.floor(Math.random() * 5)];
        p.s = bub ? 6 + Math.random() * 16 * z : 5 + Math.random() * 5;
        p.y = bub ? innerHeight + 30 : -20;
        p.vy = bub ? -(0.3 + Math.random() * 0.6) * z : (0.6 + Math.random()) * z;
      } else if (r < wB + wL) {
        const h = Math.random() < 0.6;
        p.k = h ? "heart" : "petal";
        p.c = h ? (Math.random() < 0.5 ? "#ff6f9c" : "#ffb3c7") : "#ffd9e4";
        p.s = (h ? 7 : 6) + Math.random() * 10 * z;
        p.y = h ? innerHeight + 30 : -20;
        p.vy = h ? -(0.4 + Math.random() * 0.6) * z : (0.5 + Math.random() * 0.7) * z;
      } else {
        p.k = "fly";
        p.y = innerHeight * (0.3 + Math.random() * 0.7);
        p.vy = -0.05;
        p.s = 1.6 + Math.random() * 2.2;
        p.c = "#ffe9a3";
        p.life = 0;
      }
      parts.push(p);
    };

    const frame = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      const { p, stops } = lifeProgress(path);
      vel += (scrollY - lastY - vel) * 0.2;
      lastY = scrollY;

      // palette
      let i = 0;
      while (i < stops.length - 2 && p > stops[i + 1]) i++;
      const t = clamp((p - stops[i]) / (stops[i + 1] - stops[i] || 1));
      const A = PALETTES[i],
        B = PALETTES[i + 1];
      const L = (a: string, b: string) => rgb(mix(hex(a), hex(b), t));
      root.setProperty("--bg1", L(A.b1, B.b1));
      root.setProperty("--bg2", L(A.b2, B.b2));
      root.setProperty("--fg", L(A.fg, B.fg));
      root.setProperty("--accent", L(A.ac, B.ac));
      root.setProperty("--card-a", (A.ca + (B.ca - A.ca) * t).toFixed(2));
      for (let k = 0; k < 3; k++) root.setProperty(`--h${k + 1}`, L(A.h[k], B.h[k]));
      const night = sm(stops[2], stops[3], p);
      root.setProperty("--night", night.toFixed(3));

      // sun to moon along an arc
      if (orb.current) {
        const oc = mix(hex("#ffd34e"), hex("#f1ecff"), night);
        orb.current.style.transform = `translate(${((6 + 78 * p) * innerWidth) / 100}px,${((60 - 48 * Math.sin(Math.PI * p)) * innerHeight) / 100}px)`;
        orb.current.style.background = rgb(oc);
        orb.current.style.boxShadow = `0 0 ${60 + 40 * (1 - night)}px ${24 + 10 * (1 - night)}px rgba(${oc.join(",")},.45)`;
        orb.current.style.setProperty("--moon", night.toFixed(2));
      }
      // hills at three depths
      [40, 95, 170].forEach((sp, k) => {
        const h = hills.current[k];
        if (h) h.style.transform = `translateX(${-p * sp}vw)`;
      });

      // particles and night stars
      const dpr = devicePixelRatio;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, innerWidth, innerHeight);
      if (!reduce) {
        const wB = 1 - sm(stops[1], stops[2], p),
          wN = night,
          wL = Math.max(0, 1 - wB - wN);
        if (night > 0.02)
          for (const s of stars) {
            g.globalAlpha = Math.max(0, night * (0.45 + 0.55 * Math.sin(now * 0.002 + s.ph)));
            g.fillStyle = "#fff";
            g.beginPath();
            g.arc(s.x * innerWidth, s.y * innerHeight - vel * 0.2 * s.r, s.r, 0, 6.28);
            g.fill();
          }
        if (parts.length < (wN > 0.5 ? 42 : 64) && Math.random() < 0.35) spawn(wB * (1 - wN), wL);
        for (const q of parts) {
          q.a += 0.012 * dt;
          q.rot += q.vr * dt;
          q.y += q.vy * dt * 1.4 - vel * q.z * 0.5;
          q.x += Math.sin(q.a) * 0.5 * q.z;
          g.save();
          g.translate(q.x, q.y);
          g.rotate(q.rot);
          if (q.k === "bubble") {
            g.strokeStyle = "#fff";
            g.lineWidth = 1.5;
            g.fillStyle = q.c;
            g.beginPath();
            g.arc(0, 0, q.s, 0, 6.28);
            g.globalAlpha = 0.25;
            g.fill();
            g.globalAlpha = 0.8;
            g.stroke();
            g.fillStyle = "#fff";
            g.beginPath();
            g.arc(-q.s * 0.3, -q.s * 0.3, q.s * 0.18, 0, 6.28);
            g.fill();
          } else if (q.k === "confetti") {
            g.globalAlpha = 0.85;
            g.fillStyle = q.c;
            g.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
          } else if (q.k === "heart") {
            g.globalAlpha = 0.8;
            g.fillStyle = q.c;
            heart(0, 0, q.s);
          } else if (q.k === "petal") {
            g.globalAlpha = 0.8;
            g.fillStyle = q.c;
            g.beginPath();
            g.ellipse(0, 0, q.s, q.s * 0.5, 0, 0, 6.28);
            g.fill();
          } else {
            q.life = (q.life ?? 0) + dt;
            const tw = 0.5 + 0.5 * Math.sin(q.life * 0.05 + q.a);
            g.globalAlpha = 0.35 + 0.65 * tw;
            g.shadowColor = "#ffe9a3";
            g.shadowBlur = 14;
            g.fillStyle = q.c;
            g.beginPath();
            g.arc(0, 0, q.s, 0, 6.28);
            g.fill();
          }
          g.restore();
        }
        parts = parts.filter((q) => q.y > -60 && q.y < innerHeight + 60 && q.x > -40 && q.x < innerWidth + 40);
        g.globalAlpha = 1;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
    };
  }, [path]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div ref={orb} className="world-orb absolute h-24 w-24 rounded-full" />
      {HILLS.map((d, k) => (
        <svg
          key={k}
          ref={(el) => {
            hills.current[k] = el;
          }}
          viewBox="0 0 1000 200"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-[300vw]"
          style={{ height: ["42vh", "32vh", "22vh"][k] }}
        >
          <path d={d} fill={`var(--h${k + 1})`} />
        </svg>
      ))}
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
