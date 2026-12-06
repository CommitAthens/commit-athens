// Captures the deck's screenshots from the live bargain.io site.
// Usage: node deck/scripts/capture.mjs [url] [outDir]
import { chromium } from "/usr/local/lib/node_modules/playwright/index.mjs";

const url = process.argv[2] ?? "https://bargain-io.rork.app";
const out = process.argv[3] ?? "deck/public/images";
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const hideBadge = () =>
  page.addStyleTag({ content: `a[href*="rork.com"], [class*="rork-badge"], #rork-badge { display:none !important; }` }).catch(() => {});
const shot = async (name) => {
  await hideBadge();
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const t = el.textContent?.trim() ?? "";
      if (/^Built with\s*Rork/.test(t) && el.getBoundingClientRect().width < 260) el.style.display = "none";
    }
  });
  await page.screenshot({ path: `${out}/${name}.png` });
};
const idle = (re) => page.waitForFunction((s) => !new RegExp(s).test(document.body.innerText), re, { timeout: 90000 }).catch(() => {});

await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
// Dismiss the "Built with Rork" badge with its close button (bottom right).
await page.mouse.click(1246, 767);
await page.waitForTimeout(500);
await shot("deck-selector");
await page.getByRole("button", { name: "Start bargaining" }).click();
await idle("Setting up");
await page.waitForTimeout(2500);
const input = page.getByLabel("Type your offer");
await idle("Vendor is thinking");
await input.fill("That handle's scratched. I'll give you twelve.");
await input.press("Enter");
await page.waitForTimeout(1500);
await idle("Vendor is thinking");
await page.waitForTimeout(2500);
await shot("deck-bargaining");
await page.getByRole("button", { name: /Accept €/ }).click();
await page.waitForFunction(() => document.body.innerText.includes("Saved"), null, { timeout: 30000 });
await page.waitForTimeout(1500);
await shot("deck-receipt");
console.log(await page.evaluate(() => document.body.innerText.slice(0, 400)));
await browser.close();
