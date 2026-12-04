/** The night behind the app: two slow pastel glows and a quiet field of stars. */
const STARS = Array.from({ length: 40 }, (_, k) => ({
  x: (k * 61) % 100,
  y: (k * 37 + (k % 7) * 11) % 100,
  s: k % 9 === 0 ? 2 : 1,
  d: 3 + (k % 5) * 0.8,
  delay: (k % 10) * 0.5,
}));

const AURAS = [
  { c: "var(--color-dispatch)", x: "-25%", y: "-30%", s: "80vmax", dur: 30 },
  { c: "var(--color-match)", x: "45%", y: "-20%", s: "60vmax", dur: 36 },
];

export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {AURAS.map((a, k) => (
        <span
          key={k}
          className="absolute block rounded-full"
          style={{
            left: a.x,
            top: a.y,
            width: a.s,
            height: a.s,
            background: `radial-gradient(circle, ${a.c} 0%, transparent 60%)`,
            opacity: 0.12,
            animation: `aurora ${a.dur}s ease-in-out ${-k * 9}s infinite alternate`,
          }}
        />
      ))}
      {STARS.map((s, k) => (
        <span
          key={k}
          className="absolute block rounded-full bg-cream"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: 0.6, animation: `twinkle ${s.d}s ease-in-out ${s.delay}s infinite` }}
        />
      ))}
    </div>
  );
}
