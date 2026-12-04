"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, isApiError } from "@/lib/client";
import { GIFT_MAX } from "@/lib/config";
import { truncateGraphemes } from "@/lib/text";
import type { RoomView } from "@/lib/types";
import { GiftField } from "../GiftField";
import { Countdown } from "./Countdown";
import { GiftList } from "./GiftList";
import { PlayerList } from "./PlayerList";

/** How long after the last keystroke drafts are saved. */
const DRAFT_SAVE_DELAY_MS = 600;

type SaveState = "idle" | "saving" | "saved" | "error";

/** Phase 2: each player types a gift for every other player; each one becomes an emoji. */
export function GivePhase({
  view,
  onChanged,
  onEndPhase,
  busy,
}: {
  view: RoomView;
  onChanged: () => void;
  onEndPhase: () => void;
  busy: boolean;
}) {
  const others = view.players.filter((p) => p.id !== view.youId);
  // Start from what the server has, so a refreshed or reopened page keeps the drafts.
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(others.map((p) => [p.id, view.myGifts[p.id]?.text ?? ""])),
  );
  const [editing, setEditing] = useState(!view.players.find((p) => p.id === view.youId)?.done);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const unsaved = useRef<Record<string, string>>({});
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filled = others.filter((p) => texts[p.id]?.trim()).length;
  const doneCount = view.players.filter((p) => p.done).length;
  const wish = view.myWish;

  useEffect(() => () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
  }, []);

  async function save(gifts: Record<string, string>, done: boolean) {
    setSaveState("saving");
    setError(null);
    try {
      await api(`/api/rooms/${view.code}/gifts`, { gifts, done });
      setSaveState("saved");
      return true;
    } catch (err) {
      setSaveState("error");
      setError(errorMessage(err));
      if (isApiError(err) && err.error === "phase_over") onChanged();
      return false;
    }
  }

  function onType(playerId: string, value: string) {
    const next = truncateGraphemes(value, GIFT_MAX);
    setTexts((t) => ({ ...t, [playerId]: next }));
    unsaved.current[playerId] = next;
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => {
      const drafts = unsaved.current;
      unsaved.current = {};
      save(drafts, false);
    }, DRAFT_SAVE_DELAY_MS);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (draftTimer.current) clearTimeout(draftTimer.current);
    unsaved.current = {};
    if (await save(texts, true)) {
      setEditing(false);
      onChanged();
    }
  }

  async function edit() {
    setEditing(true);
    // Un-mark Done right away so the others see you're still choosing.
    await save({}, false);
    onChanged();
  }

  return (
    <>
      <section className="card">
        <div className="phase-head">
          <span className="phase-label">Phase 2 · Give</span>
          {view.remainingMs !== null && <Countdown remainingMs={view.remainingMs} paused={view.paused} />}
        </div>
        {view.paused && <p className="banner">The host is away, so the timer is paused.</p>}

        {editing ? (
          <form onSubmit={submit} className="stack">
            <p className="muted">
              Type a gift for each player. It turns into an emoji.{" "}
              <strong>
                {filled} of {others.length}
              </strong>{" "}
              done.
            </p>
            {others.map((p) => (
              <GiftField
                key={p.id}
                label={p.name}
                value={texts[p.id] ?? ""}
                onChange={(v) => onType(p.id, v)}
                placeholder="e.g. socks"
                compact
              />
            ))}
            <p className="muted small">
              Nobody sees what you give yet.{" "}
              {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved." : ""}
            </p>
            {error && <p className="error">{error}</p>}
            <button className="btn primary big" disabled={filled < others.length || saveState === "saving"}>
              Done
            </button>
          </form>
        ) : (
          <div className="stack">
            <p className="muted center">Your gifts are in</p>
            <GiftList view={view} />
            <button className="btn ghost small" onClick={edit}>
              Edit
            </button>
            <p className="muted small center">You can change them until the phase ends.</p>
          </div>
        )}
        {wish && (
          <p className="muted small center">
            Your wish: “{wish.text}”
          </p>
        )}
      </section>

      <section className="card">
        <h2>
          Done <span className="count">{doneCount} of {view.players.length}</span>
        </h2>
        <PlayerList view={view} showDone pendingLabel="Still choosing" />
      </section>

      {view.youAreHost && (
        <button
          className="btn ghost"
          disabled={busy}
          onClick={() =>
            confirm(
              "End the give phase now? Gifts already typed count; missing ones are picked at random (🎲).",
            ) && onEndPhase()
          }
        >
          End phase now
        </button>
      )}
    </>
  );
}
