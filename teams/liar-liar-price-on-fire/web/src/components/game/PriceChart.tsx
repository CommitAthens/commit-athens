import { useEffect, useMemo, useRef, useState } from "react";
import { price } from "@/game/money";
import type { Currency, TurnPublic } from "@/game/types";

interface Props {
  turns: TurnPublic[];
  openingAsk: number;
  currency: Currency;
  height: number;
  /** Highlighted turn index (replay). */
  selected?: number | null;
  onSelect?: (index: number) => void;
  /** Revealed on the receipt only. */
  floor?: number | null;
  dealUnit?: number | null;
  compact?: boolean;
}

const PAD = { l: 52, r: 14, t: 14, b: 26 };

function niceStep(range: number, count: number): number {
  const raw = range / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}

export function PriceChart({ turns, openingAsk, currency, height, selected, onSelect, floor, dealUnit, compact }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(200, el.clientWidth)));
    ro.observe(el);
    setWidth(Math.max(200, el.clientWidth));
    return () => ro.disconnect();
  }, []);

  const points = useMemo(() => {
    const list = turns.length ? turns : [];
    return list.map((t) => ({ i: t.index, ask: t.askUnit, offer: t.offerUnit, turn: t }));
  }, [turns]);

  const values = [openingAsk, ...points.map((p) => p.ask), ...points.flatMap((p) => (p.offer != null ? [p.offer] : []))];
  if (floor != null) values.push(floor);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < openingAsk * 0.1) lo = Math.max(0, hi - openingAsk * 0.1);
  const step = niceStep(hi - lo, compact ? 3 : 5);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  if (hi === lo) hi = lo + step;

  const maxI = Math.max(2, points.length ? points[points.length - 1]!.i : 0);
  const iw = width - PAD.l - PAD.r;
  const ih = height - PAD.t - PAD.b;
  const X = (i: number) => PAD.l + (i / maxI) * iw;
  const Y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * ih;

  let path = "";
  points.forEach((p, k) => {
    if (k === 0) path += `M${X(p.i)},${Y(p.ask)}`;
    else path += `H${X(p.i)}V${Y(p.ask)}`;
  });

  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);
  const xTicks = maxI <= 8 ? Array.from({ length: maxI + 1 }, (_, i) => i) : Array.from({ length: 5 }, (_, k) => Math.round((k * maxI) / 4));

  const focus = hover ?? selected ?? null;
  const fp = focus != null ? points.find((p) => p.i === focus) : null;

  const pick = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect();
    const x = clientX - rect.left;
    let best: number | null = null;
    let d = Infinity;
    for (const p of points) {
      const dd = Math.abs(X(p.i) - x);
      if (dd < d) {
        d = dd;
        best = p.i;
      }
    }
    return best;
  };

  const short = (v: number) => price(v, currency).replace(/\.00$/, "");

  return (
    <div ref={box} className="relative w-full select-none" style={{ height }}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Price chart: ${points.map((p) => short(p.ask)).join(", ")}`}
        className={onSelect ? "cursor-pointer" : undefined}
        onPointerMove={(e) => e.pointerType === "mouse" && setHover(pick(e.clientX))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          const i = pick(e.clientX);
          if (i != null) onSelect?.(i);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={width - PAD.r} y1={Y(t)} y2={Y(t)} stroke="#2d3238" strokeDasharray="2 4" />
            <text x={PAD.l - 8} y={Y(t) + 4} textAnchor="end" className="fill-mute font-mono text-[11px]">
              {short(t)}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={X(i)} y={height - 8} textAnchor="middle" className="fill-mute font-mono text-[11px]">
            {i}
          </text>
        ))}
        {floor != null && (
          <g>
            <line x1={PAD.l} x2={width - PAD.r} y1={Y(floor)} y2={Y(floor)} stroke="#e0a84b" strokeOpacity={0.45} strokeDasharray="6 4" />
            <text x={width - PAD.r} y={Y(floor) - 5} textAnchor="end" className="fill-brass font-mono text-[10px]">
              FLOOR {short(floor)}
            </text>
          </g>
        )}
        {fp && <line x1={X(fp.i)} x2={X(fp.i)} y1={PAD.t} y2={PAD.t + ih} stroke="#8b9199" strokeOpacity={0.4} />}
        <path d={path} fill="none" stroke="#e0a84b" strokeWidth={2} strokeLinejoin="round" />
        {points.map((p) =>
          p.offer != null ? (
            <g key={`o${p.i}`}>
              <line x1={X(p.i)} x2={X(p.i)} y1={Y(p.ask)} y2={Y(p.offer)} stroke="#ece9e2" strokeOpacity={0.12} />
              <circle cx={X(p.i)} cy={Y(p.offer)} r={4} fill="#121416" stroke="#ece9e2" strokeWidth={1.5} />
            </g>
          ) : null,
        )}
        {points.map((p) => (
          <circle
            key={`a${p.i}`}
            cx={X(p.i)}
            cy={Y(p.ask)}
            r={focus === p.i ? 6.5 : 4.5}
            fill={focus === p.i ? "#121416" : "#e0a84b"}
            stroke="#e0a84b"
            strokeWidth={2}
          />
        ))}
        {dealUnit != null && points.length > 0 && (
          <g>
            <rect x={X(points[points.length - 1]!.i) - 92} y={Y(dealUnit) - 34} width={88} height={22} rx={4} fill="#e0a84b" />
            <text x={X(points[points.length - 1]!.i) - 48} y={Y(dealUnit) - 19} textAnchor="middle" className="fill-ink font-mono text-[11px] font-semibold">
              DEAL {short(dealUnit)}
            </text>
          </g>
        )}
      </svg>
      {fp && hover != null && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-line bg-raised px-3 py-2 font-mono text-[12px] shadow-lg"
          style={{ left: Math.min(width - 190, Math.max(0, X(fp.i) - 90)), top: Math.max(0, Y(fp.ask) + 12) }}
        >
          <div className="text-bone">
            Turn {fp.i} · Vendor · {price(fp.ask, currency)}
          </div>
          {fp.offer != null && <div className="text-mute">You · {price(fp.offer, currency)}</div>}
        </div>
      )}
    </div>
  );
}
