import { CheckCircle2, X, XCircle } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { price, pct1 } from "@/game/money";
import type { RoundPublic } from "@/game/types";
import { cueParts, moodOf } from "@/game/voice";
import { PriceChart } from "./PriceChart";
import { cx, marketOf, symbolFor } from "./util";
import { findItem } from "@/game/catalog";

interface Props {
  round: RoundPublic;
  onClose: () => void;
  onPlayAgain?: () => void;
  onChangeItem?: () => void;
  onChangeMarket?: () => void;
  /** Opened from history: no replay actions besides closing. */
  readOnly?: boolean;
}

export function Receipt({ round, onClose, onPlayAgain, onChangeItem, onChangeMarket, readOnly }: Props) {
  const r = round.receipt!;
  const market = marketOf(round.marketId);
  const item = findItem(round.itemId)?.item;
  const cur = market.currency;
  const spoken = round.turns.filter((t) => t.index > 0);
  const firstOffer = round.turns.find((t) => t.offerUnit != null)?.index ?? spoken[0]?.index ?? 0;
  const [sel, setSel] = useState<number>(firstOffer);
  const turn = round.turns.find((t) => t.index === sel) ?? round.turns[0]!;
  const prev = round.turns.find((t) => t.index === sel - 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setSel((s) => Math.min(round.turns.length - 1, s + 1));
      if (e.key === "ArrowLeft") setSel((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, round.turns.length]);

  const pathLine = useMemo(() => {
    const seq: number[] = [];
    for (const t of round.turns) if (seq[seq.length - 1] !== t.askUnit) seq.push(t.askUnit);
    if (r.dealUnit != null && seq[seq.length - 1] !== r.dealUnit) seq.push(r.dealUnit);
    const s = seq.map((v) => price(v, cur).replace(/\.00$/, ""));
    return s.length > 6 ? [...s.slice(0, 2), "…", ...s.slice(-3)].join(" → ") : s.join(" → ");
  }, [round.turns, r.dealUnit, cur]);

  const cues = cueParts(turn.cues);
  const mood = turn.cues ? moodOf(turn.cues) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
      <div className="animate-rise thin-scroll max-h-[100dvh] w-full max-w-[1120px] overflow-y-auto rounded-t-md border border-line bg-panel sm:max-h-[94dvh] sm:rounded-md">
        <header className="flex items-start gap-4 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
          {r.deal ? <CheckCircle2 className="mt-1 size-8 shrink-0 text-down" /> : <XCircle className="mt-1 size-8 shrink-0 text-up" />}
          <div className="min-w-0 flex-1">
            <h2 id="receipt-title" className="tnum text-2xl font-semibold tracking-tight sm:text-3xl">
              {r.deal ? "DEAL CLOSED" : "NO DEAL"}
            </h2>
            <div className="tnum text-[15px] text-bone">{symbolFor(market.id, item?.name ?? "")}</div>
            <div className="mt-0.5 text-sm text-mute">
              {market.name} · {item?.name} · {spoken.length} {spoken.length === 1 ? "turn" : "turns"}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close receipt" className="rounded-md p-2 text-mute hover:bg-raised hover:text-bone">
            <X className="size-5" />
          </button>
        </header>

        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="px-5 py-5 sm:px-7">
            <div className="grid gap-5 md:grid-cols-[200px_minmax(0,1fr)]">
              <div className="md:border-r md:border-line md:pr-5">
                <div className="tnum text-[72px] leading-none font-semibold">{r.deal ? r.score : "–"}</div>
                <div className="mt-2 text-[13px] font-semibold tracking-wide">BARGAINING SCORE / 100</div>
                {r.deal && r.dealUnit != null && (
                  <div className="tnum mt-2 text-[12px] text-mute">
                    100 × ({fmtN(r.openingAsk)} − {fmtN(r.dealUnit)}) / ({fmtN(r.openingAsk)} − {fmtN(r.minUnit)})
                  </div>
                )}
                <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-line bg-raised px-2 py-1">
                  <span className="tnum text-brass">{r.grade}</span>
                  <span className="text-[12px] text-mute">grade</span>
                </div>
                <p className="mt-3 text-[13px] leading-snug text-mute">{r.verdict}</p>
              </div>
              <div className="min-w-0">
                <div className="tnum text-[15px] font-semibold">{pathLine}</div>
                <div className="mb-1 text-[12px] text-mute">Tap a point to replay the turn</div>
                <PriceChart
                  turns={round.turns}
                  openingAsk={r.openingAsk}
                  currency={cur}
                  height={190}
                  selected={sel}
                  onSelect={setSel}
                  floor={r.minUnit}
                  dealUnit={r.dealUnit}
                />
              </div>
            </div>

            <dl className="tnum mt-5 divide-y divide-line border-y border-line text-[15px]">
              <Row k="Opening ask" v={price(r.openingAsk, cur)} />
              <Row k="Agreed price" v={r.dealUnit != null ? price(r.dealUnit, cur) : "—"} />
              <Row k="Quantity" v={String(r.qty)} />
              <Row k="Total" v={r.total != null ? price(r.total, cur) : "—"} />
              <Row
                k="Saved"
                v={
                  r.deal ? (
                    <span className="text-down">
                      ▼ {price(r.savedUnit * r.qty, cur)} · {pct1(r.savedPct)}
                    </span>
                  ) : (
                    "—"
                  )
                }
              />
              <Row k="Vendor's floor (revealed)" v={price(r.minUnit, cur)} hi />
              {r.deal && r.leftOnTable > 0 && <Row k="Left on the table" v={<span className="text-up">{price(r.leftOnTable * r.qty, cur)}</span>} />}
            </dl>
          </div>

          <aside className="border-t border-line px-5 py-5 sm:px-7 lg:border-t-0 lg:border-l" aria-live="polite">
            <div className="tnum text-[15px] font-semibold">
              TURN {turn.index} · {price(prev?.askUnit ?? r.openingAsk, cur)} → {price(turn.askUnit, cur)}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {round.turns.map((t) => (
                <button
                  key={t.index}
                  type="button"
                  onClick={() => setSel(t.index)}
                  aria-label={`Replay turn ${t.index}`}
                  aria-pressed={t.index === sel}
                  className={cx(
                    "tnum h-7 min-w-7 rounded-[4px] border px-1.5 text-[12px]",
                    t.index === sel ? "border-brass bg-brass text-ink" : "border-line text-mute hover:text-bone",
                  )}
                >
                  {t.index}
                </button>
              ))}
            </div>
            <Block tag="YOU">{turn.playerText ?? <span className="text-mute">(Opening pitch: nothing said yet.)</span>}</Block>
            <Block tag="CUES">
              {cues.length ? (
                <>
                  {cues.map(([k, v]) => `${k} ${v}`).join(" · ")}
                  {mood && <div className="mt-1 text-mute">Sounds {mood} · estimate</div>}
                </>
              ) : (
                <span className="text-mute">No cues on this turn.</span>
              )}
            </Block>
            <Block tag="VENDOR" brass>
              {turn.vendorLine}
            </Block>
            {turn.offerUnit != null && (
              <div className="tnum mt-3 text-[12px] text-mute">
                Your offer {price(turn.offerUnit, cur)}
                {turn.qty > 1 ? ` × ${turn.qty}` : ""} · his move {turn.delta < 0 ? `▼ ${price(-turn.delta, cur)}` : turn.delta > 0 ? `▲ ${price(turn.delta, cur)}` : "held"}
              </div>
            )}
          </aside>
        </div>

        <footer className="grid gap-3 border-t border-line px-5 py-4 sm:grid-cols-3 sm:px-7 sm:py-5">
          {readOnly ? (
            <button type="button" onClick={onClose} className="h-12 rounded-md bg-brass font-semibold text-ink hover:bg-brass-deep sm:col-span-3">
              Close
            </button>
          ) : (
            <>
              <button type="button" onClick={onPlayAgain} className="h-12 rounded-md bg-brass font-semibold text-ink hover:bg-brass-deep">
                Play again
              </button>
              <button type="button" onClick={onChangeItem} className="h-12 rounded-md border border-line font-semibold hover:bg-raised">
                Change item
              </button>
              <button type="button" onClick={onChangeMarket} className="h-12 rounded-md border border-line font-semibold hover:bg-raised">
                Change market
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

function fmtN(n: number) {
  return Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2);
}

function Row({ k, v, hi }: { k: string; v: ReactNode; hi?: boolean }) {
  return (
    <div className={cx("flex items-center justify-between gap-4 px-3 py-2.5", hi && "bg-brass/15")}>
      <dt>{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}

function Block({ tag, children, brass }: { tag: string; children: ReactNode; brass?: boolean }) {
  return (
    <div className="mt-4">
      <span className={cx("tnum rounded-[4px] bg-raised px-1.5 py-0.5 text-[12px] font-semibold", brass ? "text-brass" : "text-bone")}>{tag}</span>
      <div className="mt-1.5 rounded-md bg-raised px-3 py-2.5 text-[14px] leading-snug">{children}</div>
    </div>
  );
}
