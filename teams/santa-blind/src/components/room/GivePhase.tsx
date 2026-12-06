"use client";

import { useEffect, useRef, useState } from "react";
import { api, errorMessage, isApiError } from "@/lib/client";
import { GIFT_LOW_CONFIDENCE_MESSAGE } from "@/lib/config";
import type { PoolGiftView, PoolSlot, RoomView } from "@/lib/types";
import { GiftEmoji } from "../GiftEmoji";
import { Countdown } from "./Countdown";
import { PlayerList } from "./PlayerList";

/** How long after the last change picks are saved. */
const DRAFT_SAVE_DELAY_MS = 400;

type SaveState = "idle" | "saving" | "saved" | "error";
/** recipientId → giftId */
type Picks = Record<string, string>;

/** A gift as the reveal shows it: emoji, wish text, and a "no guarantees" badge for guesses. */
export function PoolGift({ gift }: { gift: PoolGiftView }) {
  return (
    <GiftEmoji
      match={{ emoji: gift.emoji, confident: gift.confident, message: gift.confident ? null : GIFT_LOW_CONFIDENCE_MESSAGE }}
      text={gift.text}
      variant="chip"
      noteStyle="tag"
    />
  );
}

/** "🧦" or, when the same emoji appears more than once, "🧦 2". */
export function slotLabel(slot: PoolSlot): string {
  return slot.n ? `${slot.emoji} ${slot.n}` : slot.emoji;
}

/** A Phase 2 gift: just the emoji (and its number among identical ones). The wish text stays hidden. */
function Slot({ slot }: { slot: PoolSlot }) {
  return (
    <span className="slot" role="img" aria-label={slot.n ? `Gift ${slot.emoji} number ${slot.n}` : `Gift ${slot.emoji}`}>
      <span className="slot-emoji">{slot.emoji}</span>
      {slot.n && <span className="slot-n">{slot.n}</span>}
    </span>
  );
}

/**
 * Phase 2: every player has a copy of the gift pool (everyone's wishes but their
 * own) and gives each other player the gift they think that player wished for.
 * The pool is listed beside the players (above them on phones) with what's left.
 */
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
  const giftById = new Map(view.pool.map((g) => [g.id, g]));
  // Start from what the server has, so a refreshed or reopened page keeps the picks.
  const [picks, setPicks] = useState<Picks>(() =>
    Object.fromEntries(Object.entries(view.myPicks).map(([to, p]) => [to, p.giftId])),
  );
  const [editing, setEditing] = useState(!view.players.find((p) => p.id === view.youId)?.done);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const placed = others.filter((p) => picks[p.id]).length;
  const doneCount = view.players.filter((p) => p.done).length;

  useEffect(() => () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
  }, []);

  async function save(next: Picks, done: boolean) {
    setSaveState("saving");
    setError(null);
    try {
      await api(`/api/rooms/${view.code}/picks`, { picks: next, done });
      setSaveState("saved");
      return true;
    } catch (err) {
      setSaveState("error");
      setError(errorMessage(err));
      if (isApiError(err) && err.error === "phase_over") onChanged();
      return false;
    }
  }

  const holderOf = (giftId: string) => Object.keys(picks).find((to) => picks[to] === giftId);

  /** Sends `giftId` to `to` (or takes it back when `to` is empty). A gift already there swaps places. */
  function send(giftId: string, to: string) {
    const next = { ...picks };
    const from = holderOf(giftId);
    const displaced = to ? next[to] : undefined;
    if (from) delete next[from];
    if (to) {
      next[to] = giftId;
      if (from && displaced) next[from] = displaced;
    }
    setPicks(next);
    if (draftTimer.current) clearTimeout(draftTimer.current);
    draftTimer.current = setTimeout(() => save(next, false), DRAFT_SAVE_DELAY_MS);
  }

  /** Takes back the gift `to` currently has. */
  function unassign(to: string) {
    const giftId = picks[to];
    if (giftId) send(giftId, "");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (draftTimer.current) clearTimeout(draftTimer.current);
    if (await save(picks, true)) {
      setEditing(false);
      onChanged();
    }
  }

  async function edit() {
    setEditing(true);
    // Un-mark Done right away so the others see you're still choosing.
    await save(picks, false);
    onChanged();
  }

  const holderName = (giftId: string) => {
    const to = holderOf(giftId);
    return to ? others.find((p) => p.id === to)?.name : undefined;
  };

  return (
    <div className="give-layout">
      {/* Available gifts: right-hand column on wide screens, above the players on phones. */}
      <aside className="card pool-panel" aria-label="Available gifts">
        <h2>
          Available gifts{" "}
          <span className="count">
            {view.pool.length - placed} of {view.pool.length}
          </span>
        </h2>
        <ul className="players pool-list">
          {view.pool.map((g) => {
            const to = holderName(g.id);
            return (
              <li key={g.id} className={to ? "sent" : ""}>
                <Slot slot={g} />
                <span className="pool-status">{to ? `→ ${to}` : "available"}</span>
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="stack give-main">
        <section className="card">
          <div className="phase-head">
            <span className="phase-label">Phase 2 · Who wished for what?</span>
            {view.remainingMs !== null && <Countdown remainingMs={view.remainingMs} paused={view.paused} />}
          </div>
          {view.paused && <p className="banner">The host is away, so the timer is paused.</p>}

          {editing ? (
            <form onSubmit={submit} className="stack">
              <p className="muted">
                Each emoji is someone&apos;s wish. Give each player the one you think they wished for.{" "}
                <strong>
                  {placed} of {others.length}
                </strong>{" "}
                sent.
              </p>
              <ul className="players assign">
                {others.map((p) => (
                  <li key={p.id}>
                    <span className="name">{p.name}</span>
                    <select
                      className="send-to"
                      value={picks[p.id] ?? ""}
                      onChange={(e) => (e.target.value ? send(e.target.value, p.id) : unassign(p.id))}
                      aria-label={`Gift for ${p.name}`}
                    >
                      <option value="">Choose a gift…</option>
                      {view.pool.map((g) => {
                        const elsewhere = holderOf(g.id) && holderOf(g.id) !== p.id ? holderName(g.id) : null;
                        return (
                          <option key={g.id} value={g.id}>
                            {slotLabel(g)}
                            {elsewhere ? ` (now with ${elsewhere})` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </li>
                ))}
              </ul>
              <p className="muted small">
                Picking a gift another player has moves it over (they get yours, if you had one). Nobody sees your guesses until the reveal.{" "}
                {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved." : ""}
              </p>
              {error && <p className="error">{error}</p>}
              <button className="btn primary big" disabled={placed < others.length || saveState === "saving"}>
                Done
              </button>
            </form>
          ) : (
            <div className="stack">
              <p className="muted center">Your guesses are in</p>
              <ul className="players gift-list">
                {others.map((p) => {
                  const gift = giftById.get(picks[p.id]);
                  return (
                    <li key={p.id}>
                      <span className="name">{p.name}</span>
                      {gift && <Slot slot={gift} />}
                    </li>
                  );
                })}
              </ul>
              <button className="btn ghost small" onClick={edit}>
                Edit
              </button>
              <p className="muted small center">You can change them until the phase ends.</p>
            </div>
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
                "End this phase now? Gifts already sent count; the rest are placed at random (🎲) and don't score.",
              ) && onEndPhase()
            }
          >
            End phase now
          </button>
        )}
      </div>
    </div>
  );
}
