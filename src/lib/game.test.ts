import { beforeEach, describe, expect, it } from "vitest";
import { NO_WISH_LABEL, NO_WISH_TEXT, ONLINE_WINDOW_MS, SUBMIT_GRACE_MS } from "./config";
import { endGivePhase, endWishPhase, restartGame, savePicks, saveWish, setReveal, updateSettings } from "./game";
import { matchGift } from "./gift-emoji";
import { createRoom, GameError, joinRoom, startGame, viewRoom } from "./lobby";
import { MemoryStore } from "./store/memory";
import type { RoomView, Session } from "./types";

// One fake clock shared by the store (presence) and the game rules.
let now: number;
let store: MemoryStore;
let code: string;
let host: Session;
let bo: Session;
let cy: Session;

beforeEach(async () => {
  now = 1_000_000;
  store = new MemoryStore(() => now);
  const created = await createRoom(store, "Ana", undefined, now);
  code = created.room.code;
  host = created.session;
  bo = (await joinRoom(store, code, "Bo", undefined, now)).session;
  cy = (await joinRoom(store, code, "Cy", undefined, now)).session;
});

async function expectError(p: Promise<unknown>, errorCode: string) {
  await expect(p).rejects.toBeInstanceOf(GameError);
  await expect(p).rejects.toMatchObject({ code: errorCode });
}

const view = (s: Session) => viewRoom(store, code, s.token, now);
/** The emoji a wish becomes in the pool. */
const emojiOf = (text: string) => (text === NO_WISH_LABEL ? "🤐" : matchGift(text).emoji);
const wish = (s: Session, text: string, done = false) => saveWish(store, code, s.token, { text, done }, now);
const start = () => startGame(store, code, host.token, now);
/** Advances the clock, with everyone's page polling along the way (so the host stays online). */
async function pass(ms: number, pollers: Session[] = [host, bo, cy]) {
  const step = 1_000;
  for (let t = 0; t < ms; t += step) {
    now += Math.min(step, ms - t);
    for (const s of pollers) await view(s);
  }
}

describe("timer settings", () => {
  it("defaults to a 2:00 timer", async () => {
    expect((await view(host)).settings).toEqual({ timerEnabled: true, phaseSeconds: 120 });
  });

  it("the host can change it in the lobby only", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    expect((await view(bo)).settings.timerEnabled).toBe(false);
    await updateSettings(store, code, host.token, { timerEnabled: true, phaseSeconds: 60 });
    expect((await view(bo)).settings).toEqual({ timerEnabled: true, phaseSeconds: 60 });
    await expectError(updateSettings(store, code, bo.token, { timerEnabled: false }), "not_host");
    await expectError(updateSettings(store, code, host.token, { phaseSeconds: 7 }), "invalid_settings");
    await start();
    await expectError(updateSettings(store, code, host.token, { timerEnabled: false }), "game_started");
  });
});

