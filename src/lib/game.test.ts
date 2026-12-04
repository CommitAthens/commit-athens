import { beforeEach, describe, expect, it } from "vitest";
import { NO_WISH_TEXT, ONLINE_WINDOW_MS, SUBMIT_GRACE_MS } from "./config";
import { endGivePhase, endWishPhase, saveGifts, saveWish, updateSettings } from "./game";
import synonyms from "./gift-emoji/synonyms.json";
import { createRoom, GameError, joinRoom, startGame, viewRoom } from "./lobby";
import { MemoryStore } from "./store/memory";
import type { Gift, Session } from "./types";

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

describe("Phase 2: give", () => {
  const curatedEmojis = new Set(
    Object.values(synonyms as Record<string, Record<string, string>>).flatMap((g) => Object.keys(g)),
  );
  const give = (s: Session, gifts: Record<string, unknown>, done = false) =>
    saveGifts(store, code, s.token, { gifts, done }, now);
  /** Gets everyone through Phase 1 quickly. */
  async function toGive(timer = true) {
    if (!timer) await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    for (const [s, w] of [[host, "tea"], [bo, "bike"], [cy, "book"]] as const) await wish(s, w, true);
  }
  const gifts = async (s: Session) => (await view(s)).myGifts;

  it("can't give before Phase 2", async () => {
    await start();
    await expectError(give(bo, { [cy.playerId]: "socks" }), "phase_over");
  });

  it("works out the emoji on the server and saves drafts as you type", async () => {
    await toGive();
    await give(bo, { [cy.playerId]: "bicyle" });
    expect((await gifts(bo))[cy.playerId]).toMatchObject({ text: "bicyle", emoji: "🚲", confident: true });
    await give(bo, { [host.playerId]: "kombucha" });
    expect((await gifts(bo))[host.playerId]).toMatchObject({ text: "kombucha", confident: false });
    // Clearing the text removes the gift.
    await give(bo, { [host.playerId]: "  " });
    expect((await gifts(bo))[host.playerId]).toBeUndefined();
  });

  it("ignores an emoji sent by the browser", async () => {
    await toGive();
    await saveGifts(store, code, bo.token, { gifts: { [cy.playerId]: "socks" }, emoji: "💣" } as never, now);
    expect((await gifts(bo))[cy.playerId].emoji).toBe("🧦");
  });

  it("only gives to the other players, within the 20-character limit", async () => {
    await toGive();
    await expectError(give(bo, { [bo.playerId]: "socks" }), "invalid_recipient");
    await expectError(give(bo, { "not-a-player": "socks" }), "invalid_recipient");
    await expectError(give(bo, { [cy.playerId]: "x".repeat(21) }), "gift_too_long");
    await expectError(saveGifts(store, code, bo.token, { gifts: ["socks"] }, now), "invalid_recipient");
  });

  it("Done needs a gift for every other player", async () => {
    await toGive();
    await expectError(give(bo, { [cy.playerId]: "socks" }, true), "gifts_missing");
    await give(bo, { [cy.playerId]: "socks", [host.playerId]: "mug" }, true);
    expect((await view(cy)).players.find((p) => p.id === bo.playerId)?.done).toBe(true);
  });

  it("nobody sees gifts they didn't give, or anyone's wish", async () => {
    await toGive();
    await give(bo, { [cy.playerId]: "skateboard", [host.playerId]: "mug" }, true);
    const theirs = await view(cy);
    expect(theirs.myGifts).toEqual({});
    expect(JSON.stringify(theirs)).not.toContain("skateboard");
    expect(JSON.stringify(theirs)).not.toContain("bike");
  });

  it("editing after Done un-marks Done until resubmitted", async () => {
    await toGive();
    await give(bo, { [cy.playerId]: "socks", [host.playerId]: "mug" }, true);
    await give(bo, { [cy.playerId]: "wool socks" });
    expect((await view(cy)).players.find((p) => p.id === bo.playerId)?.done).toBe(false);
    expect((await gifts(bo))[cy.playerId].text).toBe("wool socks");
  });

  it("ends as soon as everyone is done", async () => {
    await toGive();
    await give(host, { [bo.playerId]: "bike", [cy.playerId]: "book" }, true);
    await give(bo, { [host.playerId]: "tea", [cy.playerId]: "lego" }, true);
    expect((await view(bo)).phase).toBe("give");
    await give(cy, { [host.playerId]: "cake", [bo.playerId]: "guitar" }, true);
    const v = await view(bo);
    expect(v.phase).toBe("done");
    expect(v.remainingMs).toBeNull();
    expect(v.myGifts[cy.playerId]).toMatchObject({ text: "lego", emoji: "🧱" });
  });

  it("when time runs out, drafts count and missing gifts are auto-picked", async () => {
    await toGive();
    await give(bo, { [cy.playerId]: "half-typed" });
    await pass(120_000 + SUBMIT_GRACE_MS);
    expect((await view(host)).phase).toBe("done");
    const bos = await gifts(bo);
    expect(bos[cy.playerId]).toMatchObject({ text: "half-typed" });
    expect(bos[cy.playerId].autoPicked).toBeUndefined();
    const picked: Gift = bos[host.playerId];
    expect(picked.autoPicked).toBe(true);
    expect(curatedEmojis.has(picked.emoji)).toBe(true);
    // Everyone ends up with a gift from everyone else.
    for (const s of [host, bo, cy]) expect(Object.keys(await gifts(s))).toHaveLength(2);
  });

  it("closes after the grace period", async () => {
    await toGive();
    await pass(120_000);
    await expect(give(bo, { [cy.playerId]: "just in time" })).resolves.toBeTruthy();
    now += SUBMIT_GRACE_MS;
    await expectError(give(cy, { [bo.playerId]: "too late" }), "phase_over");
  });

  it("the host can end it early; others can't; it can't end twice", async () => {
    await toGive(false);
    await expectError(endGivePhase(store, code, bo.token, now), "not_host");
    await endGivePhase(store, code, host.token, now);
    expect((await view(bo)).phase).toBe("done");
    expect(Object.values(await gifts(cy)).every((g) => g.autoPicked)).toBe(true);
    await expectError(endGivePhase(store, code, host.token, now), "wrong_phase");
  });

  it("ending Phase 1 twice can't end Phase 2 by accident", async () => {
    await updateSettings(store, code, host.token, { timerEnabled: false });
    await start();
    await endWishPhase(store, code, host.token, now);
    await expectError(endWishPhase(store, code, host.token, now), "wrong_phase");
    expect((await view(bo)).phase).toBe("give");
  });
});
