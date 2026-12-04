/**
 * The nave behind the app: a colonnade of pointed arches and a rose window, drawn in hairline,
 * lit from below by a few slow candle glows. Quiet enough to read over, gothic enough to notice.
 */
const ARCHES = 7;

function lancet(x: number, w: number, top: number, base: number): string {
  // a pointed (equilateral) arch: two arcs meeting at the apex
  const r = w;
  return `M ${x} ${base} L ${x} ${top + w * 0.86} A ${r} ${r} 0 0 1 ${x + w / 2} ${top} A ${r} ${r} 0 0 1 ${x + w} ${top + w * 0.86} L ${x + w} ${base}`;
}

function rose(cx: number, cy: number, r: number): string {
  let d = `M ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy}`;
  const ri = r * 0.38;
  d += ` M ${cx + ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx - ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx + ri} ${cy}`;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const x0 = Math.round((cx + Math.cos(a) * ri) * 10) / 10, y0 = Math.round((cy + Math.sin(a) * ri) * 10) / 10;
    const x1 = Math.round((cx + Math.cos(a) * r) * 10) / 10, y1 = Math.round((cy + Math.sin(a) * r) * 10) / 10;
    d += ` M ${x0} ${y0} L ${x1} ${y1}`;
    const pc = Math.round((cx + Math.cos(a + Math.PI / 12) * r * 0.72) * 10) / 10, pcy = Math.round((cy + Math.sin(a + Math.PI / 12) * r * 0.72) * 10) / 10;
    const pr = Math.round(r * 0.14 * 10) / 10;
    d += ` M ${pc + pr} ${pcy} A ${pr} ${pr} 0 1 0 ${pc - pr} ${pcy} A ${pr} ${pr} 0 1 0 ${pc + pr} ${pcy}`;
  }
  return d;
}

const NAVE = Array.from({ length: ARCHES }, (_, k) => {
  const w = 1000 / ARCHES;
  const x = k * w;
  return [lancet(x + 14, w - 28, 360, 1000), lancet(x + w * 0.3, w * 0.4, 520, 1000)].join(" ");
}).join(" ");

const CANDLES = [
  { x: "12%", c: "var(--color-gold)", d: 5.2 },
  { x: "50%", c: "var(--color-match)", d: 6.4 },
  { x: "86%", c: "var(--color-gold)", d: 4.6 },
];

export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* the vault's own dusk: lighter at the top, as if the windows still held a little light */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(120% 70% at 50% -10%, var(--color-paper-deep) 0%, transparent 60%)" }} />

      <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d={NAVE} fill="none" stroke="var(--color-dispatch)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.13" />
        <path d={rose(820, 150, 110)} fill="none" stroke="var(--color-match)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.16" className="anim-spin origin-[820px_150px]" style={{ transformBox: "view-box", transformOrigin: "820px 150px", animationDuration: "240s" }} />
      </svg>

      {CANDLES.map((c, k) => (
        <span
          key={k}
          className="absolute bottom-[-18vmax] block h-[46vmax] w-[46vmax] -translate-x-1/2 rounded-full"
          style={{ left: c.x, background: `radial-gradient(circle, ${c.c} 0%, transparent 62%)`, opacity: 0.1, animation: `candle ${c.d}s ease-in-out ${k * 0.8}s infinite` }}
        />
      ))}
    </div>
  );
}
