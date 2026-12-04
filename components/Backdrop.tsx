/** The nave behind the app: pointed arches and a rose window in hairline, still. Nothing moves, nothing glows. */
const ARCHES = 7;

function lancet(x: number, w: number, top: number, base: number): string {
  return `M ${x} ${base} L ${x} ${top + w * 0.86} A ${w} ${w} 0 0 1 ${x + w / 2} ${top} A ${w} ${w} 0 0 1 ${x + w} ${top + w * 0.86} L ${x + w} ${base}`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function rose(cx: number, cy: number, r: number): string {
  let d = `M ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy}`;
  const ri = r * 0.38;
  d += ` M ${cx + ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx - ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx + ri} ${cy}`;
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    d += ` M ${r1(cx + Math.cos(a) * ri)} ${r1(cy + Math.sin(a) * ri)} L ${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`;
  }
  return d;
}

const NAVE = Array.from({ length: ARCHES }, (_, k) => {
  const w = 1000 / ARCHES;
  const x = k * w;
  return [lancet(x + 14, w - 28, 360, 1000), lancet(x + w * 0.3, w * 0.4, 520, 1000)].join(" ");
}).join(" ");

export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d={NAVE} fill="none" stroke="var(--color-cream)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.05" />
        <path d={rose(820, 150, 110)} fill="none" stroke="var(--color-cream)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.06" />
      </svg>
    </div>
  );
}
