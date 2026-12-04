// Types shared by the browser and the server. Nothing here is private to the vendor.
export type Currency = "EUR" | "TRY" | "TWD";
export type PropKind =
  | "umbrella" | "camera" | "chess" | "lantern" | "rug" | "teaset"
  | "fan" | "poncho" | "radio" | "binoculars" | "sardine" | "compass";

export interface ItemPublic {
  id: string;
  name: string;
  blurb: string;
  prop: PropKind;
  openingAsk: number;
  maxQty: number;
  difficulty: 1 | 2 | 3;
  trait: string;
  openingLine: string;
  tryLine: string;
}

export interface MarketPublic {
  id: "athens" | "istanbul" | "taipei" | "lisbon";
  name: string;
  city: string;
  country: string;
  currency: Currency;
  tick: number;
  vendor: string;
  vendorStyle: string;
  avatar: string;
  backdrop: string;
  weather: "rain" | "dust" | "night" | "sun";
  items: ItemPublic[];
}

export type Expression = "smiling" | "raised" | "frowning" | "neutral";

/** How a turn was delivered. Measured in the browser; only these labels reach the server. */
export interface DeliveryCues {
  source: "voice" | "text";
  pace?: "slow" | "steady" | "fast";
  volume?: "quiet" | "normal" | "loud";
  tone?: "firm" | "hesitant" | "playful" | "flat";
  laugh?: boolean;
  longPause?: boolean;
  mood?: "tense" | "relaxed" | null;
  expression?: Expression | null;
}

export type VendorAction =
  | "open" | "concede" | "hold" | "tease" | "scoff" | "final" | "deal" | "last_offer" | "let_go" | "done";

export interface TurnPublic {
  index: number;
  id: string;
  playerText: string | null;
  cues: DeliveryCues | null;
  intent: string;
  args: string[];
  offerUnit: number | null;
  qty: number;
  vendorLine: string;
  action: VendorAction;
  askUnit: number;
  /** Change of the per-unit asking price on this turn (negative means it fell). */
  delta: number;
  patience: number;
  brain: "ai" | "rules";
}

export interface Receipt {
  deal: boolean;
  reason: "accepted" | "vendor_accepted" | "walked" | "vendor_done";
  qty: number;
  openingAsk: number;
  dealUnit: number | null;
  total: number | null;
  savedUnit: number;
  savedPct: number;
  /** The vendor's private floor per unit, revealed only here. */
  minUnit: number;
  leftOnTable: number;
  score: number;
  grade: string;
  verdict: string;
}

export interface RoundPublic {
  roundId: string;
  marketId: MarketPublic["id"];
  itemId: string;
  status: "active" | "last_offer" | "deal" | "no_deal";
  openingAsk: number;
  askUnit: number;
  qty: number;
  final: boolean;
  /** 0 to 5, a coarse reading of how much patience the vendor has left. */
  patience: number;
  turns: TurnPublic[];
  receipt: Receipt | null;
}

export interface SavedRound {
  roundId: string;
  at: number;
  marketId: string;
  itemId: string;
  round: RoundPublic;
}