describe("Phase 1: wishes", () => {
  it("starting opens Phase 1 with the timer running", async () => {
    await start();
    const v = await view(bo);
    expect(v.phase).toBe("wish");
    expect(v.remainingMs).toBe(120_000);
    expect(v.myWish).toBeNull();
  });

  it("starting without a timer has no deadline", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    expect((await view(bo)).remainingMs).toBeNull();
  });

  it("enforces the 20-character limit and needs text to be done", async () => {
    await start();
    await expectError(wish(bo, "x".repeat(21)), "wish_too_long");
    await expect(wish(bo, "🎁".repeat(20))).resolves.toBeTruthy();
    await expectError(wish(bo, "   ", true), "empty_wish");
  });

  it("only you can see your wish; others see only that you're done", async () => {
    await start();
    await wish(bo, "a red bike", true);
    const mine = await view(bo);
    expect(mine.myWish).toMatchObject({ text: "a red bike", done: true });
    const theirs = await view(cy);
    expect(theirs.myWish).toBeNull();
    expect(JSON.stringify(theirs)).not.toContain("red bike");
    expect(theirs.players.find((p) => p.id === bo.playerId)?.done).toBe(true);
    expect(theirs.players.find((p) => p.id === cy.playerId)?.done).toBe(false);
  });

  it("drafts are saved and can be edited after Done", async () => {
    await start();
    await wish(bo, "so");
    expect((await view(bo)).myWish).toMatchObject({ text: "so", done: false });
    await wish(bo, "socks", true);
    await wish(bo, "wool socks", false); // editing again un-marks Done until resubmitted
    expect((await view(bo)).myWish).toMatchObject({ text: "wool socks", done: false });
  });

  it("ends as soon as everyone is done", async () => {
    await start();
    await wish(host, "tea", true);
    await wish(bo, "bike", true);
    expect((await view(bo)).phase).toBe("wish");
    await wish(cy, "book", true);
    const v = await view(bo);
    expect(v.phase).toBe("give");
    expect(v.myWish).toMatchObject({ text: "bike", done: true });
    expect(v.remainingMs).toBe(120_000); // Phase 2 gets its own timer
  });

  it("when time runs out, drafts count and empty wishes are auto-filled", async () => {
    await start();
    await wish(host, "tea", true);
    await wish(bo, "half-typed draft");
    await pass(120_000 + SUBMIT_GRACE_MS);
    expect((await view(host)).phase).toBe("give");
    expect((await view(bo)).myWish).toMatchObject({ text: "half-typed draft", done: true });
    expect((await view(cy)).myWish).toMatchObject({ text: NO_WISH_TEXT, autoFilled: true });
  });

  it("accepts a submission within the grace period, not after", async () => {
    await start();
    await pass(120_000);
    await expect(wish(bo, "just in time", true)).resolves.toBeTruthy();
    now += SUBMIT_GRACE_MS;
    await expectError(wish(cy, "too late", true), "phase_over");
  });

  it("the host can end the phase early; others can't", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await wish(bo, "bike", true);
    await expectError(endWishPhase(store, code, bo.token, now), "not_host");
    await endWishPhase(store, code, host.token, now);
    expect((await view(cy)).myWish?.text).toBe(NO_WISH_TEXT);
    await expectError(endWishPhase(store, code, host.token, now), "wrong_phase");
  });

  it("freezes the timer while the host is away and resumes when they're back", async () => {
    await start();
    await pass(30_000);
    expect((await view(bo)).remainingMs).toBe(90_000);

    // The host's phone sleeps for 3 minutes; the others keep polling.
    await pass(180_000, [bo, cy]);
    const during = await view(bo);
    expect(during.phase).toBe("wish");
    expect(during.paused).toBe(true);
    // Frozen from when the host was first seen as away.
    expect(during.remainingMs).toBeGreaterThanOrEqual(90_000 - ONLINE_WINDOW_MS - 1_000);

    // The host comes back: the timer resumes where it stopped.
    const back = await view(host);
    expect(back.paused).toBe(false);
    expect(back.remainingMs).toBe(during.remainingMs);
  });
});

