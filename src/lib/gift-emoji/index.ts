/**
 * Gift → emoji matcher. The only entry point is `matchGift(text)`.
 *
 * A TypeScript port of the teammate's Python reference (scripts/gift_emoji.py).
 * For a single word it gives the same emoji and the same confidence as the
 * reference (the parity tests check ~1,000 words), with these deliberate changes:
 *  - Emojis are always real (RGI) emojis: U+FE0F is added where an emoji needs it
 *    to render as one, and plain symbols are dropped (done in unicode-emoji.json).
 *  - Blocked emojis (blocklist.ts) are never returned.
 *  - Accents are folded ("café" → "cafe") instead of deleted, and a typed emoji
 *    is used as the gift as-is.
 *  - Several words: see `matchGift`.
 *
 * Curated synonyms live in synonyms.json. After editing it, run
 * `npm run gen:gift-emoji` to refresh the parity fixture.
 */
import {
  GIFT_FALLBACK_EMOJI,
  GIFT_LOW_CONFIDENCE_MESSAGE,
  GIFT_MATCH_THRESHOLD,
} from "../config";
import { BLOCKED_EMOJIS } from "./blocklist";
import { getCloseMatches, SequenceMatcher } from "./difflib";
import synonyms from "./synonyms.json";
import unicodeEmoji from "./unicode-emoji.json";

export type GiftMatch = {
  emoji: string;
  /** False when the emoji is only a best guess. */
  confident: boolean;
  /** GIFT_LOW_CONFIDENCE_MESSAGE when not confident, otherwise null. */
  message: string | null;
};

/** Strips U+FE0F and skin tones, so "🖕🏽" and "☠️" compare equal to the blocklist entries. */
function baseEmoji(emoji: string): string {
  return emoji.replace(/[️\u{1F3FB}-\u{1F3FF}]/gu, "");
}
const BLOCKED = new Set(BLOCKED_EMOJIS.map(baseEmoji));
const isBlocked = (emoji: string) => BLOCKED.has(baseEmoji(emoji));

// Words that are never indexed on their own (from the reference).
const STOPWORDS = new Set(["with", "and", "of", "the", "in", "on", "a", "face", "sign", "symbol", "black", "white"]);

type Index = {
  gift: Map<string, string>;
  all: Map<string, string>;
  giftKeys: string[];
  allKeys: string[];
};
let index: Index | null = null;

/** Built on first use, in the same order as the reference so word claims match. */
function getIndex(): Index {
  if (index) return index;
  const gift = new Map<string, string>();
  for (const group of Object.values(synonyms as Record<string, Record<string, string>>)) {
    for (const [emoji, words] of Object.entries(group)) {
      for (const w of words.split(/\s+/).filter(Boolean)) gift.set(w, emoji);
    }
  }
  // Shorter, more specific names claim words first ("car" → 🚗, not a longer name).
  const entries = (unicodeEmoji as [string, string][])
    .filter(([, emoji]) => !isBlocked(emoji))
    .sort((x, y) => x[0].length - y[0].length);
  const unicode = new Map<string, string>();
  for (const [name, emoji] of entries) if (!unicode.has(name)) unicode.set(name, emoji);
  for (const [name, emoji] of entries) {
    for (const w of name.replace(/-/g, " ").split(/\s+/)) {
      if (w.length > 2 && !STOPWORDS.has(w) && !unicode.has(w)) unicode.set(w, emoji);
    }
  }
  // Curated words override Unicode names.
  const all = new Map(unicode);
  for (const [w, emoji] of gift) all.set(w, emoji);
  index = { gift, all, giftKeys: [...gift.keys()], allKeys: [...all.keys()] };
  return index;
}

/** Folds accents, lowercases, then keeps only a-z, 0-9, spaces and hyphens. */
export function normalizeGift(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .trim();
}

function singulars(word: string): string[] {
  const out = [word];
  if (word.endsWith("ies")) out.push(word.slice(0, -3) + "y");
  if (word.endsWith("es")) out.push(word.slice(0, -2));
  if (word.endsWith("s")) out.push(word.slice(0, -1));
  return [...new Set(out)];
}

/** How a single word matched. Higher tiers win when choosing between words. */
const Tier = { Guess: 1, UnicodeExact: 2, CuratedTypo: 3, CuratedExact: 4 } as const;
type WordMatch = { emoji: string; confident: boolean; tier: number; score: number };

