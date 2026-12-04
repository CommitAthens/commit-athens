import { Captions, RotateCcw, Settings2, Volume2, VolumeX, Wind } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Prefs } from "@/game/history";
import { cx } from "./util";

interface Props {
  prefs: Prefs;
  onChange: (p: Prefs) => void;
  onReplay: () => void;
  canReplay: boolean;
}

export function Settings({ prefs, onChange, onReplay, canReplay }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative flex items-center gap-1">
      <IconBtn label="Replay the vendor's last line" onClick={onReplay} disabled={!canReplay}>
        <RotateCcw className="size-4" />
      </IconBtn>
      <IconBtn label={prefs.muted ? "Unmute vendor" : "Mute vendor"} onClick={() => onChange({ ...prefs, muted: !prefs.muted })}>
        {prefs.muted ? <VolumeX className="size-4 text-up" /> : <Volume2 className="size-4" />}
      </IconBtn>
      <IconBtn label="Settings" onClick={() => setOpen((o) => !o)} pressed={open}>
        <Settings2 className="size-4" />
      </IconBtn>
      {open && (
        <div className="animate-rise absolute top-11 right-0 z-40 w-72 rounded-md border border-line bg-panel p-4 shadow-2xl" role="dialog" aria-label="Settings">
          <div className="label-mono mb-3">Sound and display</div>
          <label className="mb-4 block">
            <span className="mb-1.5 flex items-center justify-between text-[14px]">
              Vendor volume <span className="tnum text-mute">{Math.round(prefs.volume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.volume}
              onChange={(e) => onChange({ ...prefs, volume: Number(e.target.value), muted: false })}
              className="w-full accent-[#e0a84b]"
            />
          </label>
          <Toggle icon={<VolumeX className="size-4" />} label="Mute" on={prefs.muted} set={(v) => onChange({ ...prefs, muted: v })} />
          <Toggle icon={<Captions className="size-4" />} label="Subtitles" on={prefs.subtitles} set={(v) => onChange({ ...prefs, subtitles: v })} />
          <Toggle icon={<Wind className="size-4" />} label="Reduced motion" on={prefs.calm} set={(v) => onChange({ ...prefs, calm: v })} />
          <p className="mt-3 text-[12px] leading-snug text-mute">Camera and voice measurements stay in your browser. Recordings are sent only to be turned into text.</p>
        </div>
      )}
    </div>
  );
}

function IconBtn({ label, onClick, children, disabled, pressed }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cx("grid size-9 place-items-center rounded-md border border-line bg-panel/80 text-bone hover:bg-raised disabled:opacity-40", pressed && "bg-raised")}
    >
      {children}
    </button>
  );
}

function Toggle({ icon, label, on, set }: { icon: ReactNode; label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex w-full items-center gap-3 rounded-md px-1 py-2 text-left text-[14px] hover:bg-raised">
      <span className="text-mute">{icon}</span>
      <span className="flex-1">{label}</span>
      <span className={cx("relative h-5 w-9 rounded-full border border-line transition-colors", on ? "bg-brass" : "bg-raised")}>
        <span className={cx("absolute top-0.5 size-3.5 rounded-full bg-bone transition-transform", on ? "translate-x-[18px]" : "translate-x-0.5")} />
      </span>
    </button>
  );
}
