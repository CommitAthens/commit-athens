"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/hatch", label: "Baptism" },
  { href: "/match", label: "Wedding" },
  { href: "/dispatch", label: "Send-off" },
];

// Respect Mode is off the screen at the frontend owner's request; the state and setRespect stay in lib/state.
export function Header() {
  const path = usePathname();

  return (
    <header className="sticky top-3 z-30 mb-6 flex items-center justify-between gap-4 pt-3">
      {/* a plain link: the home page is the static showcase, so leave the app with a full load */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="chunky flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent)] font-display text-lg font-extrabold text-white">Π</span>
        <span className="wordmark text-xl leading-none text-ink">Polychronis</span>
      </a>

      <nav aria-label="Ceremonies" className="chunky flex items-center gap-1 rounded-full p-1.5">
        {NAV.map((n) => {
          const on = path === n.href;
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on ? "page" : undefined}
              className={`rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${on ? "bg-ink" : "opacity-75 hover:opacity-100"} ${on ? "" : "hidden sm:inline-block"}`}
            >
              {n.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
