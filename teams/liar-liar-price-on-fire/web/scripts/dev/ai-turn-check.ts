// Sends the hero turn ("That handle's scratched. I'll give you twelve.") to the dialogue model the way the round
// does, and prints the reply, its timing, and whether each line passes the game's checks.
// Run: cd web && rork env run -- bun scripts/dev/ai-turn-check.ts
import { chatJson } from "../../src/server/ai";
import { validLine } from "../../src/server/lines";
const env = { EXPO_PUBLIC_TOOLKIT_URL: process.env.EXPO_PUBLIC_TOOLKIT_URL, EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY: process.env.EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY };
const system = [
  "You voice Kostas, a wry, theatrical Athenian flea-market vendor.",
  "You are selling: Umbrella (Black canopy, curved wooden handle. It is raining.). Flaws it really has: a scratched handle. You have 3 in stock.",
  "A game engine decides every price; you only read the customer and word the vendor's reply.",
  "Rules for lines: English, in character, natural speech for a voice actor, at most 22 words each, no stage directions, no emojis.",
  "NEVER write a digit, a number word or a currency amount in a line. Wherever a line states the price, write the placeholder {price} exactly. For a bundle you may also use {total}.",
  'Return ONLY JSON: {"intent":"offer"|"accept"|"walk_away"|"complaint"|"ask_price"|"argument"|"small_talk","amount":number|null,"amount_is_total":boolean,"quantity":number|null,"arguments":string[],"lines":{"lower":string,"hold":string,"accept":string}}',
  "lines.lower: you give a little and name your new price {price}. lines.hold: you do not move, you answer what they actually said and repeat your price {price}. lines.accept: you accept their offer of {price}.",
].join("\n");
const user = `Your current price: 30 euros. Opening price was 30 euros.\nCustomer now says: "That handle's scratched. I'll give you twelve."\nHow they said it: typed.`;
for (let i = 0; i < 5; i++) {
  const t = performance.now();
  try {
    const j = await chatJson(env, system, user, crypto.randomUUID());
    const lines = (j.lines ?? {}) as Record<string, unknown>;
    console.log(Math.round(performance.now() - t) + "ms", JSON.stringify({ intent: j.intent, amount: j.amount }), Object.entries(lines).map(([k, v]) => `${k}:${validLine(v, k !== "accept") ? "OK" : "REJECT"} ${v}`).join(" | "));
  } catch (e) {
    console.log(Math.round(performance.now() - t) + "ms ERROR", e instanceof Error ? e.message : e);
  }
}
