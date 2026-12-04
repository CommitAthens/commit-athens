"use client";

import Link from "next/link";
import { useAppState } from "@/components/app-state";

export function Header() {
  const { state, dispatch } = useAppState();

  return (
    <header className="border-b border-stone-200">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-5">
        <Link href="/" className="font-serif text-xl">Polychronis</Link>
        <button
          type="button"
          role="switch"
          aria-checked={state.respectMode}
          onClick={() => dispatch({ type: "toggleRespect" })}
          className="group flex cursor-pointer items-center gap-2 rounded-full text-sm font-medium"
        >
          Respect Mode
          <span
            aria-hidden="true"
            className="flex h-6 w-10 items-center rounded-full bg-stone-200 px-1 group-aria-checked:bg-dispatch"
          >
            <span className="size-4 rounded-full bg-stone-600 group-aria-checked:translate-x-4" />
          </span>
        </button>
      </div>
    </header>
  );
}
