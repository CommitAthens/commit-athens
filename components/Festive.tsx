// December, quietly: a little snow, a string of pastel lights, and a hat for Polychronis.

const FLAKES = Array.from({ length: 18 }, (_, k) => ({
  left: (k * 37) % 100,
  size: 4 + (k % 3) * 2,
  dur: 14 + ((k * 7) % 12),
  delay: -((k * 5) % 20),
  drift: (k % 2 ? 1 : -1) * (12 + (k % 4) * 6),
}));

export function Snow() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden motion-reduce:hidden">
      {FLAKES.map((f, k) => (
        <span
          key={k}
          className="absolute -top-4 block rounded-full bg-cream opacity-80"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              "--drift": `${f.drift}px`,
              animation: `snow ${f.dur}s linear ${f.delay}s infinite`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

const BULBS = ["bg-hatch", "bg-match", "bg-gold", "bg-dispatch"];

export function FairyLights() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-2 flex h-4 justify-between px-3">
      <svg className="absolute inset-x-0 top-0 h-3 w-full" viewBox="0 0 100 10" preserveAspectRatio="none">
        <path d="M0 1 Q 12.5 9 25 1 T 50 1 T 75 1 T 100 1" fill="none" stroke="var(--color-ink-faint)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: 12 }, (_, k) => (
        <span
          key={k}
          className={`relative block h-2.5 w-2 rounded-full border border-ink ${BULBS[k % 4]}`}
          style={{ top: `${Math.round(Math.abs(Math.sin((k / 11) * Math.PI * 4)) * 6)}px`, animation: `twinkle ${1.6 + (k % 3) * 0.5}s ease-in-out ${k * 0.2}s infinite` }}
        />
      ))}
    </div>
  );
}

export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 24" aria-hidden="true" className={`pointer-events-none absolute ${className}`}>
      <path d="M4 18 C 8 6, 18 1, 26 6 C 22 7, 20 11, 22 18 Z" fill="var(--color-match-deep)" stroke="var(--color-ink)" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="2" y="16" width="22" height="6" rx="3" fill="var(--color-white)" stroke="var(--color-ink)" strokeWidth="1.5" />
      <circle cx="27" cy="7" r="3.2" fill="var(--color-white)" stroke="var(--color-ink)" strokeWidth="1.5" />
    </svg>
  );
}
