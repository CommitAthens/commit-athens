// One Durable Object per round. It holds the authoritative state, including the vendor's private floor, and
// serialises turns so a retried or duplicated request can never concede twice.
import { DurableObject } from "cloudflare:workers";

import { findItem } from "../game/catalog";
import { spoken } from "../game/money";
import type { DeliveryCues, RoundPublic, TurnPublic, VendorAction } from "../game/types";
import { chatJson } from "./ai";
import { applyAccept, applyTurn, applyWalk, createRound, toPublic, unitAsk, type Ctx, type Outcome, type RoundState } from "./engine";
import { fillLine, templateLine, validLine } from "./lines";
import { mergeReads, readRules, type Interp, type ModelRead } from "./nlu";
import { PRIVATE } from "./private";

const MAX_TURNS = 30;
const DAY = 24 * 60 * 60 * 1000;

export type RoomResult = { ok: true; round: RoundPublic } | { ok: false; error: "not_found" | "bad_item" };

function describeDelivery(c: DeliveryCues): string {
  if (c.source !== "voice") return c.expression ? `typed; their face looked ${c.expression}` : "typed, no voice";
  const bits: string[] = [];
  if (c.pace) bits.push(`${c.pace} pace`);
  if (c.volume) bits.push(`${c.volume} volume`);
  if (c.tone) bits.push(`${c.tone} tone`);
  if (c.laugh) bits.push("they laughed");
  if (c.longPause) bits.push("a long pause");
  if (c.mood) bits.push(`sounded ${c.mood}`);
  if (c.expression) bits.push(`face: ${c.expression}`);
  return bits.join(", ") || "spoken, nothing notable";
}

const HINT: Partial<Record<VendorAction, string>> = {
  scoff: "The offer is insultingly low; you are offended or amused, and you do not move.",
  tease: "They called it final but did not sound like they meant it; tease them and stand your ground.",
  final: "You are out of patience; this price is your last.",
  deal: "You are happy to close.",
  hold: "You see no reason to move right now.",
  concede: "You are willing to give a little.",
};

export class RoundRoom extends DurableObject<Cloudflare.Env> {
  private chain: Promise<unknown> = Promise.resolve();

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async load(): Promise<{ s: RoundState; c: Ctx } | null> {
    const s = await this.ctx.storage.get<RoundState>("round");
    if (!s) return null;
    const found = findItem(s.itemId);
    const priv = PRIVATE[s.itemId];
    if (!found || !priv) return null;
    return { s, c: { market: found.market, item: found.item, priv } };
  }

  async start(roundId: string, itemId: string): Promise<RoomResult> {
    return this.serial(async () => {
      const existing = await this.load();
      if (existing) return { ok: true as const, round: toPublic(existing.s, existing.c) };
      const found = findItem(itemId);
      const priv = PRIVATE[itemId];
      if (!found || !priv) return { ok: false as const, error: "bad_item" as const };
      const c: Ctx = { market: found.market, item: found.item, priv };
      const s = createRound(roundId, c, Date.now());
      await this.ctx.storage.put("round", s);
      await this.ctx.storage.setAlarm(Date.now() + DAY);
      return { ok: true as const, round: toPublic(s, c) };
    });
  }

  async state(): Promise<RoomResult> {
    const got = await this.load();
    return got ? { ok: true, round: toPublic(got.s, got.c) } : { ok: false, error: "not_found" };
  }

  async turn(turnId: string, text: string, cues: DeliveryCues): Promise<RoomResult> {
    return this.serial(async () => {
      const got = await this.load();
      if (!got) return { ok: false as const, error: "not_found" as const };
      const { c } = got;
      const s = got.s;
      // Idempotent: a retried turn returns the round as it stands and changes nothing.
      if (turnId in s.turnIds || s.status === "deal" || s.status === "no_deal") return { ok: true as const, round: toPublic(s, c) };

      const ask = unitAsk(c, s.baseAsk, s.qty);
      const rules = readRules(text, { nouns: c.priv.nouns, realFlaws: c.priv.realFlaws, maxQty: c.item.maxQty, qty: s.qty, askUnit: ask });
      const dry = structuredClone(s);
      const guess = rules.intent === "walk" ? applyWalk(dry, c) : applyTurn(dry, c, rules, cues);
      const model = await this.askModel(s, c, text, cues, ask, guess.action, turnId);
      const interp: Interp = mergeReads(rules, model?.read ?? null, { maxQty: c.item.maxQty, qty: s.qty });

      const next = structuredClone(s);
      const out: Outcome = s.turns.length >= MAX_TURNS ? this.giveUp(next, c) : interp.intent === "walk" ? applyWalk(next, c) : applyTurn(next, c, interp, cues);
      const index = next.turns.length;
      const { line, brain } = this.pickLine(out, c, next, model?.lines ?? null, index);
      const turn: TurnPublic = { index, id: turnId, playerText: text, cues, intent: interp.intent, args: interp.args, offerUnit: interp.offerUnit, qty: next.qty,
        vendorLine: line, action: out.action, askUnit: out.askUnit, delta: out.delta, patience: toPublic(next, c).patience, brain };
      next.turns.push(turn);
      next.turnIds[turnId] = index;
      await this.ctx.storage.put("round", next);
      return { ok: true as const, round: toPublic(next, c) };
    });
  }

  private giveUp(s: RoundState, c: Ctx): Outcome {
    s.final = true;
    s.finalPushes = 2;
    return applyTurn(s, c, { intent: "small_talk", offerUnit: null, qty: null, args: [] }, { source: "text" });
  }

  async accept(actionId: string): Promise<RoomResult> {
    return this.finish(actionId, "accept");
  }

  async walk(actionId: string): Promise<RoomResult> {
    return this.finish(actionId, "walk");
  }

