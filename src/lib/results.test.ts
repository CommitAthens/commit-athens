import { describe, expect, it } from "vitest";
import { buildResults, isCorrectGift } from "./results";
import { toView } from "./lobby";
import type { Gift, Room, Wish } from "./types";

const wish = (text: string, extra: Partial<Wish> = {}): Wish => ({ text, done: true, updatedAt: 0, ...extra });
const gift = (text: string, extra: Partial<Gift> = {}): Gift => ({
  text,
  emoji: "🎁",
  confident: true,
  updatedAt: 0,
  ...extra,
});

describe("isCorrectGift", () => {
  it.each([
    ["socks", "socks", true],
    ["Socks ", "socks", true], // same wording, any case or spacing
    ["sock", "socks", true], // same emoji 🧦
    ["a red bicycle", "bike", true], // same emoji 🚲
    ["teddy bear", "book", false],
    ["zzqxv", "zzqxv", true], // identical wording counts even when the matcher is guessing
    ["zzqxv", "qqwvb", false], // two guesses never count as the same emoji
  ])("%s → wish %s: %s", (g, w, expected) => {
    expect(isCorrectGift(gift(g), wish(w))).toBe(expected);
  });

  it("never counts gifts the game picked, or the 'no wish' placeholder", () => {
    expect(isCorrectGift(gift("socks", { autoPicked: true }), wish("socks"))).toBe(false);
    expect(isCorrectGift(gift("socks"), wish("socks", { autoFilled: true }))).toBe(false);
    expect(isCorrectGift(undefined, wish("socks"))).toBe(false);
    expect(isCorrectGift(gift("socks"), undefined)).toBe(false);
  });
});

function room(overrides: Partial<Room> = {}): Room {
  const players = ["Ana", "Bo", "Cy"].map((name, i) => ({ id: name.toLowerCase(), name, isHost: i === 0, joinedAt: i }));
  return {
    code: "ABCDE",
    hostPlayerId: "ana",
    phase: "done",
    players,
    settings: { timerEnabled: false, phaseSeconds: 120 },
    phaseEndsAt: null,
    pausedAt: null,
    wishes: { ana: wish("bike"), bo: wish("socks"), cy: wish("🤐 (no wish)", { autoFilled: true }) },
    gives: {
      ana: { done: true, gifts: { bo: gift("sock", { emoji: "🧦" }), cy: gift("book", { emoji: "📚" }) } },
      bo: { done: true, gifts: { ana: gift("a red bicycle", { emoji: "🚲" }), cy: gift("cat", { emoji: "🐱" }) } },
      cy: {
        done: true,
        gifts: { ana: gift("cat", { emoji: "🐱" }), bo: gift("socks", { emoji: "🧦", autoPicked: true }) },
      },
    },
    createdAt: 0,
    startedAt: 0,
    version: 1,
    ...overrides,
  };
}

describe("buildResults", () => {
  it("gives the giver a point per gift that matches the recipient's wish", () => {
    const r = buildResults(room());
    expect(r.players.map((p) => [p.name, p.points, p.winner])).toEqual([
      ["Ana", 1, true],
      ["Bo", 1, true],
      ["Cy", 0, false], // the auto-picked socks don't score
    ]);
    expect(r.players.find((p) => p.id === "cy")!.wish).toBeNull();
    expect(r.players.find((p) => p.id === "ana")!.wish).toEqual({ text: "bike", emoji: "🚲" });
    expect(r.gifts).toHaveLength(6);
    expect(r.gifts.find((g) => g.from === "bo" && g.to === "ana")).toMatchObject({ correct: true, emoji: "🚲" });
    expect(r.gifts.find((g) => g.from === "cy" && g.to === "bo")).toMatchObject({ correct: false, autoPicked: true });
  });

  it("names no winner when nobody scored", () => {
    const r = buildResults(room({ wishes: { ana: wish("kite"), bo: wish("kite"), cy: wish("kite") } }));
    expect(r.players.every((p) => p.points === 0 && !p.winner)).toBe(true);
  });
});

describe("results in the room view", () => {
  it("are sent only once the game is over", () => {
    expect(toView(room({ phase: "give" }), "ana", {}, 0).results).toBeNull();
    const done = toView(room(), "bo", {}, 0).results;
    expect(done?.gifts).toHaveLength(6); // everyone's gifts, not just the viewer's
  });
});
