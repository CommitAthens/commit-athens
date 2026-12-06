// Rules-based vendor lines: the fallback when the language model is unreachable or its line fails validation.
import { spoken } from "../game/money";
import type { Currency, VendorAction } from "../game/types";
import type { Style } from "./private";

type Bank = Partial<Record<VendorAction, string[]>>;

const BANK: Record<Style, Bank> = {
  wry: {
    concede: ["Fine. {price}. You have a good eye, and I have a soft heart.", "{price}. And now I am practically paying you to take it.", "For you, {price}. Do not tell the others."],
    hold: ["{price}. The price has not changed since you last asked.", "It is {price}, my friend. Quality does not go on sale because you frown at it.", "Still {price}. I can wait. Can you?"],
    tease: ["You laugh at your own offer and I should take it seriously? {price}.", "That did not sound like a final offer. That sounded like a question. {price}."],
    scoff: ["For that money I can sell you a photograph of it. {price}.", "Ha. No. {price}, and I pretend I did not hear that."],
    final: ["{price}. That is the last price. After this I only shrug.", "I am done dancing. {price}, take it or leave it."],
    deal: ["{price}. Done. You bargain like my mother.", "Sold, {price}. Go, before I change my mind."],
    last_offer: ["Wait, wait. {price}. Last price, and only because you made me walk."],
    let_go: ["Go, go. It will still be here when you come back wiser."],
    done: ["Enough. I have other customers. Good day to you."],
  },
  host: {
    concede: ["For you, my friend, {price}. Because you asked nicely.", "{price}. My wife will shout at me tonight.", "All right, {price}. You bargain well."],
    hold: ["My friend, {price} is already a gift.", "{price}. This is honest work, I cannot go lower for nothing.", "Sit, drink tea. But the price is {price}."],
    tease: ["You smile when you say final! Then it is not final. {price}.", "Ah, I hear a question in your voice, my friend. {price}."],
    scoff: ["My friend, please. That would not buy the box. {price}.", "You wound me. {price}, and we stay friends."],
    final: ["{price}. This is my last word, on my family.", "No more, my friend. {price} is the end of the road."],
    deal: ["{price}. Deal! May it bring you luck.", "Done, {price}. Use it in good health."],
    last_offer: ["My friend, wait! {price}. Last price, I swear it."],
    let_go: ["Go with a smile, my friend. Come back when you are ready."],
    done: ["I am sorry, my friend. We are too far apart today."],
  },
  fast: {
    concede: ["Okay okay, {price}. Quick, boss.", "{price}. Best price tonight, take it now.", "Fine, {price}. You are killing me, boss."],
    hold: ["{price}, boss. Already cheap.", "No no. {price}. Many customers waiting.", "Same price, {price}. Yes or no?"],
    tease: ["You laugh, so you are not serious. {price}, boss.", "Final? You do not sound final. {price}."],
    scoff: ["Aiya. That is not a price, that is a joke. {price}.", "Boss, no. {price}. Be serious."],
    final: ["{price}. Last price, no more talking.", "Final, {price}. Yes or no, boss?"],
    deal: ["{price}, deal! Good choice, boss.", "Sold, {price}. Next!"],
    last_offer: ["Hey, boss, come back! {price}. Last price, right now."],
    let_go: ["Okay, bye bye. Next customer!"],
    done: ["Too slow, boss. Next customer, please."],
  },
  relaxed: {
    concede: ["Hmm. {price}. Because the afternoon is nice.", "{price}, then. Slowly, slowly, we get somewhere.", "All right. {price}. No hurry."],
    hold: ["It is {price}. It was {price} this morning, too.", "{price}. The river is not in a hurry, and neither am I.", "I think {price} is fair. I can wait."],
    tease: ["You are laughing, so I think you do not believe it yourself. {price}.", "That is a long pause for a final offer, my friend. {price}."],
    scoff: ["Ha. No. For that, you can look at it for free. {price}.", "That is not a price, that is a tip. {price}."],
    final: ["{price}. That is where I stop. Take your time.", "No lower than {price}. I am happy to keep it."],
    deal: ["{price}. Good. Take care of it.", "Agreed, {price}. Enjoy the afternoon."],
    last_offer: ["Hm. Wait. {price}. But that is the last step I take."],
    let_go: ["Go well. The market is here tomorrow, and so am I."],
    done: ["I think we are finished. No hard feelings."],
  },
};

export function templateLine(style: Style, action: VendorAction, unit: number, qty: number, currency: Currency, seed: number): string {
  const pool = BANK[style][action] ?? BANK[style].hold ?? ["{price}."];
  const line = pool[seed % pool.length] ?? "{price}.";
  return fillLine(line, unit, qty, currency);
}

export function fillLine(line: string, unit: number, qty: number, currency: Currency): string {
  const price = qty > 1 ? `${spoken(unit, currency)} each` : spoken(unit, currency);
  const total = spoken(Math.round(unit * qty * 100) / 100, currency);
  return line.replaceAll("{price}", price).replaceAll("{total}", total).replaceAll("{qty}", String(qty));
}

const NUMBER_WORDS = /\b(six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|half|double)\b/i;

/** A model-written line is used only if it names its price through the placeholder and no other number. */
export function validLine(line: unknown, needsPrice: boolean): line is string {
  if (typeof line !== "string") return false;
  const t = line.trim();
  if (t.length < 4 || t.length > 220) return false;
  if (/\d/.test(t) || NUMBER_WORDS.test(t) || /[€₺$£]/.test(t)) return false;
  if (/\{(?!price\}|total\}|qty\})/.test(t)) return false;
  if (needsPrice && !t.includes("{price}") && !t.includes("{total}")) return false;
  return true;
}