  private finish(actionId: string, kind: "accept" | "walk"): Promise<RoomResult> {
    return this.serial(async () => {
      const got = await this.load();
      if (!got) return { ok: false as const, error: "not_found" as const };
      const { s, c } = got;
      if (actionId in s.turnIds || s.status === "deal" || s.status === "no_deal") return { ok: true as const, round: toPublic(s, c) };
      const out = kind === "accept" ? applyAccept(s, c) : applyWalk(s, c);
      const index = s.turns.length;
      const line = templateLine(c.priv.style, out.action, out.askUnit, s.qty, c.market.currency, index + s.roundId.charCodeAt(0));
      s.turns.push({ index, id: actionId, playerText: kind === "accept" ? "(You accept the price.)" : "(You start to walk away.)", cues: null, intent: kind, args: [],
        offerUnit: null, qty: s.qty, vendorLine: line, action: out.action, askUnit: out.askUnit, delta: out.delta, patience: toPublic(s, c).patience, brain: "rules" });
      s.turnIds[actionId] = index;
      await this.ctx.storage.put("round", s);
      return { ok: true as const, round: toPublic(s, c) };
    });
  }

  /** The line the vendor spoke on a turn, for the speech route. Each line can be voiced a few times at most. */
  async lineFor(index: number): Promise<{ text: string; voice: string } | null> {
    return this.serial(async () => {
      const got = await this.load();
      const turn = got?.s.turns[index];
      if (!got || !turn) return null;
      const used = got.s.speakCount[String(index)] ?? 0;
      if (used >= 3) return null;
      got.s.speakCount[String(index)] = used + 1;
      await this.ctx.storage.put("round", got.s);
      return { text: turn.vendorLine, voice: got.c.priv.voice };
    });
  }

  /** Counts a transcription against the round's allowance. */
  async allowTranscription(): Promise<boolean> {
    return this.serial(async () => {
      const got = await this.load();
      if (!got || got.s.status === "deal" || got.s.status === "no_deal" || got.s.sttCount >= 45) return false;
      got.s.sttCount++;
      await this.ctx.storage.put("round", got.s);
      return true;
    });
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }

  private pickLine(out: Outcome, c: Ctx, s: RoundState, lines: Record<string, unknown> | null, index: number): { line: string; brain: "ai" | "rules" } {
    const cur = c.market.currency;
    const key = out.action === "deal" ? "accept" : out.action === "concede" ? "lower" : out.action === "hold" || out.action === "tease" || out.action === "scoff" ? "hold" : null;
    const candidate = key && lines ? lines[key] : null;
    let line: string;
    let brain: "ai" | "rules" = "rules";
    if (validLine(candidate, key !== "accept")) { line = fillLine(candidate.trim(), out.askUnit, s.qty, cur); brain = "ai"; }
    else line = templateLine(c.priv.style, out.action, out.askUnit, s.qty, cur, index + s.roundId.charCodeAt(0));
    if (out.qtyNote) line = `I only have ${c.item.maxQty}. ${line}`;
    return { line, brain };
  }

  private async askModel(s: RoundState, c: Ctx, text: string, cues: DeliveryCues, ask: number, likely: VendorAction, turnId: string): Promise<{ read: ModelRead; lines: Record<string, unknown> } | null> {
    const cur = c.market.currency;
    const system = [
      `You voice ${c.priv.persona}`,
      `You are selling: ${c.item.name} (${c.item.blurb}). Flaws it really has: ${c.priv.flawNote}. You have ${c.item.maxQty} in stock.`,
      "A game engine decides every price; you only read the customer and word the vendor's reply.",
      "Rules for lines: English, in character, natural speech for a voice actor, at most 22 words each, no stage directions, no emojis.",
      "NEVER write a digit, a number word or a currency amount in a line. Wherever a line states the price, write the placeholder {price} exactly. For a bundle you may also use {total}.",
      'Return ONLY JSON: {"intent":"offer"|"accept"|"walk_away"|"complaint"|"ask_price"|"argument"|"small_talk","amount":number|null,"amount_is_total":boolean,"quantity":number|null,"arguments":string[],"lines":{"lower":string,"hold":string,"accept":string}}',
      "amount: the money the customer offered, exactly as said, or null. amount_is_total: true only if it covers several items together. quantity: only if they said how many they want.",
      "arguments: only ones the customer actually made, from: flaw (a flaw the item really has), false_flaw (a flaw it does not have), competitor, cash, budget, walk_threat, compliment, final_offer.",
      'lines.lower: you give a little and name your new price {price}. lines.hold: you do not move, you answer what they actually said and repeat your price {price}. lines.accept: you accept their offer of {price}.',
    ].join("\n");
    const recent = s.turns.slice(-3).map((t) => `${t.playerText ? `Customer: ${t.playerText}\n` : ""}You: ${t.vendorLine}`).join("\n");
    const user = [
      `Your current price: ${spoken(ask, cur)}${s.qty > 1 ? ` each, for ${s.qty}` : ""}. Opening price was ${spoken(c.item.openingAsk, cur)}.`,
      `Recent talk:\n${recent}`,
      `Customer now says: "${text}"`,
      `How they said it: ${describeDelivery(cues)}. If they laughed or sounded unsure, tease them a little in "hold"; if they sounded firm and steady, show some respect.`,
      `Your mood: ${HINT[likely] ?? "neutral"} Patience left: ${toPublic(s, c).patience} of 5.`,
    ].join("\n");
    try {
      const json = await chatJson(this.env, system, user, `${s.roundId}:${turnId}`);
      const lines = typeof json.lines === "object" && json.lines !== null ? (json.lines as Record<string, unknown>) : {};
      return { read: json as ModelRead, lines };
    } catch {
      return null;
    }
  }
}
