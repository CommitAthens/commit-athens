"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FairyLights, SantaHat } from "@/components/Festive";

const NAV = [
  { href: "/hatch", label: "Baptism" },
  { href: "/match", label: "Wedding" },
  { href: "/dispatch", label: "Send-off" },
];

// Respect Mode is off the screen at the frontend owner's request; the state and setRespect stay in lib/state.
export function Header() {
  const path = usePathname();

  return (
    <header className="sticky top-0 z-30 -mx-4 mb-6 border-b border-edge bg-paper/95 px-4 py-3 sm:-mx-6 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-2.5 rounded-full">
          <span className="relative grid h-9 w-9 place-items-center rounded-full border border-edge font-display text-lg text-ink">
            Π
            <SantaHat className="-right-2 -top-3.5 h-4 w-6 rotate-12" />
          </span>
          <span className="wordmark text-[1.65rem] leading-none text-ink">Polychronis</span>
        </Link>

        <div className="flex items-center gap-3">
        <nav aria-label="Ceremonies" className="flex items-center gap-1">
          {NAV.map((n) => {
            const on = path === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-sm transition-colors ${on ? "bg-ink text-paper" : "hidden text-ink-soft hover:text-ink sm:inline-block"}`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        </div>
      </div>
      <FairyLights />
    </header>
  );
}
