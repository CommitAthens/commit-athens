// The bargaining engine. Pure functions: every price, concession and score is decided here, on the server.
// The language model never sets a number; it only helps read the customer and words the vendor's reply.
import type { DeliveryCues, ItemPublic, MarketPublic, Receipt, RoundPublic, TurnPublic, VendorAction } from "../game/types";
import type { Interp } from "./nlu";
import type { Arg, ItemPrivate } from "./private";

export interface RoundState {
  roundId: string;
  marketId: MarketPublic["id"];
  itemId: string;
  status: RoundPublic["status"];
  /** The single-item asking price. Bundle prices are derived from it. */
  baseAsk: number;
  qty: number;
  final: boolean;
  patience: number;
  concessions: number;
  lastOfferUnit: number | null;
  usedArgs: Arg[];
  complaintDrops: number;
  finalPushes: number;
  deliveryNudge: number;
  warmed: boolean;
  turns: TurnPublic[];
  turnIds: Record<string, number>;
  speakCount: Record<string, number>;
  sttCount: number;
  receipt: Receipt | null;
  createdAt: number;
}

export interface Ctx { market: MarketPublic; item: ItemPublic; priv: ItemPrivate }

const roundTick = (v: number, tick: number): number => Math.round(v / tick) * tick;
const ceilTick = (v: number, tick: number): number => Math.ceil(v / tick - 1e-9) * tick;

export function bundleDiscount(priv: ItemPrivate, qty: number): number {
  return Math.min(priv.bundle.max, priv.bundle.perExtra * Math.max(0, qty - 1));
}
/** The vendor's floor per unit for this quantity. */
export function minUnit(c: Ctx, qty: number): number {
  return ceilTick(c.priv.min * (1 - bundleDiscount(c.priv, qty) * c.priv.bundle.minShare), c.market.tick);
}
export function unitAsk(c: Ctx, baseAsk: number, qty: number): number {
  return Math.max(minUnit(c, qty), roundTick(baseAsk * (1 - bundleDiscount(c.priv, qty)), c.market.tick));
}

/** 100 x (opening - deal) / (opening - floor), clamped to 0..100. With no room to bargain, paying the opening price is a perfect score. */
export function scoreDeal(opening: number, deal: number, floor: number): number {
  if (opening <= floor) return deal <= opening ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((100 * (opening - deal)) / (opening - floor))));
}

export function createRound(roundId: string, c: Ctx, now: number): RoundState {
  const s: RoundState = {
    roundId, marketId: c.market.id, itemId: c.item.id, status: "active", baseAsk: c.item.openingAsk, qty: 1, final: false,
    patience: c.priv.patience, concessions: 0, lastOfferUnit: null, usedArgs: [], complaintDrops: 0, finalPushes: 0, deliveryNudge: 0, warmed: false,
    turns: [], turnIds: {}, speakCount: {}, sttCount: 0, receipt: null, createdAt: now,
  };
  s.turns.push({ index: 0, id: "open", playerText: null, cues: null, intent: "open", args: [], offerUnit: null, qty: 1, vendorLine: c.item.openingLine,
    action: "open", askUnit: c.item.openingAsk, delta: 0, patience: publicPatience(s, c), brain: "rules" });
  return s;
}

function publicPatience(s: RoundState, c: Ctx): number {
  return Math.max(0, Math.min(5, Math.ceil((5 * s.patience) / c.priv.patience)));
}

export function toPublic(s: RoundState, c: Ctx): RoundPublic {
  return { roundId: s.roundId, marketId: s.marketId, itemId: s.itemId, status: s.status, openingAsk: c.item.openingAsk, askUnit: unitAsk(c, s.baseAsk, s.qty),
    qty: s.qty, final: s.final, patience: publicPatience(s, c), turns: s.turns, receipt: s.receipt };
}

function grade(score: number): [string, string] {
  if (score >= 85) return ["S", "You found his floor. He will be telling this story for weeks."];
  if (score >= 70) return ["A", "Sharp bargaining. He made a sale, but only just."];
  if (score >= 50) return ["B", "A fair fight. You both walked away content."];
  if (score >= 25) return ["C", "You moved him a little. There was more room than you took."];
  return ["D", "He barely had to try. Push harder next time."];
}

