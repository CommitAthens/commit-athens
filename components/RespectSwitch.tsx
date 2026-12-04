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
      aria-label="Respect Mode"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 rounded-full px-2 py-1 text-sm text-ink-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-dispatch-deep"
    >
      <span aria-hidden="true">Respect</span>
      <span
        aria-hidden="true"
        className={`relative inline-block h-6 w-11 rounded-full transition-colors ${
          checked ? "bg-dispatch" : "bg-paper-deep"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}
