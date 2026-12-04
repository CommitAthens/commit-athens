"use client";

import type { RevealEntry, RevealView, RoomView } from "@/lib/types";
import { GiftEmoji } from "../GiftEmoji";
import { PoolGift } from "./GivePhase";

/**
 * After Phase 2: everyone's screen shows one player at a time (their wish and the
 * gift each other player sent them, ✅ when right) and the host taps Next. The
 * last step shows the scoreboard, everyone's results, and the host's Restart.
 */
export function RevealPhase({
  view,
  busy,
  onStep,
  onRestart,
}: {
  view: RoomView;
  busy: boolean;
  onStep: (index: number) => void;
  onRestart: () => void;
}) {
  const reveal = view.reveal;
  if (!reveal) return null;
  const { index, total, entries } = reveal;
  const summary = index >= total;

  if (summary) {
    return (
      <>
        <section className="card center">
          <span className="phase-label">Results</span>
          <h2>🎉 Who got what</h2>
          <p className="muted small">
            A player scores a point for each gift given to the person who wished for it.
          </p>
        </section>
        <Scoreboard reveal={reveal} youId={view.youId} />
        <GiftTable view={view} reveal={reveal} />
        {view.youAreHost && (
          <div className="reveal-controls">
            <button className="btn ghost" disabled={busy} onClick={() => onStep(index - 1)}>
              Back
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                confirm("Restart? Everyone goes back to the lobby; wishes and scores are cleared.") && onRestart()
              }
            >
              Restart
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <section className="card center">
        <span className="phase-label">{`Reveal · ${index + 1} of ${total}`}</span>
        <h2>🎁 Who wished for what?</h2>
      </section>

      <RevealCard key={entries[index].playerId} entry={entries[index]} youId={view.youId} animate />

      {view.youAreHost ? (
        <div className="reveal-controls">
          <button className="btn ghost" disabled={busy || index === 0} onClick={() => onStep(index - 1)}>
            Back
          </button>
          <button className="btn primary" disabled={busy} onClick={() => onStep(index + 1)}>
            {index + 1 === total ? "Show results" : "Next"}
          </button>
        </div>
      ) : (
        <p className="muted center small">The host moves the reveal along.</p>
      )}
    </>
  );
}

function Scoreboard({ reveal, youId }: { reveal: RevealView; youId: string }) {
  const scores = reveal.scores ?? [];
  const nobody = scores.every((p) => p.points === 0);
  return (
    <section className="card">
      <h2>Points</h2>
      <ol className="players scoreboard">
        {scores.map((p) => (
          <li key={p.playerId} className={p.winner ? "winner" : undefined}>
            <span className="name">
              {p.winner && <span aria-label="Winner">🏆 </span>}
              {p.name}
            </span>
            {p.playerId === youId && <span className="tag you">you</span>}
            <span className="points">
              {p.points} {p.points === 1 ? "point" : "points"}
            </span>
          </li>
        ))}
      </ol>
      {nobody && <p className="muted small center">Nobody guessed a wish this time.</p>}
    </section>
  );
}

/**
 * Every gift: each row is what one player received (with their wish), each column
 * one player who gave gifts. ✅ (and a green cell) when it was the recipient's wish,
 * 🎲 when the game placed it. The bottom row is each giver's points.
 */
function GiftTable({ view, reveal }: { view: RoomView; reveal: RevealView }) {
  const players = view.players;
  const youId = view.youId;
  const scores = new Map((reveal.scores ?? []).map((s) => [s.playerId, s]));
  return (
    <section className="card">
      <h2>Everyone&apos;s gifts</h2>
      <p className="muted small">
        Each row is what one player received. ✅ was their wish · 🎲 placed by the game.
        {players.length > 3 && " Swipe the table sideways to see every giver."}
      </p>
      <div className="results-scroll" tabIndex={0} role="region" aria-label="Gifts table">
        <table className="results">
          <thead>
            <tr>
              <th scope="col" className="corner muted small">
                <span>From →</span>
                <span>To ↓</span>
              </th>
              {players.map((g) => (
                <th scope="col" key={g.id} className={g.id === youId ? "you" : undefined}>
                  {g.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reveal.entries.map((r) => {
              const byGiver = new Map(r.guesses.map((g) => [g.fromId, g]));
              return (
                <tr key={r.playerId} className={r.playerId === youId ? "you" : undefined}>
                  <th scope="row">
                    <span className="row-name">{r.name}</span>
                    <span className="row-wish">
                      {r.wishAutoFilled ? (
                        "no wish"
                      ) : (
                        <>
                          wished <span aria-hidden>{r.wish.emoji} </span>
                          {r.wish.text}
                        </>
                      )}
                    </span>
                  </th>
                  {players.map((g) => {
                    if (g.id === r.playerId) {
                      return <td key={g.id} className="self" aria-label="Nobody gives to themselves" />;
                    }
                    const cell = byGiver.get(g.id);
                    if (!cell) {
                      return (
                        <td key={g.id} className="muted">
                          —
                        </td>
                      );
                    }
                    return (
                      <td key={g.id} className={cell.correct ? "hit" : undefined}>
                        <GiftEmoji
                          match={{ emoji: cell.gift.emoji, confident: cell.gift.confident, message: null }}
                          text={cell.gift.text}
                          variant="chip"
                        />
                        {(cell.correct || cell.autoPicked) && (
                          <span className="marks" aria-label={cell.correct ? "Their wish" : "Placed by the game"}>
                            {cell.correct ? "✅" : "🎲"}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Points</th>
              {players.map((g) => (
                <td key={g.id} className={scores.get(g.id)?.winner ? "winner" : undefined}>
                  {scores.get(g.id)?.points ?? 0}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function RevealCard({ entry, youId, animate = false }: { entry: RevealEntry; youId: string; animate?: boolean }) {
  const isYou = entry.playerId === youId;
  const right = entry.guesses.filter((g) => g.correct).length;
  return (
    <section className={`card${animate ? " reveal-in" : ""}`}>
      <div className="center stack">
        {entry.wishAutoFilled ? (
          <p className="wish">{isYou ? "You" : entry.name} didn&apos;t make a wish 🤐</p>
        ) : (
          <>
            <p className="muted">{isYou ? "You wished for" : `${entry.name} wished for`}</p>
            <p className="wish">
              {entry.wish.emoji} “{entry.wish.text}”
            </p>
          </>
        )}
        <p className="muted">
          {right === 0 ? "Nobody guessed it." : `${right} of ${entry.guesses.length} guessed it.`}
        </p>
      </div>
      <ul className="players gift-list">
        {entry.guesses.map((g) => (
          <li key={g.fromId}>
            <span className="name">{g.fromId === youId ? "You" : g.fromName}</span>
            {g.autoPicked && <span className="tag">🎲 auto-picked</span>}
            <PoolGift gift={g.gift} />
            <span className="verdict" aria-label={g.correct ? "Right" : "Wrong"}>
              {g.correct ? "✅" : "❌"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
