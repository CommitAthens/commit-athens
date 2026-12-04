"use client";

import { useState } from "react";
import { TIMER_OPTIONS_SECONDS } from "@/lib/config";
import { formatClock } from "@/lib/text";
import type { RoomView } from "@/lib/types";
import { JoinQr } from "./JoinQr";
import { PlayerList } from "./PlayerList";

export function Lobby({
  view,
  busy,
  onStart,
  onRemove,
  onSettings,
}: {
  view: RoomView;
  busy: boolean;
  onStart: () => void;
  onRemove: (playerId: string) => void;
  onSettings: (settings: { timerEnabled: boolean; phaseSeconds?: number }) => void;
}) {
  const missing = Math.max(0, view.minPlayers - view.players.length);
  return (
    <>
      <InviteCard code={view.code} />
      <section className="card">
        <h2>
          Players <span className="count">{view.players.length}</span>
        </h2>
        <PlayerList view={view} onRemove={view.youAreHost ? onRemove : undefined} />
      </section>
      <TimerCard view={view} busy={busy} onSettings={onSettings} />
      {view.youAreHost ? (
        <section className="card">
          <p className="muted">
            {missing > 0
              ? `Waiting for at least ${missing} more ${missing === 1 ? "player" : "players"}.`
              : "Start once everybody is in. Nobody can join after the game starts."}
          </p>
          <button className="btn primary big" onClick={onStart} disabled={!view.canStart || busy}>
            Start game
          </button>
        </section>
      ) : (
        <p className="muted center">Waiting for the host to start the game…</p>
      )}
    </>
  );
}

function TimerCard({
  view,
  busy,
  onSettings,
}: {
  view: RoomView;
  busy: boolean;
  onSettings: (settings: { timerEnabled: boolean; phaseSeconds?: number }) => void;
}) {
  const { timerEnabled, phaseSeconds } = view.settings;
  if (!view.youAreHost) {
    return (
      <p className="muted center">
        {timerEnabled ? `⏱ ${formatClock(phaseSeconds * 1000)} for each phase` : "No timer this game"}
      </p>
    );
  }
  return (
    <section className="card">
      <h2>Timer</h2>
      <div className="segmented" role="radiogroup" aria-label="Time for each phase">
        <button
          role="radio"
          aria-checked={!timerEnabled}
          className={!timerEnabled ? "on" : ""}
          disabled={busy}
          onClick={() => onSettings({ timerEnabled: false })}
        >
          Off
        </button>
        {TIMER_OPTIONS_SECONDS.map((s) => {
          const on = timerEnabled && phaseSeconds === s;
          return (
            <button
              key={s}
              role="radio"
              aria-checked={on}
              className={on ? "on" : ""}
              disabled={busy}
              onClick={() => onSettings({ timerEnabled: true, phaseSeconds: s })}
            >
              {s / 60} min
            </button>
          );
        })}
      </div>
      <p className="muted small">
        {timerEnabled
          ? "Time for each phase. When it runs out, the game moves on."
          : "Each phase ends when everybody is done, or when you end it."}
      </p>
    </section>
  );
}

function InviteCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/room/${code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Santa Blind", text: `Join my Santa Blind room: ${code}`, url });
        return;
      } catch {
        // Cancelled or unsupported: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked; the code on screen is enough.
    }
  }

  return (
    <section className="card center">
      <p className="muted">Scan to join</p>
      <JoinQr code={code} />
      <p className="muted">or enter the code</p>
      <p className="room-code" aria-label={`Room code ${code.split("").join(" ")}`}>
        {code}
      </p>
      <button className="btn ghost small" onClick={share}>
        {copied ? "Link copied ✓" : "Share invite link"}
      </button>
    </section>
  );
}