describe("Phase 2: guess who wished for what", () => {
  /** Ana wishes "tea", Bo "a red bike", Cy "book"; Phase 2 starts. */
  async function toGive(timer = true) {
    if (!timer) await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    for (const [s, w] of [[host, "tea"], [bo, "a red bike"], [cy, "book"]] as const) await wish(s, w, true);
  }
  const pick = (s: Session, picks: Record<string, unknown>, done = false) =>
    savePicks(store, code, s.token, { picks, done }, now);
  /** Pool gift ID for a wish, as a player sees it (by its emoji: the text isn't sent). */
  const idOf = (v: RoomView, text: string) => v.pool.find((g) => g.emoji === emojiOf(text))!.id;
  /** `s`'s answer that is fully right. */
  async function rightAnswers(s: Session) {
    const v = await view(s);
    const wishes: Record<string, string> = { [host.playerId]: "tea", [bo.playerId]: "a red bike", [cy.playerId]: "book" };
    return Object.fromEntries(v.players.filter((p) => p.id !== s.playerId).map((p) => [p.id, idOf(v, wishes[p.id])]));
  }

  it("turns every wish into a pool gift with an emoji; you get everyone's but your own", async () => {
    await toGive();
    const v = await view(bo);
    expect(v.phase).toBe("give");
    expect(v.pool.map((g) => g.emoji).sort()).toEqual(["📚", "🍵"].sort());
    expect(v.pool.map((g) => g.n)).toEqual([null, null]);
    expect(JSON.stringify(v.pool)).not.toContain("ownerId");
    expect(JSON.stringify(v.pool)).not.toContain("🚲"); // your own wish isn't in your copy
  });

  it("is the total pool: duplicate wishes stay separate gifts, and either copy scores", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await wish(host, "socks", true);
    await wish(bo, "Socks!", true);
    await wish(cy, "tea", true);
    const v = await view(cy);
    const socks = v.pool.filter((g) => g.emoji === "🧦");
    expect(socks).toHaveLength(2); // never deduped
    expect(new Set(socks.map((g) => g.id)).size).toBe(2);
    expect(socks.map((g) => g.n)).toEqual([1, 2]); // numbered so they can be told apart
    // Cy places each sock separately, the "wrong" way round: both still count.
    await savePicks(store, code, cy.token, { picks: { [host.playerId]: socks[0].id, [bo.playerId]: socks[1].id }, done: true }, now);
    await endGivePhase(store, code, host.token);
    await setReveal(store, code, host.token, { index: 3 });
    expect((await view(bo)).reveal!.scores!.find((s) => s.name === "Cy")?.points).toBe(2);
  });

  it("keeps a missing wish in the pool as 🤐", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await wish(host, "tea", true);
    await endWishPhase(store, code, host.token, now);
    expect((await view(host)).pool.filter((g) => g.emoji === "🤐")).toHaveLength(2);
  });

  it("sends only emojis in Phase 2: no wish text anywhere in the view", async () => {
    await toGive();
    const v = await view(cy);
    const json = JSON.stringify({ ...v, myWish: null }); // your own wish is yours to see
    for (const text of ["tea", "a red bike", "book", "confident"]) expect(json).not.toContain(`"${text}"`);
    expect(json).not.toContain("red bike");
    expect(Object.keys(v.pool[0]).sort()).toEqual(["emoji", "id", "n"]);
  });

  it("saves drafts; each gift goes to one player, never your own wish", async () => {
    await toGive();
    const v = await view(bo);
    await pick(bo, { [cy.playerId]: idOf(v, "tea") });
    expect((await view(bo)).myPicks).toEqual({ [cy.playerId]: { giftId: idOf(v, "tea") } });
    await expectError(pick(bo, { [cy.playerId]: idOf(v, "tea"), [host.playerId]: idOf(v, "tea") }), "invalid_pick");
    await expectError(pick(bo, { [bo.playerId]: idOf(v, "tea") }), "invalid_pick");
    await expectError(pick(bo, { [cy.playerId]: "made-up" }), "invalid_pick");
    const ownId = (await view(cy)).pool.find((g) => g.emoji === "🚲")!.id;
    await expectError(pick(bo, { [cy.playerId]: ownId }), "invalid_pick");
    await expectError(savePicks(store, code, bo.token, { picks: ["x"] }, now), "invalid_pick");
  });

  it("Done needs a gift for every other player; editing un-marks Done", async () => {
    await toGive();
    const v = await view(bo);
    await expectError(pick(bo, { [cy.playerId]: idOf(v, "tea") }, true), "picks_missing");
    await pick(bo, await rightAnswers(bo), true);
    expect((await view(cy)).players.find((p) => p.id === bo.playerId)?.done).toBe(true);
    await pick(bo, { [cy.playerId]: idOf(v, "tea") });
    expect((await view(cy)).players.find((p) => p.id === bo.playerId)?.done).toBe(false);
  });

  it("nobody sees anyone else's picks", async () => {
    await toGive();
    await pick(bo, await rightAnswers(bo), true);
    expect((await view(cy)).myPicks).toEqual({});
  });

  it("ends as soon as everyone is done", async () => {
    await toGive();
    for (const s of [host, bo]) await pick(s, await rightAnswers(s), true);
    expect((await view(bo)).phase).toBe("give");
    await pick(cy, await rightAnswers(cy), true);
    const v = await view(bo);
    expect(v.phase).toBe("done");
    expect(v.remainingMs).toBeNull();
  });

  it("when time runs out, drafts count and the rest are placed at random", async () => {
    await toGive();
    await view(host); // the host's page is open, so the timer runs
    const v = await view(bo);
    await pick(bo, { [cy.playerId]: idOf(v, "tea") });
    await pass(120_000 + SUBMIT_GRACE_MS);
    expect((await view(host)).phase).toBe("done");
    const picks = (await view(bo)).myPicks;
    expect(picks[cy.playerId]).toEqual({ giftId: idOf(v, "tea") });
    expect(picks[host.playerId]).toEqual({ giftId: idOf(v, "book"), autoPicked: true });
    for (const s of [host, bo, cy]) expect(Object.keys((await view(s)).myPicks)).toHaveLength(2);
  });

  it("closes after the grace period", async () => {
    await toGive();
    await pass(120_000);
    await expect(pick(bo, {})).resolves.toBeTruthy();
    now += SUBMIT_GRACE_MS;
    await expectError(pick(cy, {}), "phase_over");
  });

  it("the host can end it early; others can't; it can't end twice", async () => {
    await toGive(false);
    await expectError(endGivePhase(store, code, bo.token), "not_host");
    await endGivePhase(store, code, host.token);
    expect((await view(bo)).phase).toBe("done");
    expect(Object.values((await view(cy)).myPicks).every((p) => p.autoPicked)).toBe(true);
    await expectError(endGivePhase(store, code, host.token), "wrong_phase");
  });

  it("ending Phase 1 twice can't end Phase 2 by accident", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await endWishPhase(store, code, host.token, now);
    await expectError(endWishPhase(store, code, host.token, now), "wrong_phase");
    expect((await view(bo)).phase).toBe("give");
  });
});

