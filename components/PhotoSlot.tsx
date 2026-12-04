"use client";

import { useEffect, useId, useState } from "react";

type Props = {
  label: string;
  fill: string;
  size?: "sm" | "lg";
  disabled?: boolean;
  onPhoto?: (url: string | null) => void;
};

/** A photo you pick stays in the browser: it is shown from an object URL and never uploaded. */
export function PhotoSlot({ label, fill, size = "sm", disabled, onPhoto }: Props) {
  const id = useId();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  return (
    <label htmlFor={id} className="group flex cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-l)] focus-within:outline focus-within:outline-[2.5px] focus-within:outline-offset-[3px] focus-within:outline-dispatch-deep">
      <span
        className={`chunky relative grid place-items-center overflow-hidden rounded-[var(--radius-l)] ${fill} ${size === "lg" ? "h-36 w-36" : "h-28 w-28"}`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center text-ink">
            <span className="font-display text-5xl leading-none" aria-hidden="true">{label.replace(/^(Pappou|Baby) /, "").charAt(0)}</span>
            <span className="hud mt-1 text-ink-soft">add photo</span>
          </span>
        )}
      </span>
      <span className="text-center text-sm font-medium text-ink">{label}</span>
      <input
        id={id}
        type="file"
        accept="image/*"
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const next = f ? URL.createObjectURL(f) : null;
          setUrl(next);
          onPhoto?.(next);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}
