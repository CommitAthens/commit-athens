/** The night sky behind the app: three slow pastel auroras, a field of stars, and the promise in faint type. */
const ROWS = [
  { word: "Many years", dur: 90, dir: 1, size: "text-[8rem]", tone: "text-dispatch" },
  { word: "Hatch  Match  Dispatch", dur: 120, dir: -1, size: "text-[5rem]", tone: "text-match" },
  { word: "Long live you", dur: 100, dir: 1, size: "text-[9rem]", tone: "text-hatch" },
];

const STARS = Array.from({ length: 60 }, (_, k) => ({
  x: (k * 61) % 100,
  y: (k * 37 + (k % 7) * 11) % 100,
  s: k % 9 === 0 ? 3 : k % 3 === 0 ? 2 : 1,
  d: 2 + (k % 5) * 0.7,
  delay: (k % 10) * 0.4,
}));

const AURAS = [
  { c: "var(--color-dispatch)", x: "-20%", y: "-10%", s: "70vmax", dur: 26 },
  { c: "var(--color-match)", x: "40%", y: "30%", s: "60vmax", dur: 32 },
  { c: "var(--color-hatch)", x: "-10%", y: "65%", s: "65vmax", dur: 38 },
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
            background: `radial-gradient(circle, ${a.c} 0%, transparent 62%)`,
            opacity: 0.16,
            animation: `aurora ${a.dur}s ease-in-out ${-k * 7}s infinite alternate`,
          }}
        />
      ))}
      {STARS.map((s, k) => (
        <span
          key={k}
          className="absolute block rounded-full bg-cream"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animation: `twinkle ${s.d}s ease-in-out ${s.delay}s infinite` }}
        />
      ))}
      <div className="absolute inset-0 flex flex-col justify-around opacity-[0.07]">
        {ROWS.map((r, k) => (
          <div key={k} className="flex whitespace-pre">
            <div
              className={`flex shrink-0 gap-16 pr-16 font-display leading-none ${r.size} ${r.tone}`}
              style={{ animation: `${r.dir > 0 ? "drift-l" : "drift-r"} ${r.dur}s linear infinite` }}
            >
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i}>{r.word}</span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