/** The reference pipeline, for one normalized word. Null only if nothing matches at all. */
function matchWord(word: string): WordMatch | null {
  const { gift, all, giftKeys, allKeys } = getIndex();
  const candidates = singulars(word);

  // 1. Exact hit (curated words first, then Unicode names / name words).
  for (const w of candidates) {
    const emoji = all.get(w);
    if (emoji) {
      const tier = gift.has(w) ? Tier.CuratedExact : Tier.UnicodeExact;
      return { emoji, confident: true, tier, score: 1 };
    }
  }
  // 2. Close typo of a curated gift word ("bicyle" → bicycle).
  for (const w of candidates) {
    const [m] = getCloseMatches(w, giftKeys, 1, GIFT_MATCH_THRESHOLD);
    if (m) return { emoji: gift.get(m.key)!, confident: true, tier: Tier.CuratedTypo, score: m.score };
  }
  // 3. Best guess across everything, no cutoff: always picks something.
  let best: string | null = null;
  let bestScore = 0;
  for (const w of candidates) {
    for (const { key } of getCloseMatches(w, allKeys, 1, 0)) {
      const score = new SequenceMatcher(w, key).ratio();
      if (score > bestScore) {
        best = key;
        bestScore = score;
      }
    }
  }
  if (!best) return null;
  return { emoji: all.get(best)!, confident: bestScore >= GIFT_MATCH_THRESHOLD, tier: Tier.Guess, score: bestScore };
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** The first emoji the player typed themselves (e.g. from the phone's emoji keyboard), if any. */
function typedEmoji(text: string): string | null {
  for (const { segment } of segmenter.segment(text)) {
    let emoji: string | null = null;
    if (/\p{Emoji_Presentation}|\p{Regional_Indicator}{2}/u.test(segment)) {
      emoji = segment;
    } else if (/^\P{ASCII}/u.test(segment) && /\p{Extended_Pictographic}/u.test(segment) && /\p{Emoji}/u.test(segment)) {
      // A symbol that is an emoji but shows as text by default, like "☂": force emoji style.
      emoji = segment.includes("️") ? segment : segment + "️";
    }
    if (emoji && !isBlocked(emoji)) return emoji;
  }
  return null;
}

function result(emoji: string, confident: boolean): GiftMatch {
  return { emoji, confident, message: confident ? null : GIFT_LOW_CONFIDENCE_MESSAGE };
}

/**
 * Turns a typed gift into one emoji. Never throws and always returns an emoji.
 *
 * - A typed emoji is used as-is (confident).
 * - One word: the reference pipeline, unchanged.
 * - Several words ("a red bike"): the whole phrase if it matches exactly, then
 *   the phrase without spaces ("teddy bear" → "teddybear"). Otherwise each word
 *   is matched and the best wins: exact curated > curated typo > exact Unicode
 *   name > guess, then by similarity; on a tie the later word wins, since
 *   English puts the noun last ("red bike" → 🚲).
 */
export function matchGift(text: string, fallback: string = GIFT_FALLBACK_EMOJI): GiftMatch {
  const typed = typedEmoji(text);
  if (typed) return result(typed, true);

  const words = normalizeGift(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return result(fallback, false);

  const phrase = words.join(" ");
  const units = words.length === 1 ? [phrase] : [phrase, words.join(""), ...words];
  let best: WordMatch | null = null;
  for (const [i, unit] of units.entries()) {
    const m = matchWord(unit);
    if (!m) continue;
    // A whole-phrase exact hit ("hot dog", "teddy bear") beats any single word.
    if (i < 2 && (m.tier === Tier.CuratedExact || m.tier === Tier.UnicodeExact)) return result(m.emoji, true);
    if (!best || m.tier > best.tier || (m.tier === best.tier && m.score >= best.score)) best = m;
  }
  return best ? result(best.emoji, best.confident) : result(fallback, false);
}

/** Just the emoji. */
export function giftToEmoji(text: string, fallback: string = GIFT_FALLBACK_EMOJI): string {
  return matchGift(text, fallback).emoji;
}

/**
 * A random gift from the curated list, used when a giver runs out of time (FR17).
 * Every curated emoji is equally likely; the text is its first synonym ("sock").
 */
export function randomGift(random: () => number = Math.random): { text: string; emoji: string } {
  const choices = Object.values(synonyms as Record<string, Record<string, string>>).flatMap((group) =>
    Object.entries(group).map(([emoji, words]) => ({ emoji, text: words.split(/\s+/)[0] })),
  );
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}