function close(s: RoundState, c: Ctx, dealUnit: number | null, reason: Receipt["reason"]): void {
  const floor = minUnit(c, s.qty);
  const opening = c.item.openingAsk;
  if (dealUnit === null) {
    s.status = "no_deal";
    s.receipt = { deal: false, reason, qty: s.qty, openingAsk: opening, dealUnit: null, total: null, savedUnit: 0, savedPct: 0, minUnit: floor, leftOnTable: 0, score: 0, grade: "–",
      verdict: reason === "vendor_done" ? "He ran out of patience and turned to the next customer." : "No deal. Sometimes walking away is the right call." };
    return;
  }
  const score = scoreDeal(opening, dealUnit, floor);
  const [g, verdict] = grade(score);
  s.status = "deal";
  s.receipt = { deal: true, reason, qty: s.qty, openingAsk: opening, dealUnit, total: Math.round(dealUnit * s.qty * 100) / 100,
    savedUnit: Math.round((opening - dealUnit) * 100) / 100, savedPct: opening > 0 ? Math.round(((opening - dealUnit) / opening) * 1000) / 10 : 0,
    minUnit: floor, leftOnTable: Math.max(0, Math.round((dealUnit - floor) * 100) / 100), score, grade: g, verdict };
}

export interface Outcome { action: VendorAction; askUnit: number; delta: number; teased: boolean; serious: boolean; qtyNote: boolean }

