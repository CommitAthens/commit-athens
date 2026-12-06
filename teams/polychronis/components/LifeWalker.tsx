"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { lifeProgress } from "./World";

/**
 * The timeline (from the showcase mock): one person walks down the left edge as you scroll, and grows
 * up on the way, newborn to 86. Stations for the three ceremonies light up as the walker reaches them.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c: number[]) => `rgb(${c.join(",")})`;

const AGE_AT = [0, 1, 30, 80, 86];
// [age, legH, torsoH, headR, bodyW]
const BODY = [[0, 12, 30, 23, 30], [1, 20, 34, 22, 32], [6, 44, 44, 21, 34], [14, 66, 56, 20, 38], [22, 80, 62, 20, 40], [60, 80, 62, 20, 42], [80, 74, 60, 20, 42], [90, 68, 58, 20, 42]];
// [age, shirt, hair]
const LOOK: [number, string, string][] = [[0, "#9fd4ff", "#caa27a"], [1, "#8fd0ff", "#b78d63"], [6, "#ffd166", "#8a5f3c"], [14, "#7bd389", "#6b4a32"], [22, "#ff8fb1", "#5a3b2e"], [30, "#3b4a7a", "#5a3b2e"], [50, "#5d6a9a", "#5a3b2e"], [65, "#8a86b8", "#9c9c9c"], [80, "#a995e6", "#f1f1f1"], [90, "#a995e6", "#fafafa"]];

function interp(age: number) {
  let i = 0;
  while (i < BODY.length - 2 && age > BODY[i + 1][0]) i++;
  const a = BODY[i], b = BODY[i + 1], t = clamp((age - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
}
function look(age: number): [string, string] {
  let i = 0;
  while (i < LOOK.length - 2 && age > LOOK[i + 1][0]) i++;
  const a = LOOK[i], b = LOOK[i + 1], t = clamp((age - a[0]) / (b[0] - a[0]));
  return [rgb(mix(hex(a[1]), hex(b[1]), t)), rgb(mix(hex(a[2]), hex(b[2]), t))];
}

const STATIONS = [
  { id: "hatch", label: "Baptism" },
  { id: "match", label: "Wedding" },
  { id: "dispatch", label: "Booked" },
];

export function LifeWalker() {
  const path = usePathname();
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = box.current!;
    const $ = (id: string) => el.querySelector<SVGElement | HTMLElement>(`#lw-${id}`)!;
    const S = (id: string, o: Record<string, string | number>) => {
      const e = $(id);
      for (const k in o) e.setAttribute(k, String(o[k]));
    };
    const draw = (age: number) => {
      const [legH, torsoH, headR, bw] = interp(age);
      const [shirt, hair] = look(age);
      const lw = bw * 0.4;
      S("legL1", { x: -bw * 0.46, y: -legH, width: lw, height: legH });
      S("legL2", { x: -bw * 0.46 - 2, y: -6, width: lw + 5, height: 6 });
      S("legR1", { x: bw * 0.06, y: -legH, width: lw, height: legH });
      S("legR2", { x: bw * 0.06 - 1, y: -6, width: lw + 5, height: 6 });
      $("torso").setAttribute("transform", `translate(0,${-legH + 5}) rotate(${(sm(55, 88, age) * 13).toFixed(1)})`);
      S("body", { x: -bw / 2, y: -torsoH, width: bw, height: torsoH, fill: shirt, rx: bw * 0.32 });
      const aw = bw * 0.22, ah = torsoH * 0.82;
      for (const [id, sx] of [["armL", -1], ["armR", 1]] as const) {
        const x = sx < 0 ? -bw / 2 - aw + 3 : bw / 2 - 3;
        S(id, { x, y: -torsoH + 7, width: aw, height: ah, fill: shirt });
        S("hand" + id.slice(3), { cx: x + aw / 2, cy: -torsoH + 7 + ah, r: aw * 0.62 });
      }
      S("tie", { transform: `translate(0,${-torsoH + 9})`, opacity: (sm(18, 26, age) * (1 - sm(34, 44, age))).toFixed(2) });
      S("veil", { transform: `translate(0,${-torsoH - headR * 0.72})`, opacity: (sm(26, 29, age) * (1 - sm(32, 36, age))).toFixed(2) });
      S("head", { transform: `translate(0,${-torsoH - headR * 0.72}) scale(${(headR / 20).toFixed(3)})` });
      S("hair", { fill: hair, opacity: (age < 2 ? 0.55 : 1 - sm(62, 92, age) * 0.55).toFixed(2) });
      S("wrinkles", { opacity: sm(40, 80, age).toFixed(2) });
      S("glasses", { opacity: sm(48, 60, age).toFixed(2) });
      S("cane", { opacity: sm(66, 78, age).toFixed(2), transform: `translate(${bw / 2 - 34},0)` });
      $("age").textContent = age < 1 ? "newborn" : age < 2 ? "1 year" : `age ${Math.round(age)}`;
    };

    let raf = 0, lastY = scrollY, walkT = 0;
    const frame = (now: number) => {
      const { p, stops } = lifeProgress(path);
      if (Math.abs(scrollY - lastY) > 0.4) walkT = now;
      lastY = scrollY;
      el.classList.toggle("walking", now - walkT < 180);
      let i = 0;
      while (i < 3 && p > stops[i + 1]) i++;
      const age = AGE_AT[i] + (AGE_AT[i + 1] - AGE_AT[i]) * clamp((p - stops[i]) / (stops[i + 1] - stops[i] || 1));
      el.style.setProperty("--p", p.toFixed(4));
      STATIONS.forEach((s, k) => {
        const st = el.querySelector<HTMLElement>(`[data-for="${s.id}"]`);
        if (!st) return;
        st.style.top = `${6 + 88 * stops[k + 1]}vh`;
        st.classList.toggle("on", Math.abs(p - stops[k + 1]) < 0.1);
      });
      draw(age);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [path]);

  return (
    <nav ref={box} aria-label="Life timeline" className="life-walker">
      <div className="lw-rail" aria-hidden="true" />
      <div className="lw-fill" aria-hidden="true" />
      <div className="lw-walker" id="lw-walker" aria-hidden="true">
        <svg viewBox="-50 -200 100 200">
          <ellipse cx="0" cy="0" rx="26" ry="4.5" fill="rgba(0,0,0,.2)" />
          <g className="lw-bob">
            <g id="lw-cane" opacity="0">
              <path d="M30 -2V-60" stroke="#8a5a3b" strokeWidth="4" strokeLinecap="round" />
              <path d="M30 -60q0 -9 -9 -6" stroke="#8a5a3b" strokeWidth="4" fill="none" strokeLinecap="round" />
            </g>
            <g className="lw-limb lw-legL"><rect id="lw-legL1" rx="5" fill="#6f86c9" /><rect id="lw-legL2" rx="3" fill="#5a4a6a" /></g>
            <g className="lw-limb lw-legR"><rect id="lw-legR1" rx="5" fill="#6f86c9" /><rect id="lw-legR2" rx="3" fill="#5a4a6a" /></g>
            <g id="lw-torso">
              <rect id="lw-body" rx="14" fill="#9fd4ff" />
              <g id="lw-tie" opacity="0"><path d="M0 0L-9 -5V5zM0 0L9 -5V5z" fill="#e0245e" /><circle r="2.5" fill="#b3123f" /></g>
              <g className="lw-limb lw-armL"><rect id="lw-armL" rx="5" fill="#9fd4ff" /><circle id="lw-handL" fill="#ffd9bf" /></g>
              <g className="lw-limb lw-armR"><rect id="lw-armR" rx="5" fill="#9fd4ff" /><circle id="lw-handR" fill="#ffd9bf" /></g>
              <g id="lw-veil" opacity="0"><path d="M-22 -12C-30 10 -26 34 -18 46L18 46C26 34 30 10 22 -12Z" fill="#fff" opacity=".75" /></g>
              <g id="lw-head">
                <circle cx="-20" cy="3" r="4.2" fill="#ffd9bf" />
                <circle cx="20" cy="3" r="4.2" fill="#ffd9bf" />
                <circle r="20" fill="#ffd9bf" />
                <path id="lw-hair" d="M-21 -2A21 21 0 0 1 21 -2Q15 -12 0 -8Q-15 -12 -21 -2Z" fill="#6b4a32" />
                <circle cx="-11" cy="8" r="3.6" fill="#ff9ec4" opacity=".45" />
                <circle cx="11" cy="8" r="3.6" fill="#ff9ec4" opacity=".45" />
                <circle cx="-7" cy="2" r="2.6" fill="#2b3a55" />
                <circle cx="7" cy="2" r="2.6" fill="#2b3a55" />
                <circle cx="-6.2" cy="1.2" r=".9" fill="#fff" />
                <circle cx="7.8" cy="1.2" r=".9" fill="#fff" />
                <path d="M-6 10Q0 16 6 10" stroke="#b5453b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                <g id="lw-wrinkles" opacity="0" stroke="rgba(60,40,40,.35)" strokeWidth="1.2" fill="none" strokeLinecap="round">
                  <path d="M-10 -9q10 -3 20 0" />
                  <path d="M-17 5l-3 2M-17 8l-3 0M17 5l3 2M17 8l3 0" />
                </g>
                <g id="lw-glasses" opacity="0" stroke="#5a4a6a" strokeWidth="1.8" fill="rgba(255,255,255,.15)">
                  <circle cx="-7" cy="2" r="6.2" />
                  <circle cx="7" cy="2" r="6.2" />
                  <path d="M-1 2h2" />
                </g>
              </g>
            </g>
          </g>
        </svg>
        <div className="lw-age" id="lw-age">newborn</div>
      </div>

      <a className="lw-station" data-for="hatch" href="#hatch" aria-label="Jump to the baptism">
        <svg viewBox="0 0 100 100" className="lw-bobA">
          <circle cx="50" cy="56" r="30" fill="#ffd9bf" />
          <path d="M20 48a30 26 0 0 1 60 0z" fill="#8fd0ff" />
          <circle cx="50" cy="20" r="7" fill="#ff9ec4" />
          <circle cx="39" cy="58" r="4.5" fill="#2b3a55" />
          <circle cx="61" cy="58" r="4.5" fill="#2b3a55" />
          <circle cx="37.5" cy="56.5" r="1.4" fill="#fff" />
          <circle cx="59.5" cy="56.5" r="1.4" fill="#fff" />
          <path d="M42 70q8 8 16 0" stroke="#2b3a55" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="30" cy="68" r="5" fill="#ffb3c7" opacity=".7" />
          <circle cx="70" cy="68" r="5" fill="#ffb3c7" opacity=".7" />
        </svg>
        <span>Baptism</span>
      </a>
      <a className="lw-station" data-for="match" href="#match" aria-label="Jump to the wedding">
        <svg viewBox="0 0 100 100" className="lw-tap">
          <path d="M26 90c0-30 10-44 24-44s24 14 24 44z" fill="#fff" />
          <path d="M50 8c-22 0-30 22-30 44 10-6 20-8 30-8s20 2 30 8c0-22-8-44-30-44z" fill="#f7d6e0" opacity=".9" />
          <circle cx="50" cy="36" r="17" fill="#ffd9bf" />
          <path d="M33 34c4-14 30-14 34 0-8-4-26-4-34 0z" fill="#5a3b2e" />
          <circle cx="44" cy="38" r="2.6" fill="#2b3a55" />
          <circle cx="57" cy="38" r="2.6" fill="#2b3a55" />
          <path d="M45 45q5 4 10 0" stroke="#d6336c" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx="72" cy="66" r="9" fill="#ff6f9c" />
          <circle cx="66" cy="62" r="6" fill="#ff9ec4" />
          <path d="M72 74v14" stroke="#4caf50" strokeWidth="3" />
        </svg>
        <span>Waiting…</span>
      </a>
      <a className="lw-station" data-for="dispatch" href="#dispatch" aria-label="Jump to the send-off">
        <svg viewBox="0 0 100 100" className="lw-wob">
          <path d="M34 8h32l22 24-14 62H26L12 32z" fill="#b9a6e8" />
          <path d="M34 8h32l22 24H12z" fill="#d9ccf2" />
          <rect x="36" y="46" width="28" height="9" rx="4" fill="#fff" opacity=".8" />
          <circle cx="50" cy="26" r="4" fill="#ff9ec4" />
          <circle cx="41" cy="22" r="3" fill="#ffd166" />
          <circle cx="59" cy="22" r="3" fill="#8fd0ff" />
          <rect x="62" y="66" width="30" height="20" rx="5" fill="#fff9f2" />
          <text x="77" y="80" fontSize="9" textAnchor="middle" fill="#2b3a55" fontFamily="sans-serif" fontWeight="800">TBD</text>
        </svg>
        <span>Booked</span>
      </a>
    </nav>
  );
}
