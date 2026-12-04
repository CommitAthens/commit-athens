"use client";

import { RespectSwitch } from "./RespectSwitch";

type Props = {
  respectMode: boolean;
  onToggleRespect: (next: boolean) => void;
};

export function Header({ respectMode, onToggleRespect }: Props) {
  return (
    <header className="flex items-center justify-between px-4 py-3">
      <h1 className="font-serif text-2xl tracking-wide text-slate-800">Polychronis</h1>
      <RespectSwitch checked={respectMode} onChange={onToggleRespect} />
    </header>
  );
}
