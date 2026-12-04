import type { ItemPublic, MarketPublic } from "./types";

// The public side of every scenario: what the player may know before bargaining. The vendor's floor, patience and
// concession rules live in src/server/private.ts and never reach the browser. Add a market or an item here and
// its private half there; the game loop needs no change.
export const MARKETS: MarketPublic[] = [
  {
    id: "athens", name: "Monastiraki Flea Market", city: "Athens", country: "Greece", currency: "EUR", tick: 1,
    vendor: "Kostas", vendorStyle: "Wry, theatrical, respects a sharp eye", avatar: "/models/vendor_av03.glb",
    backdrop: "/images/bg_athens", weather: "rain",
    items: [
      { id: "athens-umbrella", name: "Umbrella", blurb: "Black canopy, curved wooden handle. It is raining.", prop: "umbrella", openingAsk: 30, maxQty: 3, difficulty: 1, trait: "Knows you need it right now",
        openingLine: "Thirty euros. Look at that rain. You'll be soaked before you reach the square.", tryLine: "That handle's scratched. I'll give you twelve." },
      { id: "athens-camera", name: "Vintage camera", blurb: "1960s rangefinder with a leather case.", prop: "camera", openingAsk: 85, maxQty: 1, difficulty: 2, trait: "Swears the shutter still works",
        openingLine: "Eighty-five euros. A real rangefinder, my friend. It photographed half of Athens before you were born.", tryLine: "The lens has a scratch. Fifty, cash." },
      { id: "athens-chess", name: "Antique chess set", blurb: "Hand-carved olive wood, one rook replaced.", prop: "chess", openingAsk: 140, maxQty: 1, difficulty: 3, trait: "Sentimental about this one",
        openingLine: "One hundred forty euros. Olive wood, carved on Crete. My grandfather lost to it every Sunday.", tryLine: "One rook doesn't match the others. Eighty." },
    ],
  },
  {
    id: "istanbul", name: "Grand Bazaar", city: "Istanbul", country: "Türkiye", currency: "TRY", tick: 10,
    vendor: "Mehmet", vendorStyle: "Generous host, loves moving stock; proud of his family's weaving", avatar: "/models/vendor_av05.glb",
    backdrop: "/images/bg_istanbul", weather: "dust",
    items: [
      { id: "istanbul-lantern", name: "Brass lantern", blurb: "Pierced brass, hand-hammered.", prop: "lantern", openingAsk: 1200, maxQty: 4, difficulty: 1, trait: "Likes bundles: ask about two",
        openingLine: "One thousand two hundred lira. Hand-hammered brass. Light it once and your whole house smells of Istanbul.", tryLine: "What if I take two? Eight hundred each." },
      { id: "istanbul-rug", name: "Patterned rug", blurb: "Wool kilim, natural dyes.", prop: "rug", openingAsk: 9500, maxQty: 1, difficulty: 3, trait: "Proud of the craft: insults backfire",
        openingLine: "Nine thousand five hundred lira. My aunt wove this for four months. Every knot is counted.", tryLine: "It's beautiful work. I can do six thousand five hundred, cash." },
      { id: "istanbul-teaset", name: "Tea set", blurb: "Six tulip glasses, saucers and a tray.", prop: "teaset", openingAsk: 1800, maxQty: 3, difficulty: 2, trait: "Likes bundles: buy for the family",
        openingLine: "One thousand eight hundred lira for the set. Six glasses, six saucers, the tray. Tea tastes better from these.", tryLine: "Two sets for two thousand four hundred." },
    ],
  },
  {
    id: "taipei", name: "Raohe Night Market", city: "Taipei", country: "Taiwan", currency: "TWD", tick: 10,
    vendor: "Ah-Wei", vendorStyle: "Fast-talking closer, drops quickly, bores quickly", avatar: "/models/vendor_av10.glb",
    backdrop: "/images/bg_taipei", weather: "night",
    items: [
      { id: "taipei-fan", name: "Folding fan", blurb: "Bamboo ribs, painted paper.", prop: "fan", openingAsk: 380, maxQty: 5, difficulty: 1, trait: "Wants a quick sale",
        openingLine: "Three hundred eighty. Real bamboo, hand-painted. Humid tonight, yes? You want it, you want it now.", tryLine: "Two hundred, and I take it right now." },
      { id: "taipei-poncho", name: "Rain poncho", blurb: "Packaged, one size, bright yellow.", prop: "poncho", openingAsk: 250, maxQty: 5, difficulty: 1, trait: "Typhoon season pitch",
        openingLine: "Two hundred fifty. Typhoon comes Thursday. Everybody buys Thursday, price goes up Thursday.", tryLine: "It's a plastic bag with a hood. One hundred." },
      { id: "taipei-radio", name: "Pocket radio", blurb: "Transistor radio, new batteries.", prop: "radio", openingAsk: 1200, maxQty: 2, difficulty: 2, trait: "Closes hard, hates waiting",
        openingLine: "One thousand two hundred. Classic transistor, new batteries, I tested it myself. Last one, boss.", tryLine: "The dial is loose. Seven hundred." },
    ],
  },
  {
    id: "lisbon", name: "Waterfront Market", city: "Lisbon", country: "Portugal", currency: "EUR", tick: 1,
    vendor: "Rui", vendorStyle: "Relaxed, in no hurry, very stubborn", avatar: "/models/vendor_av14.glb",
    backdrop: "/images/bg_lisbon", weather: "sun",
    items: [
      { id: "lisbon-binoculars", name: "Used binoculars", blurb: "Naval issue, a little worn at the eyecups.", prop: "binoculars", openingAsk: 75, maxQty: 1, difficulty: 3, trait: "Barely moves; patience pays",
        openingLine: "Seventy-five euros. Navy binoculars. You can count the cables on the bridge from here.", tryLine: "The eyecups are worn. Fifty-five?" },
      { id: "lisbon-sardine", name: "Ceramic sardine", blurb: "Hand-painted azulejo pattern.", prop: "sardine", openingAsk: 22, maxQty: 4, difficulty: 2, trait: "Enjoys a chat more than a sale",
        openingLine: "Twenty-two euros. Painted by hand in Alfama. Every sardine is different, like people.", tryLine: "They're lovely. Three for fifty?" },
      { id: "lisbon-compass", name: "Old compass", blurb: "Brass case, needle still true.", prop: "compass", openingAsk: 60, maxQty: 1, difficulty: 2, trait: "Will wait all afternoon",
        openingLine: "Sixty euros. Brass, from a fishing boat. It still finds north faster than your phone.", tryLine: "The glass is cloudy. Forty-two." },
    ],
  },
];

export function findItem(itemId: string): { market: MarketPublic; item: ItemPublic } | null {
  for (const market of MARKETS) {
    const item = market.items.find((i) => i.id === itemId);
    if (item) return { market, item };
  }
  return null;
}
