/**
 * Γράφει το βίντεο εισαγωγής στο src/assets/intro.mp4.
 * Χρήση: npm run record:intro   (χρειάζεται εγκατεστημένο Google Chrome)
 *
 * Ξεκινά δικό του Vite server, ανοίγει το tools/intro-video/ σε Chrome και
 * καταγράφει σε πραγματικό χρόνο εικόνα και ήχο με MediaRecorder (mp4).
 */
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = fileURLToPath(new URL('../src/assets/intro.mp4', import.meta.url));

const server = await createServer({ root, server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const { port } = server.httpServer.address();

const browser = await chromium.launch({
  channel: 'chrome',
  headless: false,                       // πραγματική GPU και σταθερός ρυθμός καρέ
  args: ['--autoplay-policy=no-user-gesture-required', '--window-size=1280,800']
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  page.on('console', m => console.log(m.text()));
  page.on('pageerror', e => { throw e; });
  await page.goto(`http://127.0.0.1:${port}/tools/intro-video/index.html`);
  await page.waitForFunction(() => window.__recordIntro);
  const b64 = await page.evaluate(() => window.__recordIntro());
  writeFileSync(out, Buffer.from(b64, 'base64'));
  console.log('έγραψε', out);
} finally {
  await browser.close();
  await server.close();
}
