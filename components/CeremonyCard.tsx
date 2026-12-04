import Link from "next/link";
import type { Ceremony } from "@/types";
import { CEREMONY_COLORS, CEREMONY_COPY } from "./theme";

type Props = {
  ceremony: Ceremony;
  respectMode?: boolean;
};

export function CeremonyCard({ ceremony, respectMode = false }: Props) {
  const copy = CEREMONY_COPY[ceremony];
  return (
    <Link
      href={copy.href}
      data-ceremony={ceremony}
      style={{ backgroundColor: CEREMONY_COLORS[ceremony] }}
      className="block rounded-3xl p-5 shadow-sm transition-transform active:scale-[0.98]"
    >
      <span className="block font-serif text-xl text-slate-800">{copy.title}</span>
      <span className="mt-1 block text-sm text-slate-600">
        {respectMode ? copy.respectTagline : copy.tagline}
      </span>
    </Link>
  );
}
