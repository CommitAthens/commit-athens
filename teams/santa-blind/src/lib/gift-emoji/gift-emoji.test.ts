import { describe, expect, it } from "vitest";
import { GIFT_FALLBACK_EMOJI, GIFT_LOW_CONFIDENCE_MESSAGE } from "../config";
import { BLOCKED_EMOJIS } from "./blocklist";
import { getCloseMatches, SequenceMatcher } from "./difflib";
import { giftToEmoji, matchGift } from "./index";
import parity from "./parity.json";
import synonyms from "./synonyms.json";
import unicodeEmoji from "./unicode-emoji.json";

// A fully-qualified RGI emoji: rejects plain symbols like ⚯ and 🖯, and "☂" without U+FE0F.
const RGI = new RegExp("^\\p{RGI_Emoji}$", "v");
const base = (e: string) => e.replace(/[️\u{1F3FB}-\u{1F3FF}]/gu, "");
const blocked = new Set(BLOCKED_EMOJIS.map(base));

describe("matchGift: spec cases", () => {
  it.each([
    ["bike", "🚲"],
    ["Socks", "🧦"],
    ["books", "📚"],
    ["penguin", "🐧"],
    ["trumpet", "🎺"],
    ["bicyle", "🚲"],
    ["headfones", "🎧"],
    ["skatebord", "🛹"],
    ["chocolat", "🍫"],
    ["spaceship", "🚀"],
    ["umbrella", "☂️"],
  ])("%s → %s, confident", (input, emoji) => {
    expect(matchGift(input)).toEqual({ emoji, confident: true, message: null });
  });

  it.each(["xyz", "kombucha"])("%s → a real emoji, not confident, with the message", (input) => {
    const r = matchGift(input);
    expect(r.confident).toBe(false);
    expect(r.message).toBe(GIFT_LOW_CONFIDENCE_MESSAGE);
    expect(r.emoji).toMatch(RGI);
  });

  it("empty input → 🎁, not confident", () => {
    for (const input of ["", "   ", "!!!"]) {
      expect(matchGift(input)).toEqual({
        emoji: GIFT_FALLBACK_EMOJI,
        confident: false,
        message: GIFT_LOW_CONFIDENCE_MESSAGE,
      });
    }
  });

  it("giftToEmoji returns just the emoji", () => {
    expect(giftToEmoji("bike")).toBe("🚲");
  });
});

describe("only real emojis", () => {
  it("every Unicode-table emoji is a real (RGI) emoji", () => {
    for (const [name, emoji] of unicodeEmoji as [string, string][]) {
      expect(emoji, name).toMatch(RGI);
    }
  });

  it("every curated emoji is a real (RGI) emoji and none is blocked", () => {
    for (const group of Object.values(synonyms as Record<string, Record<string, string>>)) {
      for (const emoji of Object.keys(group)) {
        expect(emoji).toMatch(RGI);
        expect(blocked.has(base(emoji)), emoji).toBe(false);
      }
    }
  });

  it("never returns ⚯, 🖯 or other plain symbols from the mixed blocks", () => {
    const table = (unicodeEmoji as [string, string][]).map(([, e]) => base(e));
    for (const junk of ["⚯", "🖯", "☊", "🗀", "🞀", "🤀"]) expect(table).not.toContain(junk);
  });

  it("returns real emojis for a spread of odd inputs", () => {
    for (const input of ["asdfgh", "zz", "1234", "e-reader", "ps5", "q", "glorp blorp", "café", "jouet"]) {
      expect(matchGift(input).emoji, input).toMatch(RGI);
    }
  });
});