describe("reveal, scores and restart", () => {
  const reveal = (s: Session, index: unknown) => setReveal(store, code, s.token, { index });
  const idOf = (v: RoomView, text: string) => v.pool.find((g) => g.emoji === emojiOf(text))!.id;

  /**
   * Ana "tea", Bo "a red bike", Cy has no wish (🤐).
   * Ana: both right (2). Bo: both wrong (0). Cy: runs out of time, all auto (0).
   */
  async function toReveal() {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await wish(host, "tea", true);
    await wish(bo, "a red bike", true);
    await endWishPhase(store, code, host.token, now);
    const a = await view(host);
    await savePicks(store, code, host.token, { picks: { [bo.playerId]: idOf(a, "a red bike"), [cy.playerId]: idOf(a, NO_WISH_LABEL) }, done: true }, now);
    const b = await view(bo);
    await savePicks(store, code, bo.token, { picks: { [host.playerId]: idOf(b, NO_WISH_LABEL), [cy.playerId]: idOf(b, "tea") }, done: true }, now);
    await endGivePhase(store, code, host.token);
  }

  it("isn't sent before Phase 2 ends", async () => {
    await start();
    expect((await view(bo)).reveal).toBeNull();
    await expectError(reveal(host, 1), "wrong_phase");
  });

  it("shows each player's wish and what everyone sent them, marking correct guesses", async () => {
    await toReveal();
    await reveal(host, 1);
    const r = (await view(cy)).reveal!;
    expect(r).toMatchObject({ index: 1, total: 3, maxPoints: 2, scores: null });
    const boEntry = r.entries[1];
    expect(boEntry).toMatchObject({ name: "Bo", wish: { text: "a red bike", emoji: "🚲" }, wishAutoFilled: false });
    expect(boEntry.guesses.find((g) => g.fromName === "Ana")).toMatchObject({ gift: { text: "a red bike" }, correct: true });
    const fromCy = boEntry.guesses.find((g) => g.fromName === "Cy")!;
    expect(fromCy).toMatchObject({ autoPicked: true, correct: false });
  });

  it("only sends players revealed so far, and scores only on the summary", async () => {
    await toReveal();
    const first = await view(bo);
    expect(first.reveal!.entries).toHaveLength(1);
    expect(first.reveal!.scores).toBeNull();
    expect(first.reveal!.entries.map((e) => e.name)).toEqual(["Ana"]);
    expect(JSON.stringify(first.reveal)).not.toContain(bo.playerId + '","name":"Bo","wish');
  });

  it("scores one point per gift sent to the right player; auto-placed gifts never score", async () => {
    await toReveal();
    await reveal(host, 3);
    const scores = (await view(bo)).reveal!.scores!;
    expect(scores.map((s) => [s.name, s.points, s.winner])).toEqual([
      ["Ana", 2, true],
      ["Bo", 0, false],
      ["Cy", 0, false],
    ]);
  });

  it("ties share the win, and nobody wins with zero", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await endWishPhase(store, code, host.token, now); // everyone 🤐: all gifts look the same
    for (const s of [host, bo, cy]) {
      const v = await view(s);
      const others = v.players.filter((p) => p.id !== s.playerId);
      await savePicks(store, code, s.token, { picks: Object.fromEntries(others.map((p, i) => [p.id, v.pool[i].id])), done: true }, now);
    }
    await reveal(host, 3);
    const scores = (await view(bo)).reveal!.scores!;
    expect(scores.every((s) => s.points === 2 && s.winner)).toBe(true);

    // A fresh game where nobody places anything: no winner.
    await restartGame(store, code, host.token);
    await start();
    await endWishPhase(store, code, host.token, now);
    await endGivePhase(store, code, host.token);
    await reveal(host, 3);
    expect((await view(bo)).reveal!.scores!.some((s) => s.winner)).toBe(false);
  });

  it("only the host moves the reveal, one valid step at a time; a double tap is harmless", async () => {
    await toReveal();
    await expectError(reveal(bo, 1), "not_host");
    for (const bad of [-1, 4, 1.5, "1", undefined]) await expectError(reveal(host, bad), "invalid_reveal");
    await reveal(host, 1);
    await reveal(host, 1);
    expect((await view(bo)).reveal!.index).toBe(1);
  });

  it("restart: host only, after the game; back to the lobby with the same players and a clean slate", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await expectError(restartGame(store, code, host.token), "wrong_phase");
    await toRevealFromWish();
    await expectError(restartGame(store, code, bo.token), "not_host");
    await restartGame(store, code, host.token);
    await restartGame(store, code, host.token); // double tap
    const v = await view(bo);
    expect(v).toMatchObject({ phase: "lobby", myWish: null, myPicks: {}, pool: [], reveal: null, remainingMs: null });
    expect(v.players.map((p) => p.name)).toEqual(["Ana", "Bo", "Cy"]);
    expect(v.settings.timerEnabled).toBe(false);
    // The room is open again: someone new can join, and the host can start.
    await joinRoom(store, code, "Di", undefined, now);
    await start();
    expect((await view(bo)).phase).toBe("wish");
  });

  /** From an already-started game: finish both phases quickly. */
  async function toRevealFromWish() {
    await endWishPhase(store, code, host.token, now);
    await endGivePhase(store, code, host.token);
  }
});
