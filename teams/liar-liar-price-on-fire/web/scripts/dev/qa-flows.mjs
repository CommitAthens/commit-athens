// End-to-end browser flows against a deployed preview. Prints PASS/FAIL lines and saves screenshots.
// Usage: node web/scripts/dev/qa-flows.mjs <url> <outDir> <flow>
// Flows: hero, walk, markets, camera, denied, mic, mobile, history
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";

const [url, out, flow] = process.argv.slice(2);
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"];
// FAKE_AUDIO=<wav> feeds a spoken clip as the microphone (the "voice" flow).
const FAKE = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", ...(process.env.FAKE_AUDIO ? [`--use-file-for-fake-audio-capture=${process.env.FAKE_AUDIO}`] : [])];
const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);

async function open({ mobile = false, media = true, deny = false } = {}) {
  const browser = await chromium.launch({ args: [...GL, ...(media ? FAKE : ["--use-fake-device-for-media-stream"])] });
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: mobile,
    isMobile: mobile,
    permissions: deny ? [] : undefined,
  });
  if (deny) {
    await ctx.addInitScript(() => {
      const err = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = err;
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(url, { waitUntil: "networkidle" });
  return { browser, page, errors };
}

const body = (page) => page.evaluate(() => document.body.innerText);
const waitText = (page, re, timeout = 45000) =>
  page.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re.source, { timeout }).then(() => true, () => false);
const shot = (page, n) => page.screenshot({ path: `${out}/${flow}-${n}.png` });

async function startItem(page, marketLabel, itemName) {
  if (marketLabel) await page.getByRole("radio", { name: new RegExp(marketLabel) }).click();
  if (itemName) {
    const card = page.getByRole("button", { name: new RegExp(itemName) });
    if (await card.count()) await card.first().click();
  }
  await page.getByRole("button", { name: "Start bargaining" }).click();
  await page.waitForFunction(() => !document.body.innerText.includes("Setting up"), null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(1500);
}

async function typeTurn(page, text) {
  const input = page.getByLabel("Type your offer");
  await page.waitForFunction(() => {
    const b = document.querySelector('button[aria-label="Send"]');
    return !document.body.innerText.includes("Vendor is thinking");
  });
  await input.fill(text);
  await input.press("Enter");
  await page.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !document.body.innerText.includes("Vendor is thinking"), null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(800);
}

const { browser, page, errors } = await open({ mobile: flow === "mobile", media: flow !== "denied", deny: flow === "denied" });
try {
  if (flow === "hero") {
    await startItem(page);
    check("opening line", (await body(page)).includes("Thirty euros. Look at that rain. You'll be soaked before you reach the square."));
    check("opening ask €30.00", (await body(page)).includes("€30.00"));
    await typeTurn(page, "That handle's scratched. I'll give you twelve.");
    const t = await body(page);
    check("ask falls to €24.00", t.includes("€24.00"));
    check("shows ▼ €6.00 · 20.0%", t.includes("▼ €6.00 · 20.0% off start"));
    check("no demo badge on AI turn", !t.includes("DEMO MODE"));
    await page.getByRole("button", { name: /Accept €24\.00/ }).click();
    const rec = await waitText(page, /Saved/, 30000);
    await page.waitForTimeout(1500);
    await shot(page, "receipt");
    const r = await body(page);
    check("receipt opens", rec);
    check("receipt shows €6.00 saved and 20.0%", r.includes("€6.00") && r.includes("20.0%"), r.match(/Saved[^\n]*\n?[^\n]*/)?.[0]);
    // Replay: tap the first chart point.
    const boxes = (await Promise.all((await page.locator('[role=dialog] svg[role=img] circle').all()).map((c) => c.boundingBox()))).filter(Boolean).sort((a, b) => a.x - b.x);
    if (boxes.length > 1) {
      const first = boxes[0];
      await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
      await page.waitForTimeout(400);
      const r0 = await body(page);
      check("replay: tapping the first point shows the opening line", r0.includes("Thirty euros. Look at that rain."));
      const mid = boxes.find((b) => b.x > first.x + 20);
      await page.mouse.click(mid.x + mid.width / 2, mid.y + mid.height / 2);
      await page.waitForTimeout(400);
      const rr = await body(page);
      check("replay shows what you said", rr.includes("That handle's scratched. I'll give you twelve."));
      check("replay shows vendor reply", /come down to 24/.test(rr));
      await shot(page, "replay");
    } else check("chart points present for replay", false, `found ${boxes.length}`);
    await page.getByRole("button", { name: /Play again/ }).click();
    await page.waitForFunction(() => !document.body.innerText.includes("Setting up"), null, { timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(2000);
    const f = await body(page);
    check("play again: fresh €30.00 ask", f.includes("€30.00") && !f.includes("€24.00"));
    check("play again: transcript reset", !f.includes("That handle's scratched. I'll give you twelve.\n"));
  }

  if (flow === "walk") {
    await startItem(page);
    await typeTurn(page, "Five euros.");
    await page.getByRole("button", { name: /^Walk away$/ }).click();
    const lo = await waitText(page, /LAST OFFER|Walk for good/, 30000);
    await page.waitForTimeout(800);
    await shot(page, "last-offer");
    check("first walk gives a last offer", lo);
    await page.getByRole("button", { name: /Walk for good/ }).click();
    const nd = await waitText(page, /No deal/i, 30000);
    await page.waitForTimeout(1500);
    await shot(page, "no-deal");
    check("second walk ends with no deal receipt", nd);
  }

  if (flow === "markets") {
    for (const [m, item, line] of [
      ["Grand Bazaar", "", "That's too much. I'll give you half."],
      ["Raohe", "", "I'll take two for a better price."],
      ["Waterfront", "", "My friend got one for much less down the street."],
    ]) {
      await startItem(page, m, item);
      const before = await body(page);
      await typeTurn(page, line);
      const after = await body(page);
      check(`${m}: round opens and answers`, after.includes(line) && after.split("\n").length > before.split("\n").length);
      await shot(page, m.split(" ")[0].toLowerCase());
      await page.getByRole("button", { name: "Leave the round" }).first().click();
      await page.waitForTimeout(800);
    }
  }

  if (flow === "camera") {
    await startItem(page);
    await page.getByRole("switch", { name: "Camera" }).click();
    const on = await waitText(page, /Loading face model|No face in view|Smiling|Neutral|Frowning|Raised eyebrows|Starting/, 20000);
    await page.waitForTimeout(6000);
    await shot(page, "on");
    check("camera turns on with a status label", on, (await body(page)).match(/Loading face model…|No face in view|Smiling|Neutral|Frowning|Raised eyebrows/)?.[0]);
    await page.getByRole("switch", { name: "Camera" }).click();
    await page.waitForTimeout(500);
    check("camera turns off", (await body(page)).includes("Camera off"));
  }

  if (flow === "denied") {
    await startItem(page);
    await page.getByRole("switch", { name: "Camera" }).click();
    await page.waitForTimeout(1500);
    check("camera denied message", (await body(page)).includes("Camera blocked"));
    await page.keyboard.down("Space");
    await page.waitForTimeout(300);
    const notice = (await body(page)).includes("Before the microphone turns on");
    check("mic notice before first use", notice);
    if (notice) await page.getByRole("button", { name: "Got it" }).click();
    await page.keyboard.up("Space");
    await page.keyboard.down("Space");
    await page.waitForTimeout(800);
    await page.keyboard.up("Space");
    await page.waitForTimeout(500);
    check("mic denied falls back to typing", (await body(page)).includes("Mic off: type below"));
    await typeTurn(page, "That handle's scratched. I'll give you twelve.");
    await page.getByRole("button", { name: /Accept/ }).click();
    check("full round without camera or mic", await waitText(page, /Saved/, 30000));
    await shot(page, "receipt");
  }

  if (flow === "mic") {
    await startItem(page);
    await page.keyboard.down("Space");
    await page.waitForTimeout(300);
    if ((await body(page)).includes("Before the microphone turns on")) await page.getByRole("button", { name: "Got it" }).click();
    await page.keyboard.up("Space");
    await page.waitForTimeout(300);
    await page.keyboard.down("Space");
    const listening = await waitText(page, /Listening…/, 5000);
    check("SPACE hold shows Listening…", listening);
    await page.waitForTimeout(1800);
    await shot(page, "listening");
    await page.keyboard.up("Space");
    const trans = await waitText(page, /Transcribing…|Vendor is thinking|Didn't catch that|YOU/, 8000);
    check("release moves to Transcribing", trans);
    await page.waitForTimeout(6000);
    const t = await body(page);
    check("fake-mic tone ends in a clear outcome", /Didn't catch that|Pace:|Transcription is down/.test(t), t.match(/Didn't catch that[^\n]*|Pace:[^\n]*|Transcription is down[^\n]*/)?.[0]);
    const scrollY = await page.evaluate(() => window.scrollY);
    check("SPACE did not scroll the page", scrollY === 0);
  }

  if (flow === "voice") {
    // Needs FAKE_AUDIO with the hero line; the clip loops from the moment the mic opens.
    await startItem(page);
    await page.keyboard.down("Space");
    await page.waitForTimeout(300);
    if ((await body(page)).includes("Before the microphone turns on")) await page.getByRole("button", { name: "Got it" }).click();
    await page.keyboard.up("Space");
    await page.keyboard.down("Space");
    await page.waitForTimeout(Number(process.env.HOLD_MS ?? 3900));
    await page.keyboard.up("Space");
    const said = await waitText(page, /YOU\s*\S/, 30000);
    await page.waitForFunction(() => !document.body.innerText.includes("Vendor is thinking"), null, { timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await shot(page, "after");
    const t = await body(page);
    console.log("VOICE:", t.match(/YOU[^\n]*\n?[^\n]*/g)?.join(" || "), "|", t.match(/Pace:[^\n]*/)?.[0], "|", t.match(/Sounds[^\n]*/)?.[0]);
    check("spoken turn transcribed into the transcript", said);
    check("voice readout shows Pace · Volume · Tone", /Pace: .*Volume: .*Tone: /.test(t));
    check("spoken hero line moves price to €24.00", t.includes("€24.00"));
  }

  if (flow === "mobile") {
    await shot(page, "selector");
    await startItem(page);
    await shot(page, "round");
    await typeTurn(page, "That handle's scratched. I'll give you twelve.");
    await shot(page, "after-turn");
    const t = await body(page);
    check("mobile: price on top shows €24.00", t.includes("€24.00"));
    check("mobile: hold to talk visible", await page.getByRole("button", { name: /Hold to talk|Microphone/ }).isVisible());
    await page.getByRole("button", { name: "Chart and transcript" }).click();
    await page.waitForTimeout(500);
    await shot(page, "sheet");
    check("mobile: sheet shows transcript", (await body(page)).includes("That handle's scratched"));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    check("mobile: no horizontal overflow", !overflow);
  }

  if (flow === "history") {
    await startItem(page);
    await typeTurn(page, "Twenty.");
    await page.getByRole("button", { name: /Accept/ }).click();
    await waitText(page, /Saved/, 30000);
    await page.getByRole("button", { name: "Close receipt" }).waitFor({ state: "visible", timeout: 10000 });
    await page.getByRole("button", { name: "Close receipt" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden", timeout: 5000 });
    await page.getByRole("button", { name: "Leave the round" }).first().click();
    await page.getByRole("button", { name: /History/ }).click();
    await page.waitForTimeout(500);
    await shot(page, "drawer");
    const t = await body(page);
    check("history lists the round", t.includes("UMBRELLA/MONASTIRAKI"));
    await page.locator('aside[aria-label="Round history"] li button').first().click();
    check("history opens the receipt", await waitText(page, /Saved|Floor/, 5000));
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: /History/ }).click();
    check("history survives reload", (await body(page)).includes("UMBRELLA/MONASTIRAKI"));
  }
} catch (e) {
  check(`flow ${flow} crashed`, false, String(e).slice(0, 300));
  await shot(page, "crash").catch(() => {});
}
const relevant = errors.filter((e) => !/favicon|Clock|DevTools|third-party/i.test(e));
check(`${flow}: no page errors`, relevant.length === 0, relevant.slice(0, 3).join(" | ").slice(0, 400));
console.log(results.join("\n"));
await browser.close();
