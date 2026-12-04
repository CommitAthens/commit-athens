// Rules-based reading of what the customer said: numbers (digits or words), quantity, intent and arguments.
// It runs on every turn. The language model may refine it, but only inside what this parser can confirm.
import type { Arg } from "./private";

export interface Interp {
  intent: "offer" | "accept" | "walk" | "complaint" | "ask_price" | "argument" | "small_talk";
  /** Per-unit offer, or null. */
  offerUnit: number | null;
  qty: number | null;
  args: Arg[];
}

export interface ParsedNumber { value: number; start: number; end: number }

const SMALL: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[’`]/g, "'").replace(/(\d)[,](\d{3})/g, "$1$2").replace(/[-–—]/g, " ").match(/\d+(?:\.\d+)?k?|[a-z']+/g) ?? [];
}

export function parseNumbers(tokens: string[]): ParsedNumber[] {
  const out: ParsedNumber[] = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i] ?? "";
    if (/^\d/.test(t)) {
      let v = parseFloat(t) * (t.endsWith("k") ? 1000 : 1);
      let end = i + 1;
      const n = tokens[end];
      if (n === "hundred") { v *= 100; end++; } else if (n === "thousand" || n === "grand") { v *= 1000; end++; }
      // "2 thousand 4 hundred"
      const m = tokens[end];
      if (m !== undefined && /^\d/.test(m) && v >= 1000 && tokens[end + 1] === "hundred") { v += parseFloat(m) * 100; end += 2; }
      out.push({ value: v, start: i, end });
      i = end;
      continue;
    }
    const isNum = (w: string | undefined): boolean => w !== undefined && (w in SMALL || w in TENS || w === "hundred" || w === "thousand");
    const startsNumber = isNum(t) || (t === "a" && (tokens[i + 1] === "hundred" || tokens[i + 1] === "thousand"));
    if (!startsNumber) { i++; continue; }
    let total = 0, cur = 0, j = i, lastKind = "";
    for (; j < tokens.length; j++) {
      const w = tokens[j] ?? "";
      if (w === "a" && j === i) { cur = 1; lastKind = "a"; continue; }
      if (w === "and" && j > i && isNum(tokens[j + 1]) && (lastKind === "hundred" || lastKind === "thousand")) continue;
      if (w in SMALL) {
        if (lastKind === "small" || lastKind === "teen") break;
        cur += SMALL[w] ?? 0; lastKind = (SMALL[w] ?? 0) >= 10 ? "teen" : "small";
      } else if (w in TENS) {
        // "six fifty" means 650, "twelve fifty" means 1250
        if ((lastKind === "small" || lastKind === "teen") && cur > 0 && cur < 20) cur = cur * 100 + (TENS[w] ?? 0);
        else if (lastKind === "tens") break;
        else cur += TENS[w] ?? 0;
        lastKind = "tens";
      } else if (w === "hundred") { cur = (cur || 1) * 100; lastKind = "hundred"; }
      else if (w === "thousand") { total += (cur || 1) * 1000; cur = 0; lastKind = "thousand"; }
      else break;
    }
    out.push({ value: total + cur, start: i, end: j });
    i = Math.max(j, i + 1);
  }
  return out;
}

const RX = {
  accept: /\b(deal|i'?ll take (it|them|that|both)|sold|agreed|you('ve)? got (a|yourself a) deal|shake on it|fine,? i'?ll (take|pay)|ok(ay)?,? (fine|deal|i'?ll take)|let'?s do it|i accept)\b/,
  affirm: /\b(ok|okay|fine|yes|yeah|deal|sure|alright|sold|agreed|accept)\b/,
  walk: /\b(forget it|i'?m (leaving|going|out|off|walking)|no thanks|no thank you|never ?mind|good ?bye|bye|i('?ll| will) (leave|pass|walk)|walk(ing)? away|not interested)\b/,
  walkThreat: /(go|look|shop|buy|walk|try) (elsewhere|somewhere else|around)|(other|another|next) (stall|shop|vendor|guy|seller|stand)s? (will|would|has|have|is|are)|i can (leave|walk|go)|or i (walk|leave|go)/,
  competitor: /(other|another|next) (stall|shop|vendor|guy|seller|stand|place)|down the (street|road|lane|alley)|saw (it|one|the same|these|them)|online|amazon|cheaper (elsewhere|there|at|over)|around the corner|(same|this) (thing|one) for/,
  cash: /\bcash\b/,
  budget: /all i('ve)? (have|got)|only (have|got|brought)|student|my budget|can'?t afford|that'?s all i/,
  compliment: /beautiful|lovely|gorgeous|wonderful|stunning|fine (work|craft)|craftsmanship|hand ?made|well made|love (it|this|the|these|them)|nice (work|piece|one)|great (work|piece)|charming|elegant|exquisite/,
  final: /final offer|last offer|take it or leave it|that'?s (my )?(final|last|best)|not a (cent|penny|lira|dollar|euro) more|best i can do|my (final|last|best) (price|offer)/,
  complaint: /too (much|expensive|high|steep|pricey)|expensive|rip.?off|overpriced|come on|no way|that'?s a lot|crazy|pricey|lower|cheaper|discount|better price|do better|bring it down|knock .* off/,
  askPrice: /how much|what'?s the price|price\?|what do you want for|what are you asking/,
  flaw: /scratch|broke|crack|chip|dent|rust|stain|fade|worn|dirty|\bold\b|\bused\b|damage|torn|loose|missing|bent|dusty|cheap|fake|plastic|tarnish|wobbl|fray|doesn'?t work|not working|scuff|flimsy|thin|cloud|mismatch|doesn'?t match/,
};

const QTY_WORDS = /\b(both|a pair|pair of|a couple|couple of)\b/;

export interface RulesRead extends Interp { numbers: number[]; perUnitHint: boolean | null; raw: { hasAffirm: boolean } }

export function readRules(text: string, ctx: { nouns: string[]; realFlaws: string; maxQty: number; qty: number; askUnit: number }): RulesRead {
  const lower = text.toLowerCase().replace(/[’`]/g, "'");
  const tokens = tokenize(text);
  const nums = parseNumbers(tokens);
  const nouns = new Set([...ctx.nouns, "of", "pieces", "piece", "units", "ones", "items"]);
  let qty: number | null = null;
  let price: number | null = null;
  let perUnit: boolean | null = null;
  const used = new Set<number>();

  for (let k = 0; k < nums.length; k++) {
    const n = nums[k] as ParsedNumber;
    const next = tokens[n.end];
    const after = nums[k + 1];
    const small = Number.isInteger(n.value) && n.value >= 1 && n.value <= 12;
    const afterSmall = after !== undefined && Number.isInteger(after.value) && after.value >= 1 && after.value <= 12;
    const adjacent = after !== undefined && after.start === n.end + 1;
    const prev = tokens[n.start - 1];
    const prev2 = tokens[n.start - 2];
    if (small && (next === "for" || next === "at") && after && adjacent && after.value > n.value) {
      // "two for forty", "two at twenty"
      qty = n.value; price = after.value; perUnit = next === "at"; used.add(k); used.add(k + 1); k++;
    } else if (next === "for" && after && adjacent && afterSmall && n.value > after.value) {
      // "a thousand for two"
      qty = after.value; price = n.value; perUnit = false; used.add(k); used.add(k + 1); k++;
    } else if (small && qty === null && next !== undefined && (nouns.has(next) || prev === "all")) {
      qty = n.value; used.add(k);
    } else if (small && qty === null && n.value <= ctx.maxQty && prev !== undefined && /^(take|buy|want|get|grab)$/.test(prev) && prev2 !== undefined && /^(i|i'll|i'd|we|we'll|i'm)$/.test(prev2)) {
      // "what if I take two?"
      qty = n.value; used.add(k);
    }
  }
  if (qty === null && QTY_WORDS.test(lower)) qty = 2;

  for (let k = 0; k < nums.length; k++) {
    if (used.has(k)) continue;
    const n = nums[k] as ParsedNumber;
    const next = tokens[n.end];
    const next2 = tokens[n.end + 1];
    if (next === "each" || next === "apiece" || (next === "per" || next === "a") && (next2 === "piece" || next2 === "each" || (next2 !== undefined && nouns.has(next2)))) {
      price = n.value; perUnit = true; used.add(k);
    }
  }
  if (price === null) {
    // A bare "one" ("a nice one", "this one") is not a price.
    const bareOne = (n: ParsedNumber): boolean => tokens[n.start] === "one" && n.end === n.start + 1 && !/^(euro|euros|lira|dollar|dollars|buck|bucks)$/.test(tokens[n.end] ?? "");
    const rest = nums.filter((n, k) => !used.has(k) && !bareOne(n));
    const last = rest[rest.length - 1];
    if (last) price = last.value;
  }
  if (price === null && /\bhalf\b/.test(lower) && /(half (price|that|of|off)|for half)/.test(lower)) { price = ctx.askUnit / 2; perUnit = true; }

  const effQty = Math.max(1, Math.min(ctx.maxQty, qty ?? ctx.qty));
  let offerUnit: number | null = null;
  if (price !== null && price > 0) {
    const total = perUnit === true ? false : perUnit === false ? true : effQty > 1 && price >= ctx.askUnit * 1.05;
    offerUnit = total && effQty > 1 ? Math.round((price / effQty) * 100) / 100 : price;
    if (perUnit === null) perUnit = !total;
  }

  const args: Arg[] = [];
  if (RX.flaw.test(lower)) args.push(new RegExp(ctx.realFlaws).test(lower) ? "flaw" : "false_flaw");
  if (RX.competitor.test(lower)) args.push("competitor");
  if (RX.cash.test(lower)) args.push("cash");
  if (RX.budget.test(lower)) args.push("budget");
  if (RX.walkThreat.test(lower)) args.push("walk_threat");
  if (RX.compliment.test(lower)) args.push("compliment");
  if (RX.final.test(lower)) args.push("final_offer");

  let intent: Interp["intent"] = "small_talk";
  if (offerUnit !== null) intent = "offer";
  else if (RX.accept.test(lower)) intent = "accept";
  else if (RX.walk.test(lower) && !args.includes("walk_threat")) intent = "walk";
  else if (qty !== null) intent = "offer";
  else if (args.length > 0) intent = "argument";
  else if (RX.complaint.test(lower)) intent = "complaint";
  else if (RX.askPrice.test(lower)) intent = "ask_price";
  // "Deal, twenty-four" at or above the ask is an acceptance, handled by the engine as offer >= ask.

  return { intent, offerUnit, qty, args, numbers: nums.map((n) => n.value), perUnitHint: perUnit, raw: { hasAffirm: RX.affirm.test(lower) } };
}

