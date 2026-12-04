"use client";

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
};

export function RespectSwitch({ checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex cursor-pointer items-center gap-2 rounded-full py-1 text-sm font-medium text-ink"
    >
      Respect Mode
      <span
        aria-hidden="true"
        className={`chunky relative h-7 w-12 rounded-full ${checked ? "bg-dispatch" : "bg-paper-deep"}`}
      >
        <span
          className="absolute left-1 top-1 h-4 w-4 rounded-full bg-ink"
          style={{ transform: checked ? "translateX(1.25rem)" : "translateX(0)", transition: "transform var(--dur-short) var(--ease-pop)" }}
        />
      </span>
    </button>
  );
}
