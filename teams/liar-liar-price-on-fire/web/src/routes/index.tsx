import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Game } from "@/components/game/Game";
import { Receipt } from "@/components/game/Receipt";
import { Selector } from "@/components/game/Selector";
import { MARKETS } from "@/game/catalog";
import { DEFAULT_PREFS, loadPrefs, savePrefs, type Prefs } from "@/game/history";
import { voicePlayer } from "@/game/tts";
import type { MarketPublic, SavedRound } from "@/game/types";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: (ctx) =>
    seo(ctx, {
      title: "Liar Liar Price on Fire: haggle out loud at a market stall",
      description: "Stand across a stall from a 3D vendor, haggle by voice, and watch the price move on a live chart. Four markets, twelve items, no sign-in.",
    }),
  component: Index,
});

type View = { kind: "select" } | { kind: "play"; itemId: string; key: number };

function Index() {
  const [view, setView] = useState<View>({ kind: "select" });
  const [marketId, setMarketId] = useState<MarketPublic["id"]>("athens");
  const [itemId, setItemId] = useState<string>(MARKETS[0]!.items[0]!.id);
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [viewing, setViewing] = useState<SavedRound | null>(null);

  useEffect(() => setPrefsState(loadPrefs()), []);
  useEffect(() => {
    document.documentElement.dataset.calm = prefs.calm ? "true" : "false";
  }, [prefs.calm]);

  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p);
    savePrefs(p);
  }, []);

  const start = (id: string) => {
    voicePlayer().unlock();
    setItemId(id);
    setView({ kind: "play", itemId: id, key: Date.now() });
  };

  if (view.kind === "play") {
    return (
      <Game
        key={view.key}
        itemId={view.itemId}
        prefs={prefs}
        setPrefs={setPrefs}
        onExit={() => setView({ kind: "select" })}
        onPlayAgain={() => start(view.itemId)}
      />
    );
  }

  return (
    <>
      <Selector
        marketId={marketId}
        itemId={itemId}
        onPick={(m, i) => {
          setMarketId(m);
          setItemId(i);
        }}
        onStart={(id) => {
          const m = MARKETS.find((x) => x.items.some((i) => i.id === id));
          if (m) setMarketId(m.id);
          start(id);
        }}
        onOpenRound={setViewing}
      />
      {viewing && <Receipt round={viewing.round} onClose={() => setViewing(null)} readOnly />}
    </>
  );
}
