import { Dices, History, Mic, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MARKETS } from "@/game/catalog";
import { clearHistory, loadHistory } from "@/game/history";
import { price, pct1 } from "@/game/money";
import type { MarketPublic, SavedRound } from "@/game/types";
import { Logo } from "./Logo";
import { cx, symbolFor } from "./util";

interface Props {
  marketId: MarketPublic["id"];
  itemId: string;
  onPick: (marketId: MarketPublic["id"], itemId: string) => void;
  onStart: (itemId: string) => void;
  onOpenRound: (s: SavedRound) => void;
}

const DIFF = ["", "Easy", "Medium", "Hard"];

export function Selector({ marketId, itemId, onPick, onStart, onOpenRound }: Props) {
  const market = MARKETS.find((m) => m.id === marketId) ?? MARKETS[0]!;
  const item = market.items.find((i) => i.id === itemId) ?? market.items[0]!;
  const others = market.items.filter((i) => i.id !== item.id);
  const [history, setHistory] = useState<SavedRound[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => setHistory(loadHistory()), []);

  const ticker = useMemo(() => {
    if (history.length) {
      return history.slice(0, 12).map((h) => {
        const m = MARKETS.find((x) => x.id === h.marketId);
        const it = m?.items.find((x) => x.id === h.itemId);
        const r = h.round.receipt!;
        const last = r.dealUnit ?? h.round.askUnit;
        const change = ((last - r.openingAsk) / r.openingAsk) * 100;
        return { sym: symbolFor(h.marketId, it?.name ?? ""), px: m ? price(last, m.currency) : String(last), ch: change, deal: r.deal };
      });
    }
    return MARKETS.flatMap((m) => m.items.map((i) => ({ sym: symbolFor(m.id, i.name), px: price(i.openingAsk, m.currency), ch: 0, deal: true })));
  }, [history]);

  const surprise = () => {
    const all = MARKETS.flatMap((m) => m.items.map((i) => [m.id, i.id] as const)).filter(([, i]) => i !== item.id);
    const [m, i] = all[Math.floor(Math.random() * all.length)]!;
    onPick(m, i);
    onStart(i);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-ink">
      <section className="relative h-[30vh] min-h-[210px] overflow-hidden border-b border-line sm:h-[32vh] sm:min-h-[240px]">
        <img
          key={market.id}
          src={`${market.backdrop}.jpg`}
          alt=""
          className="animate-rise absolute inset-0 size-full object-cover"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/10" />
        <div className="absolute top-0 left-0 flex items-center gap-3 rounded-br-md bg-ink/90 px-5 py-3 sm:px-8">
          <Logo />
        </div>
        <button
          type="button"
          onClick={() => setShowHistory(true)}
          className="absolute top-3 right-3 flex items-center gap-2 rounded-md border border-line bg-ink/85 px-3 py-2 text-[14px] hover:bg-raised sm:right-6"
        >
          <History className="size-4" /> History{history.length ? <span className="tnum text-mute">{history.length}</span> : null}
        </button>
        <div className="absolute right-5 bottom-5 left-5 sm:right-8 sm:left-8 sm:bottom-7">
          <div className="tnum text-[13px] tracking-[0.12em] text-bone/85 sm:text-[17px]">
            {market.city.toUpperCase()} · {market.country.toUpperCase()} · {market.currency}
          </div>
          <h1 className="mt-1 text-[30px] leading-[1.05] font-semibold tracking-tight sm:text-[48px]">{market.name}</h1>
          <p className="mt-1.5 max-w-xl text-[14px] text-bone/75 sm:text-[15px]">
            Your vendor: <span className="text-bone">{market.vendor}</span> · {market.vendorStyle}
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-4 sm:px-8 sm:py-5">
        <div className="thin-scroll -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0" role="radiogroup" aria-label="Market">
          {MARKETS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={m.id === market.id}
              onClick={() => onPick(m.id, m.items[0]!.id)}
              className={cx(
                "group w-[220px] shrink-0 snap-start overflow-hidden rounded-md border bg-panel text-left transition-colors sm:w-auto",
                m.id === market.id ? "border-brass" : "border-line hover:border-mute",
              )}
            >
              <div className="h-20 overflow-hidden sm:h-[72px]">
                <img src={`${m.backdrop}_sm.jpg`} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
              <div className="px-3 py-2.5 text-[14px] font-semibold">
                {m.name.replace(" Flea Market", "").replace(" Night Market", "")} · {m.city} · <span className="text-mute">{m.currency}</span>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <article className="grid overflow-hidden rounded-md border border-brass bg-panel sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
            <img src={`/images/items/${item.id}.jpg`} alt={item.name} className="h-44 w-full object-cover sm:h-full" />
            <div className="flex flex-col p-4 sm:p-5">
              <h2 className="text-[26px] leading-tight font-semibold sm:text-[30px]">{item.name}</h2>
              <div className="mt-0.5 text-[15px] text-mute">{item.trait}</div>
              <p className="mt-3 text-[15px] leading-relaxed text-bone/90">{item.blurb}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[12px]">
                <span className="tnum rounded-[4px] border border-line px-2 py-0.5 text-mute">{DIFF[item.difficulty]}</span>
                {item.maxQty > 1 && <span className="tnum rounded-[4px] border border-line px-2 py-0.5 text-mute">Up to {item.maxQty}</span>}
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
                <span className="text-[15px] text-mute">Opening ask</span>
                <span className="tnum text-[24px] font-semibold">{price(item.openingAsk, market.currency)}</span>
              </div>
            </div>
          </article>
          <div className="grid grid-cols-2 gap-3">
            {others.map((i) => (
              <button
                key={i.id}
                type="button"
                onClick={() => onPick(market.id, i.id)}
                className="group flex flex-col overflow-hidden rounded-md border border-line bg-panel text-left hover:border-mute"
              >
                <div className="h-28 overflow-hidden sm:h-32">
                  <img src={`/images/items/${i.id}.jpg`} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col gap-1 px-3 py-2.5">
                  <span className="text-[14px] font-semibold sm:text-[15px]">{i.name}</span>
                  <span className="text-[12px] text-mute sm:text-[13px]">{i.trait}</span>
                  <span className="tnum mt-auto pt-1 text-[14px]">{price(i.openingAsk, market.currency)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-[13px] text-mute sm:max-w-md">
            <Mic className="mt-0.5 size-4 shrink-0" />
            Hold SPACE (or the talk button) and haggle out loud. No microphone? Type instead.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onStart(item.id)}
              className="h-13 flex-1 rounded-md bg-brass px-10 text-[17px] font-semibold text-ink hover:bg-brass-deep sm:flex-none"
            >
              Start bargaining
            </button>
            <button type="button" onClick={surprise} className="flex h-13 items-center gap-2 rounded-md border border-line px-6 text-[17px] font-semibold hover:bg-raised">
              <Dices className="size-5" /> Surprise me
            </button>
          </div>
        </div>
      </main>

      <Ticker rows={ticker} />

      {showHistory && (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/60" onClick={() => setShowHistory(false)}>
          <aside className="animate-rise thin-scroll flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-panel" onClick={(e) => e.stopPropagation()} aria-label="Round history">
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <div className="text-[18px] font-semibold">History</div>
                <div className="text-[12px] text-mute">Saved on this device only</div>
              </div>
              <button type="button" onClick={() => setShowHistory(false)} aria-label="Close history" className="rounded-md p-2 text-mute hover:bg-raised hover:text-bone">
                <X className="size-5" />
              </button>
            </header>
            {history.length === 0 ? (
              <p className="px-5 py-8 text-[14px] text-mute">No rounds yet. Finish a round and its receipt lands here.</p>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((h) => {
                  const m = MARKETS.find((x) => x.id === h.marketId);
                  const it = m?.items.find((x) => x.id === h.itemId);
                  const r = h.round.receipt!;
                  return (
                    <li key={h.roundId}>
                      <button type="button" onClick={() => onOpenRound(h)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-raised">
                        <img src={`/images/items/${h.itemId}.jpg`} alt="" className="size-11 rounded-[4px] object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="tnum truncate text-[13px]">{symbolFor(h.marketId, it?.name ?? "")}</div>
                          <div className="text-[12px] text-mute">{new Date(h.at).toLocaleString()}</div>
                        </div>
                        <div className="text-right">
                          <div className="tnum text-[14px]">{r.deal && m ? price(r.dealUnit!, m.currency) : "No deal"}</div>
                          <div className={cx("tnum text-[12px]", r.deal ? "text-down" : "text-mute")}>{r.deal ? `▼ ${pct1(r.savedPct)} · ${r.score}` : "–"}</div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearHistory();
                  setHistory([]);
                }}
                className="m-5 mt-auto flex items-center justify-center gap-2 rounded-md border border-line py-2.5 text-[14px] text-mute hover:text-up"
              >
                <Trash2 className="size-4" /> Clear history
              </button>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export function Ticker({ rows }: { rows: { sym: string; px: string; ch: number; deal: boolean }[] }) {
  const items = rows.map((r, i) => (
    <span key={i} className="tnum flex shrink-0 items-center gap-3 px-6 text-[14px]">
      <span className="text-bone">{r.sym}</span>
      <span>{r.px}</span>
      {!r.deal ? (
        <span className="text-mute">NO DEAL</span>
      ) : r.ch < 0 ? (
        <span className="text-down">▼ {pct1(-r.ch)}</span>
      ) : r.ch > 0 ? (
        <span className="text-up">▲ {pct1(r.ch)}</span>
      ) : (
        <span className="text-mute">OPEN</span>
      )}
      <span className="pl-3 text-line">|</span>
    </span>
  ));
  return (
    <div className="overflow-hidden border-t border-line bg-ink py-3" aria-label="Recent prices">
      <div className="animate-ticker flex w-max">
        {items}
        {items.map((el, i) => (
          <span key={`d${i}`} aria-hidden className="contents">
            {el}
          </span>
        ))}
      </div>
    </div>
  );
}