export interface ModelRead {
  intent?: string; amount?: number | null; amount_is_total?: boolean; quantity?: number | null; arguments?: string[];
}

const ARGS: Arg[] = ["flaw", "false_flaw", "competitor", "cash", "budget", "walk_threat", "compliment", "final_offer"];

/** The model's reading counts only where the parser can confirm it: amounts must be numbers that were actually said. */
export function mergeReads(rules: RulesRead, model: ModelRead | null, ctx: { maxQty: number; qty: number }): Interp {
  if (!model) return { intent: rules.intent, offerUnit: rules.offerUnit, qty: rules.qty, args: rules.args };
  const said = (v: number): boolean => rules.numbers.some((n) => Math.abs(n - v) < 0.01);
  let qty = rules.qty;
  if (typeof model.quantity === "number" && Number.isInteger(model.quantity) && model.quantity >= 1 && model.quantity <= 12 && (said(model.quantity) || model.quantity === rules.qty)) qty = model.quantity;
  const effQty = Math.max(1, Math.min(ctx.maxQty, qty ?? ctx.qty));
  let offerUnit = rules.offerUnit;
  if (typeof model.amount === "number" && model.amount > 0 && said(model.amount)) {
    offerUnit = model.amount_is_total === true && effQty > 1 ? Math.round((model.amount / effQty) * 100) / 100 : model.amount;
  } else if (model.amount === null && rules.offerUnit !== null && rules.qty === null && typeof model.quantity !== "number") {
    // The model says the number was not a price (for example "I have been here ten minutes").
    if (model.intent !== "offer") offerUnit = null;
  }
  const modelArgs = (model.arguments ?? []).filter((a): a is Arg => (ARGS as string[]).includes(a));
  let args = rules.args.length > 0 ? rules.args : modelArgs;
  if (args.includes("flaw")) args = args.filter((a) => a !== "false_flaw");

  let intent: Interp["intent"] = rules.intent;
  const mi = model.intent;
  if (offerUnit !== null || (qty !== null && qty !== ctx.qty)) intent = "offer";
  else if (mi === "accept") intent = rules.intent === "accept" || rules.raw.hasAffirm ? "accept" : rules.intent;
  else if (mi === "walk_away") intent = "walk";
  else if (rules.intent === "accept") intent = "accept";
  else if (mi === "complaint" || mi === "ask_price" || mi === "small_talk") intent = args.length > 0 ? "argument" : mi;
  else if (mi === "argument") intent = args.length > 0 ? "argument" : "small_talk";
  if (intent === "offer" && offerUnit === null && qty === null) intent = args.length > 0 ? "argument" : "small_talk";
  return { intent, offerUnit, qty, args };
}