describe("port matches the Python reference", () => {
  type Case = { input: string; emoji: string; confident: boolean };
  // Skipped, because they are intentional differences: phrases (several words are
  // handled differently) and cases where the reference returns a blocked emoji or a plain symbol.
  const realTable = new Set((unicodeEmoji as [string, string][]).map(([, e]) => base(e)));
  const curated = new Set(
    Object.values(synonyms as Record<string, Record<string, string>>).flatMap((g) => Object.keys(g).map(base)),
  );
  const cases = (parity as Case[]).filter(
    (c) =>
      !/\S\s+\S/.test(c.input) &&
      !blocked.has(base(c.emoji)) && (realTable.has(base(c.emoji)) || curated.has(base(c.emoji))),
  );

  it("has enough cases to mean something", () => {
    expect(cases.length).toBeGreaterThan(1000);
  });

  it("same emoji and confidence for every single-word case", () => {
    const mismatches = cases
      .map((c) => ({ ...c, got: matchGift(c.input) }))
      .filter((c) => base(c.got.emoji) !== base(c.emoji) || c.got.confident !== c.confident)
      .map((c) => `${JSON.stringify(c.input)}: want ${c.emoji} ${c.confident}, got ${c.got.emoji} ${c.got.confident}`);
    expect(mismatches).toEqual([]);
  });
});

describe("difflib port", () => {
  // Values from CPython's difflib.
  it.each([
    ["abcd", "bcde", 0.75],
    ["bicyle", "bicycle", 0.9230769230769231],
    ["headfones", "headphones", 0.8421052631578947],
    ["kombucha", "combat", 0.5714285714285714],
    ["", "", 1],
  ])("ratio(%s, %s) = %f", (a, b, r) => {
    expect(new SequenceMatcher(a, b).ratio()).toBe(r);
  });

  it("get_close_matches orders ties by the larger string", () => {
    expect(getCloseMatches("ab", ["ax", "ay", "az"], 3, 0).map((m) => m.key)).toEqual(["az", "ay", "ax"]);
  });
});

describe("deliberate changes from the reference", () => {
  it("blocked emojis are never returned", () => {
    for (const input of ["pistol", "bomb", "poo", "coffin", "middle finger", "🖕", "🖕🏽", "💩", "skull"]) {
      const emoji = matchGift(input).emoji;
      expect(blocked.has(base(emoji)), `${input} → ${emoji}`).toBe(false);
      expect(emoji).toMatch(RGI);
    }
  });

  it("folds accents instead of deleting them", () => {
    expect(matchGift("Café").emoji).not.toBe("🧣");
    expect(matchGift("chocolaté").emoji).toBe("🍫");
    expect(matchGift("BÍKE").emoji).toBe("🚲");
  });

  it("uses a typed emoji as the gift", () => {
    expect(matchGift("🚲")).toEqual({ emoji: "🚲", confident: true, message: null });
    expect(matchGift("a 🎸 please").emoji).toBe("🎸");
    expect(matchGift("☂").emoji).toBe("☂️");
    expect(matchGift("🇬🇷").emoji).toBe("🇬🇷");
  });

  it("non-Latin text still falls back with the message", () => {
    expect(matchGift("ποδήλατο")).toEqual({
      emoji: GIFT_FALLBACK_EMOJI,
      confident: false,
      message: GIFT_LOW_CONFIDENCE_MESSAGE,
    });
  });
});

describe("several words", () => {
  it.each([
    ["red bike", "🚲"],
    ["a new bike", "🚲"],
    ["bike for dad", "🚲"],
    ["nice watch", "⌚"],
    ["lego set", "🧱"],
    ["toy car", "🚗"],
    ["teddy bear", "🧸"],
    ["board game", "🎲"],
    ["gift card", "💳"],
    ["blue skatebord", "🛹"],
    ["hot dog", "🌭"],
  ])("%s → %s, confident", (input, emoji) => {
    expect(matchGift(input)).toMatchObject({ emoji, confident: true });
  });

  it("stays low-confidence when no word matches well", () => {
    expect(matchGift("zorp blix").confident).toBe(false);
  });

  it("is fast enough to run while typing", () => {
    const start = performance.now();
    matchGift("qwzx plorb vrenk");
    expect(performance.now() - start).toBeLessThan(250);
  });
});
