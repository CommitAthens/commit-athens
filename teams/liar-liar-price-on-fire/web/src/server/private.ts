// SERVER ONLY. The private half of every scenario: the vendor's floor, patience and how he concedes.
// Never import this file from browser code; the floor is revealed only in the receipt.
export type Arg = "flaw" | "false_flaw" | "competitor" | "cash" | "budget" | "walk_threat" | "compliment" | "final_offer";
export type Style = "wry" | "host" | "fast" | "relaxed";

export interface ItemPrivate {
  /** PRIVATE_FLOOR: lowest per-unit price for a single item. */
  min: number;
  patience: number;
  /** Share of the remaining gap conceded on a fresh offer, and how fast that share shrinks. */
  base: number;
  decay: number;
  /** Offers under this share of the opening ask insult him. */
  lowball: number;
  /** Share of the remaining gap he gives up when you start to leave. */
  walkFrac: number;
  bundle: { perExtra: number; max: number; minShare: number };
  nouns: string[];
  /** Flaws the item really has (regex source). Mentioning one works; inventing one does not. */
  realFlaws: string;
  flawNote: string;
  args: Partial<Record<Arg, number>>;
  proud?: boolean;
  dislikesLoud?: boolean;
  hatesWaiting?: boolean;
  style: Style;
  voice: string;
  persona: string;
}

const KOSTAS = "Kostas, about sixty, a wry and theatrical flea-market dealer in Monastiraki, Athens. Dry humour, short sentences, respects a customer with a sharp eye.";
const MEHMET = "Mehmet, a warm, generous Grand Bazaar merchant in Istanbul. Calls customers 'my friend', offers tea, loves a deal that moves more stock.";
const AHWEI = "Ah-Wei, a fast-talking Taipei night-market seller. Clipped, energetic sentences, calls customers 'boss', always closing, bored by slow talkers.";
const RUI = "Rui, a relaxed Lisbon waterfront seller in no hurry at all. Gentle, amused, unbothered, very stubborn about price, enjoys a good chat.";

const V = { george: "JBFqnCBsd6RMkjVDRZzb", callum: "N2lVS1w4EtoT3dr4eOWO", liam: "TX3LPaxmHKxFdv7VOQHJ", bill: "pqHfZKP75CvOlQylNhV4" };
const plain = { perExtra: 0.04, max: 0.1, minShare: 0.5 };
const lovesBundles = { perExtra: 0.09, max: 0.24, minShare: 0.55 };

