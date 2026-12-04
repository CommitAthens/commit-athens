"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, isApiError } from "@/lib/client";
import { WISH_MAX } from "@/lib/config";
import { graphemeLength, truncateGraphemes } from "@/lib/text";
import type { RoomView } from "@/lib/types";
import { Countdown } from "./Countdown";
import { PlayerList } from "./PlayerList";

/** How long after the last keystroke a draft is saved. */
const DRAFT_SAVE_DELAY_MS = 600;

type SaveState = "idle" | "saving" | "saved" | "error";

/** Phase 1: each player privately writes a gift they'd want. */
export function WishPhase({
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
  // Start from what the server has, so a refreshed or reopened page keeps the draft.
  const [text, setText] = useState(view.myWish?.text ?? "");
  const [editing, setEditing] = useState(!view.myWish?.done);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const doneCount = view.players.filter((p) => p.done).length;
  const len = graphemeLength(text.trim());

  useEffect(() => () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
  }, []);

  async function save(next: string, done: boolean) {
    setSaveState("saving");
    setError(null);
    try {
      await api(`/api/rooms/${view.code}/wish`, { text: next, done });
      setSaveState("saved");
      return true;
    } catch (err) {
      setSaveState("error");
      setError(errorMessage(err));
      if (isApiError(err) && err.error === "phase_over") onChanged();
      return false;
    }
  }

  function onType(value: string) {
    const next = truncateGraphemes(value, WISH_MAX);
    setText(next);
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => save(next, false), DRAFT_SAVE_DELAY_MS);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (draftTimer.current) clearTimeout(draftTimer.current);
    if (await save(text, true)) {
      setEditing(false);
      onChanged();
    }
  }

  async function edit() {
    setEditing(true);
    // Un-mark Done right away so the others see you're still writing.
    await save(text, false);
    onChanged();
  }

  return (
    <>
      <section className="card">
        <div className="phase-head">
          <span className="phase-label">Phase 1 · Wish</span>
          {view.remainingMs !== null && <Countdown remainingMs={view.remainingMs} paused={view.paused} />}
        </div>
        {view.paused && <p className="banner">The host is away, so the timer is paused.</p>}

        {editing ? (
          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>
                What gift would you want? <em className={len >= WISH_MAX ? "over" : ""}>{len}/{WISH_MAX}</em>
              </span>
              <input
                value={text}
                onChange={(e) => onType(e.target.value)}
                placeholder="e.g. a cozy blanket"
                autoComplete="off"
                autoFocus
                enterKeyHint="done"
              />
            </label>
            <p className="muted small">
              Only you can see this.{" "}
              {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved." : ""}
            </p>
            {error && <p className="error">{error}</p>}
            <button className="btn primary big" disabled={!text.trim() || saveState === "saving"}>
              Done
            </button>
          </form>
        ) : (
          <div className="stack center">
            <p className="muted">Your wish is in</p>
            <p className="wish">“{text}”</p>
            <button className="btn ghost small" onClick={edit}>
              Edit
            </button>
            <p className="muted small">You can change it until the phase ends.</p>
          </div>
        )}
      </section>

      <section className="card">
        <h2>
          Done <span className="count">{doneCount} of {view.players.length}</span>
        </h2>
        <PlayerList view={view} showDone />
      </section>

      {view.youAreHost && (
        <button
          className="btn ghost"
          disabled={busy}
          onClick={() =>
            confirm(
              "End the wish phase now? Anyone still writing keeps what they've typed; empty wishes become 🤐.",
            ) && onEndPhase()
          }
        >
          End phase now
        </button>
      )}
    </>
  );
}
