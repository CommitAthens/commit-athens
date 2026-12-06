// Quick engine checks without the server: bun scripts/dev/engine-check.ts
import { findItem } from "../../src/game/catalog";
import { applyAccept, applyTurn, applyWalk, createRound, scoreDeal, toPublic, type Ctx } from "../../src/server/engine";
import { mergeReads, readRules } from "../../src/server/nlu";
import { PRIVATE } from "../../src/server/private";
import type { DeliveryCues } from "../../src/game/types";

function ctx(id: string): Ctx { const f = findItem(id)!; return { market: f.market, item: f.item, priv: PRIVATE[id]! }; }
function say(s: ReturnType<typeof createRound>, c: Ctx, text: string, cues: DeliveryCues = { source: "text" }) {
  const p = toPublic(s, c);
  const r = readRules(text, { nouns: c.priv.nouns, realFlaws: c.priv.realFlaws, maxQty: c.item.maxQty, qty: s.qty, askUnit: p.askUnit });
  const i = mergeReads(r, null, { maxQty: c.item.maxQty, qty: s.qty });
  const o = i.intent === "walk" ? applyWalk(s, c) : applyTurn(s, c, i, cues);
  console.log(`  "${text}" -> ${i.intent} offer=${i.offerUnit} qty=${i.qty} args=[${i.args}] => ${o.action} ask=${o.askUnit} (${o.delta}) patience=${s.patience} status=${s.status}`);
  return o;
}
let fails = 0;
const expect = (name: string, ok: boolean) => { console.log(ok ? "PASS" : "FAIL", name); if (!ok) fails++; };

{ console.log("hero"); const c = ctx("athens-umbrella"); const s = createRound("r", c, 0);
  const o = say(s, c, "That handle's scratched. I'll give you twelve."); expect("12 with flaw -> 24", o.askUnit === 24 && o.action === "concede");
  applyAccept(s, c); expect("saved 6 / 20%", s.receipt?.savedUnit === 6 && s.receipt?.savedPct === 20 && s.receipt.dealUnit === 24); console.log("  receipt", JSON.stringify(s.receipt)); }
{ console.log("lowball + repeat + final"); const c = ctx("athens-umbrella"); const s = createRound("r", c, 0);
  expect("lowball scoffs", say(s, c, "Five euros.").action === "scoff");
  say(s, c, "fifteen"); say(s, c, "fifteen"); say(s, c, "fifteen"); say(s, c, "fifteen"); say(s, c, "fifteen"); say(s, c, "fifteen");
  expect("never below floor", toPublic(s, c).askUnit >= 16); }
{ console.log("accept by speech"); const c = ctx("athens-umbrella"); const s = createRound("r", c, 0);
  say(s, c, "twenty"); expect("deal words close", say(s, c, "Okay, deal.").action === "deal"); }
{ console.log("offer above ask"); const c = ctx("athens-umbrella"); const s = createRound("r", c, 0);
  const o = say(s, c, "I'll give you forty!"); expect("pays the ask, not more", o.action === "deal" && s.receipt?.dealUnit === 30 && s.receipt.score === 0); }
{ console.log("bundle"); const c = ctx("istanbul-lantern"); const s = createRound("r", c, 0);
  const o = say(s, c, "What if I take two? Eight hundred each."); expect("bundle lowers unit price", o.askUnit < 1200 && s.qty === 2);
  say(s, c, "three for two thousand four hundred"); say(s, c, "ten lanterns for one thousand"); console.log("  ", JSON.stringify(toPublic(s, c).turns.map((t) => [t.qty, t.askUnit]))); }
{ console.log("walk away"); const c = ctx("athens-umbrella"); const s = createRound("r", c, 0);
  say(s, c, "eighteen, cash"); const o = say(s, c, "Forget it, I'm leaving."); expect("last offer once", o.action === "last_offer" && s.status === "last_offer");
  say(s, c, "seventeen?"); expect("walk again ends", applyWalk(s, c).action === "let_go" && s.receipt?.deal === false); }
{ console.log("delivery"); const c = ctx("athens-umbrella");
  const a = createRound("r", c, 0), b = createRound("r", c, 0), t = createRound("r", c, 0);
  const firm = say(a, c, "Twenty. That's my final offer.", { source: "voice", tone: "firm", pace: "steady" });
  const weak = say(b, c, "Twenty. That's my final offer.", { source: "voice", tone: "hesitant", laugh: true, longPause: true });
  const typed = say(t, c, "Twenty. That's my final offer.");
  expect("firm final taken more seriously than laughed one", firm.askUnit < weak.askUnit && typed.askUnit <= weak.askUnit && firm.askUnit >= 16); }
{ console.log("proud"); const c = ctx("istanbul-rug"); const s = createRound("r", c, 0);
  say(s, c, "It's cheap and dirty. Four thousand."); say(s, c, "It's beautiful craftsmanship though. Six thousand five hundred, cash."); }
{ console.log("nlu"); const c = ctx("taipei-radio"); const s = createRound("r", c, 0); say(s, c, "That's a nice one. How much?"); say(s, c, "The dial is loose. Seven hundred."); say(s, c, "six fifty"); say(s, c, "1,000 for 2"); }
expect("score clamps", scoreDeal(30, 10, 16) === 100 && scoreDeal(30, 35, 16) === 0 && scoreDeal(30, 23, 16) === 50);
expect("score opening == floor", scoreDeal(20, 20, 20) === 100 && scoreDeal(20, 25, 20) === 0);
console.log(fails === 0 ? "ALL PASS" : `${fails} FAILED`);
