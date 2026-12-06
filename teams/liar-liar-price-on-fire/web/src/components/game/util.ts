import { findItem, MARKETS } from "@/game/catalog";
import type { MarketPublic, RoundPublic, TurnPublic } from "@/game/types";

const MARKET_TAG: Record<MarketPublic["id"], string> = {
  athens: "MONASTIRAKI",
  istanbul: "GRANDBAZAAR",
  taipei: "RAOHE",
  lisbon: "LISBON",
};

/** Ticker symbol such as UMBRELLA/MONASTIRAKI. */
export function symbolFor(marketId: string, itemName: string): string {
  const word = itemName.trim().split(/\s+/).pop() ?? itemName;
  return `${word.toUpperCase()}/${MARKET_TAG[marketId as MarketPublic["id"]] ?? marketId.toUpperCase()}`;
}

export function marketOf(id: string): MarketPublic {
  return MARKETS.find((m) => m.id === id) ?? MARKETS[0]!;
}

export function itemOf(round: RoundPublic) {
  return findItem(round.itemId);
}

/** A turn the player actually said or typed (not an Accept or Walk away button). */
export function isSpokenTurn(t: TurnPublic): boolean {
  return !!t.playerText && !t.playerText.startsWith("(You");
}

export function bestAsk(round: RoundPublic): number {
  return Math.min(...round.turns.map((t) => t.askUnit), round.openingAsk);
}

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
