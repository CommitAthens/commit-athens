"use client";

import type { Results, RoomView } from "@/lib/types";
import { GiftEmoji } from "../GiftEmoji";

/**
 * The final page, the same for everyone: points per giver, then a table of every gift.
 * Each row is what one player received (with their wish); each column is one giver.
 */
export function DonePhase({ view }: { view: RoomView }) {
  const results = view.results;
  if (!results) return null;
  return (
    <>
      <section className="card center">
        <span className="phase-label">Results</span>
        <h2>🎉 Who got what</h2>
        <p className="muted small">
          A giver scores a point for each gift that matches what the other player wished for.
        </p>
      </section>
      <Scoreboard results={results} youId={view.youId} />
      <GiftTable results={results} youId={view.youId} />
    </>
  );
}

function Scoreboard({ results, youId }: { results: Results; youId: string }) {
  const ranked = [...results.players].sort((a, b) => b.points - a.points);
  const nobody = ranked.every((p) => p.points === 0);
  return (
    <section className="card">
      <h2>Points</h2>
      <ol className="players scoreboard">
        {ranked.map((p) => (
          <li key={p.id} className={p.winner ? "winner" : undefined}>
            <span className="name">
              {p.winner && <span aria-label="Winner">🏆 </span>}
              {p.name}
            </span>
            {p.id === youId && <span className="tag you">you</span>}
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

function GiftTable({ results, youId }: { results: Results; youId: string }) {
  const { players } = results;
  const gift = (from: string, to: string) => results.gifts.find((g) => g.from === from && g.to === to);
  return (
    <section className="card">
      <h2>Everyone&apos;s gifts</h2>
      <p className="muted small">
        Each row is what one player received. ✅ matches their wish · 🎲 picked by the game.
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
            {players.map((r) => (
              <tr key={r.id} className={r.id === youId ? "you" : undefined}>
                <th scope="row">
                  <span className="row-name">{r.name}</span>
                  <span className="row-wish">
                    {r.wish ? (
                      <>
                        wished {r.wish.emoji && <span aria-hidden>{r.wish.emoji} </span>}
                        {r.wish.text}
                      </>
                    ) : (
                      "no wish"
                    )}
                  </span>
                </th>
                {players.map((g) => {
                  if (g.id === r.id) return <td key={g.id} className="self" aria-label="Nobody gives to themselves" />;
                  const cell = gift(g.id, r.id);
                  if (!cell) {
                    return (
                      <td key={g.id} className="muted">
                        —
                      </td>
                    );
                  }
                  return (
                    <td key={g.id} className={cell.correct ? "hit" : undefined}>
                      <GiftEmoji match={{ emoji: cell.emoji, confident: cell.confident, message: null }} text={cell.text} variant="chip" />
                      {(cell.correct || cell.autoPicked) && (
                        <span className="marks" aria-label={cell.correct ? "Matches the wish" : "Picked by the game"}>
                          {cell.correct ? "✅" : "🎲"}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Points</th>
              {players.map((g) => (
                <td key={g.id} className={g.winner ? "winner" : undefined}>
                  {g.points}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