export const PRIVATE: Record<string, ItemPrivate> = {
  "athens-umbrella": { min: 16, patience: 6, base: 0.3, decay: 0.7, lowball: 0.3, walkFrac: 0.45, bundle: plain, nouns: ["umbrella", "umbrellas"],
    realFlaws: "scratch|handle|scuff|worn", flawNote: "the wooden handle has a visible scratch", args: { flaw: 0.13, competitor: 0.06, cash: 0.04, budget: 0.04, walk_threat: 0.08, compliment: 0.03 },
    style: "wry", voice: V.george, persona: KOSTAS + " It is raining hard and he knows the customer needs the umbrella now." },
  "athens-camera": { min: 48, patience: 6, base: 0.26, decay: 0.72, lowball: 0.3, walkFrac: 0.4, bundle: plain, nouns: ["camera", "cameras"],
    realFlaws: "scratch|lens|haze|fungus|light ?meter|meter|case|strap", flawNote: "a faint scratch on the lens and a dead light meter", args: { flaw: 0.12, competitor: 0.07, cash: 0.07, budget: 0.03, walk_threat: 0.07, compliment: 0.04 },
    style: "wry", voice: V.george, persona: KOSTAS + " He insists the shutter still works perfectly." },
  "athens-chess": { min: 82, patience: 5, base: 0.22, decay: 0.72, lowball: 0.35, walkFrac: 0.35, bundle: plain, nouns: ["chess", "set", "board"],
    realFlaws: "rook|replace|match|mismatch|missing|piece|crack", flawNote: "one rook is a later replacement that does not match", args: { flaw: 0.14, competitor: 0.04, cash: 0.06, budget: 0.03, walk_threat: 0.05, compliment: 0.07 },
    style: "wry", voice: V.george, persona: KOSTAS + " The chess set was his grandfather's and he is sentimental about it." },
  "istanbul-lantern": { min: 640, patience: 7, base: 0.28, decay: 0.72, lowball: 0.3, walkFrac: 0.4, bundle: lovesBundles, nouns: ["lantern", "lanterns", "lamp", "lamps"],
    realFlaws: "dent|tarnish|dull|hinge", flawNote: "a small dent near the base and some tarnish", args: { flaw: 0.08, competitor: 0.06, cash: 0.06, budget: 0.04, walk_threat: 0.06, compliment: 0.05 },
    style: "host", voice: V.callum, persona: MEHMET + " He would much rather sell two or three lanterns than one." },
  "istanbul-rug": { min: 5600, patience: 6, base: 0.22, decay: 0.74, lowball: 0.4, walkFrac: 0.3, bundle: plain, nouns: ["rug", "rugs", "carpet", "kilim"],
    realFlaws: "fringe|fray|faded|fade", flawNote: "slightly frayed fringe on one end", args: { flaw: 0.03, competitor: 0.02, cash: 0.08, budget: 0.03, walk_threat: 0.04, compliment: 0.13 },
    proud: true, style: "host", voice: V.callum, persona: MEHMET + " His family wove this rug and he is deeply proud of the craftsmanship; insults to the work offend him, appreciation softens him." },
  "istanbul-teaset": { min: 980, patience: 7, base: 0.27, decay: 0.72, lowball: 0.3, walkFrac: 0.4, bundle: lovesBundles, nouns: ["set", "sets", "tea", "glasses"],
    realFlaws: "chip|tray|scratch|uneven", flawNote: "a tiny chip on one saucer and a scratched tray", args: { flaw: 0.08, competitor: 0.06, cash: 0.05, budget: 0.04, walk_threat: 0.06, compliment: 0.05 },
    style: "host", voice: V.callum, persona: MEHMET + " He loves selling sets in twos and threes for the whole family." },
  "taipei-fan": { min: 180, patience: 4, base: 0.42, decay: 0.5, lowball: 0.25, walkFrac: 0.5, bundle: { perExtra: 0.06, max: 0.18, minShare: 0.5 }, nouns: ["fan", "fans"],
    realFlaws: "paper|crease|rib|bent|print", flawNote: "a small crease in the paper", args: { flaw: 0.06, competitor: 0.1, cash: 0.03, budget: 0.03, walk_threat: 0.1, compliment: 0.02 },
    hatesWaiting: true, style: "fast", voice: V.liam, persona: AHWEI },
  "taipei-poncho": { min: 110, patience: 4, base: 0.42, decay: 0.5, lowball: 0.25, walkFrac: 0.5, bundle: { perExtra: 0.06, max: 0.18, minShare: 0.5 }, nouns: ["poncho", "ponchos", "raincoat", "raincoats"],
    realFlaws: "plastic|thin|bag|flimsy", flawNote: "it is thin plastic, basically a bag with a hood", args: { flaw: 0.08, competitor: 0.1, cash: 0.03, budget: 0.03, walk_threat: 0.1, compliment: 0.02 },
    hatesWaiting: true, style: "fast", voice: V.liam, persona: AHWEI + " He keeps saying a typhoon is coming on Thursday." },
  "taipei-radio": { min: 640, patience: 4, base: 0.4, decay: 0.52, lowball: 0.3, walkFrac: 0.45, bundle: plain, nouns: ["radio", "radios"],
    realFlaws: "dial|loose|antenna|scratch|crackle|static", flawNote: "the tuning dial is a little loose", args: { flaw: 0.1, competitor: 0.09, cash: 0.04, budget: 0.03, walk_threat: 0.09, compliment: 0.02 },
    hatesWaiting: true, style: "fast", voice: V.liam, persona: AHWEI + " He claims this radio is the last one." },
  "lisbon-binoculars": { min: 49, patience: 8, base: 0.17, decay: 0.82, lowball: 0.4, walkFrac: 0.2, bundle: plain, nouns: ["binoculars", "binocular"],
    realFlaws: "eyecup|eye cup|worn|strap|scuff", flawNote: "the rubber eyecups are worn", args: { flaw: 0.07, competitor: 0.03, cash: 0.04, budget: 0.04, walk_threat: 0.02, compliment: 0.07 },
    dislikesLoud: true, style: "relaxed", voice: V.bill, persona: RUI },
  "lisbon-sardine": { min: 14, patience: 8, base: 0.18, decay: 0.8, lowball: 0.35, walkFrac: 0.2, bundle: { perExtra: 0.06, max: 0.18, minShare: 0.5 }, nouns: ["sardine", "sardines", "fish"],
    realFlaws: "glaze|paint|chip|uneven", flawNote: "the glaze is a little uneven near the tail", args: { flaw: 0.05, competitor: 0.03, cash: 0.04, budget: 0.04, walk_threat: 0.02, compliment: 0.09 },
    dislikesLoud: true, style: "relaxed", voice: V.bill, persona: RUI + " He likes talking about the painter in Alfama more than he likes selling." },
  "lisbon-compass": { min: 40, patience: 8, base: 0.17, decay: 0.82, lowball: 0.4, walkFrac: 0.2, bundle: plain, nouns: ["compass"],
    realFlaws: "glass|cloud|fog|dent|lid|hinge", flawNote: "the glass is slightly cloudy", args: { flaw: 0.08, competitor: 0.03, cash: 0.04, budget: 0.04, walk_threat: 0.02, compliment: 0.07 },
    dislikesLoud: true, style: "relaxed", voice: V.bill, persona: RUI + " He says the compass came off a fishing boat." },
};
