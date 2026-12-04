type P = { className?: string };

export function PlaneIcon({ className = "h-8 w-8" }: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${className} fill-ink`}>
      <path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0v5l-8 5v2l8-2.5v5.5l-2 1.5V22l3.5-1 3.5 1v-1.5l-2-1.5V13l8 2.5Z" />
    </svg>
  );
}

export function HeartIcon({ className = "h-7 w-7" }: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${className} fill-ink`}>
      <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.2 0 3.6 1.2 4.4 2.5.8-1.3 2.2-2.5 4.4-2.5 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21Z" />
    </svg>
  );
}

export function CrossIcon({ className = "h-6 w-6" }: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${className} stroke-ink`} fill="none" strokeWidth="3" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function StarIcon({ className = "h-5 w-5" }: P) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${className} fill-gold`}>
      <path d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.3l6.6-.8L12 2.5Z" />
    </svg>
  );
}
