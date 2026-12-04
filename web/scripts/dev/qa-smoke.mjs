// Browser smoke test against a deployed preview: selector, opening the hero round, a typed turn.
// Usage: node web/scripts/dev/qa-smoke.mjs <url> <outDir> [desktop|mobile]
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";

const [url, out, size = "desktop"] = process.argv.slice(2);
const vp = size === "mobile" ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const browser = await chromium.launch({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, hasTouch: size === "mobile", isMobile: size === "mobile" });
const logs = [];
page.on("console", (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => logs.push(`pageerror: ${e.message}`));
const shot = (n) => page.screenshot({ path: `${out}/${size}-${n}.png` });

await page.goto(url, { waitUntil: "networkidle" });
await shot("1-selector");
await page.getByRole("button", { name: "Start bargaining" }).click();
await page.waitForFunction(() => !document.body.innerText.includes("Setting up"), null, { timeout: 90000 }).catch(() => logs.push("scene: still loading after 90s"));
await page.waitForTimeout(2500);
await shot("2-round");
const dbg = await page.evaluate(() => (window).__stall?.debug?.() ?? null);
logs.push(`debug: ${JSON.stringify(dbg)}`);
const input = page.getByLabel("Type your offer");
await input.fill("That handle's scratched. I'll give you twelve.");
await input.press("Enter");
await page.waitForFunction(() => /€24\.00/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => logs.push("turn: €24 not seen"));
await page.waitForTimeout(2500);
await shot("3-after-turn");
const demo = await page.evaluate(() => [...document.querySelectorAll("span[title]")].map((e) => e.getAttribute("title")).join(" / "));
logs.push(`demo reason: ${demo}`);
const text = await page.evaluate(() => document.body.innerText);
logs.push(`text: ${text.slice(0, 1500).replace(/\n+/g, " | ")}`);
console.log(logs.join("\n"));
await browser.close();
