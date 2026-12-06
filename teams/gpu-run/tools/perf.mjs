/** Μέτρηση απόδοσης στο τελικό build (ανάθεση 18). */
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://127.0.0.1:4173/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [label, vp] of Object.entries({
  'κινητό 390x844': { width: 390, height: 844 },
  'desktop 1440x900': { width: 1440, height: 900 }
})) {
  const ctx = await browser.newContext({ viewport: vp });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.goto(URL, { waitUntil: 'load' });
  await sleep(900);
  await pg.click('#btn-play'); await sleep(260); await pg.click('#btn-skip');
  await sleep(1200);
  // μετράμε στο data center, που είναι η βαρύτερη σκηνή
  await pg.evaluate(() => { window.__gpurun.sim.distance = 820; });
  await sleep(1500);
  await pg.evaluate(() => {
    window.__fps = { n: 0, t0: performance.now() };
    const tick = () => { window.__fps.n++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await sleep(3000);
  const base = await pg.evaluate(() => {
    const f = window.__fps; return f.n / ((performance.now() - f.t0) / 1000);
  });
  // ίδια μέτρηση με ενεργό OVERCLOCK
  await pg.evaluate(() => { window.__gpurun.sim.charge = 10; });
  await pg.keyboard.press('Space');
  await pg.evaluate(() => { window.__fps = { n: 0, t0: performance.now() }; });
  await sleep(2500);
  const oc = await pg.evaluate(() => {
    const f = window.__fps; return f.n / ((performance.now() - f.t0) / 1000);
  });
  const st = await pg.evaluate(() => ({
    zone: window.__gpurun.sim.zone,
    obstacles: window.__gpurun.sim.track.obstacles.length,
    chips: window.__gpurun.sim.track.chips.length
  }));
  console.log(`${label}: ${base.toFixed(0)} fps · OVERCLOCK ${oc.toFixed(0)} fps · ζώνη ${st.zone} · εμπόδια ${st.obstacles} · chips ${st.chips} · σφάλματα ${errs.length}`);
  await ctx.close();
}
await browser.close();