/** Applies one spoken or typed turn. Mutates the state it is given (pass a copy to keep the old one). */
export function applyTurn(s: RoundState, c: Ctx, interp: Interp, cues: DeliveryCues): Outcome {
  const { priv, market, item } = c;
  const before = unitAsk(c, s.baseAsk, s.qty);
  const out: Outcome = { action: "hold", askUnit: before, delta: 0, teased: false, serious: false, qtyNote: false };
  const finish = (action: VendorAction): Outcome => {
    out.action = action;
    out.askUnit = s.status === "deal" && s.receipt?.dealUnit != null ? s.receipt.dealUnit : unitAsk(c, s.baseAsk, s.qty);
    out.delta = Math.round((out.askUnit - before) * 100) / 100;
    return out;
  };

  let qtyChanged = false;
  if (interp.qty !== null && interp.qty !== s.qty) {
    const q = Math.max(1, Math.min(item.maxQty, interp.qty));
    out.qtyNote = q !== interp.qty;
    if (q !== s.qty) { s.qty = q; qtyChanged = true; }
  }
  const ask = unitAsk(c, s.baseAsk, s.qty);
  const floor = minUnit(c, s.qty);
  const offer = interp.offerUnit;

  if (interp.intent === "accept" || (offer !== null && offer >= ask)) { close(s, c, ask, "accepted"); return finish("deal"); }

  if (s.final || s.status === "last_offer") {
    if (offer !== null) s.lastOfferUnit = offer;
    s.finalPushes++;
    if (s.status === "active" && s.finalPushes >= 2) { close(s, c, null, "vendor_done"); return finish("done"); }
    return finish("final");
  }

  // How it was said: a small, bounded nudge to patience. It never changes the price rules below.
  const weak = cues.source === "voice" && (cues.laugh === true || (cues.tone === "hesitant" && cues.longPause === true) || cues.tone === "playful" && cues.longPause === true);
  const firm = cues.source === "voice" && cues.tone === "firm" && !cues.laugh;
  let nudge = 0;
  if (cues.source === "voice") {
    if (priv.dislikesLoud && (cues.volume === "loud" || cues.pace === "fast")) nudge -= 1;
    if (priv.hatesWaiting && (cues.pace === "slow" || cues.longPause)) nudge -= 1;
  }
  if (!s.warmed && (cues.expression === "smiling" || cues.mood === "relaxed")) { nudge += 1; s.warmed = true; }
  const allowed = Math.max(-2, Math.min(2, s.deliveryNudge + nudge)) - s.deliveryNudge;
  s.deliveryNudge += allowed;
  s.patience += allowed;

  const newArgs = interp.args.filter((a) => !s.usedArgs.includes(a));
  let frac = 0;
  let scoff = false;
  let insulted = false;

  if (offer !== null) {
    if (offer < priv.lowball * unitAsk(c, item.openingAsk, s.qty)) { scoff = true; s.patience -= 2; }
    else if (s.lastOfferUnit !== null && offer <= s.lastOfferUnit && newArgs.length === 0 && !qtyChanged) s.patience -= 1;
    else frac = priv.base * Math.pow(priv.decay, s.concessions);
    s.lastOfferUnit = offer;
  } else if (interp.intent === "complaint" && newArgs.length === 0) {
    if (s.complaintDrops === 0) { frac = 0.12; s.complaintDrops = 1; } else s.patience -= 1;
  }

  if (!scoff) {
    for (const a of newArgs) {
      if (a === "false_flaw") { s.patience -= priv.proud ? 2 : 1; if (priv.proud) insulted = true; continue; }
      if (a === "final_offer") {
        if (weak) out.teased = true; else { frac += firm ? 0.08 : 0.04; out.serious = firm; }
        continue;
      }
      if (a === "flaw" && priv.proud) s.patience -= 1;
      if (a === "compliment" && s.patience < priv.patience) s.patience += 1;
      frac += priv.args[a] ?? 0;
    }
    for (const a of newArgs) if (!(a === "final_offer" && out.teased)) s.usedArgs.push(a);
    if (interp.args.length > 0 && newArgs.length === 0 && offer === null) s.patience -= 1;
  }

  // A vendor proud of the craft gives nothing on a turn that insults it.
  if (insulted) { frac = 0; scoff = true; }
  frac = Math.min(0.6, frac);
  const gap = s.baseAsk - priv.min;
  let drop = frac > 0 && gap > 0 ? roundTick(gap * frac, market.tick) : 0;
  if (frac > 0 && drop < market.tick && gap >= market.tick) drop = market.tick;
  drop = Math.min(drop, Math.max(0, gap));
  const nextBase = s.baseAsk - drop;
  const nextUnit = unitAsk(c, nextBase, s.qty);

  if (offer !== null && !scoff && offer >= nextUnit && offer >= floor) { close(s, c, offer, "vendor_accepted"); return finish("deal"); }

  s.baseAsk = nextBase;
  if (drop > 0) { s.concessions++; if (s.concessions > 2) s.patience -= 1; }
  if (s.patience <= 0) { s.patience = 0; s.final = true; return finish("final"); }
  if (scoff) return finish("scoff");
  const moved = unitAsk(c, s.baseAsk, s.qty) < before;
  if (out.teased && !moved) return finish("tease");
  return finish(moved ? "concede" : "hold");
}

export function applyAccept(s: RoundState, c: Ctx): Outcome {
  const ask = unitAsk(c, s.baseAsk, s.qty);
  close(s, c, ask, "accepted");
  return { action: "deal", askUnit: ask, delta: 0, teased: false, serious: false, qtyNote: false };
}

/** Starting to leave: once per round he calls you back with a last price, unless he has already had enough. */
export function applyWalk(s: RoundState, c: Ctx): Outcome {
  const before = unitAsk(c, s.baseAsk, s.qty);
  const gap = s.baseAsk - c.priv.min;
  if (s.status === "last_offer" || s.final || s.patience <= 1 || gap <= 0) {
    close(s, c, null, "walked");
    return { action: "let_go", askUnit: before, delta: 0, teased: false, serious: false, qtyNote: false };
  }
  let drop = roundTick(gap * c.priv.walkFrac, c.market.tick);
  if (drop < c.market.tick) drop = c.market.tick;
  s.baseAsk -= Math.min(drop, gap);
  s.final = true;
  s.status = "last_offer";
  const after = unitAsk(c, s.baseAsk, s.qty);
  return { action: "last_offer", askUnit: after, delta: after - before, teased: false, serious: false, qtyNote: false };
}
