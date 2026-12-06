import { chromium } from 'playwright';
const URL = process.env.URL || 'http://127.0.0.1:4173/';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('requestfailed', r => errs.push('αποτυχία αιτήματος: ' + r.url() + ' ' + (r.failure()?.errorText || '')));
await pg.goto(URL, { waitUntil: 'load' });
await sleep(800);
await pg.click('#btn-play'); await sleep(250); await pg.click('#btn-skip'); await sleep(900);
const rows = [];
for (const [name, meters] of [['εργοστάσιο', 120], ['data center', 900], ['μητρική', 1700]]) {
  await pg.evaluate((m) => { window.__gpurun.sim.distance = m; }, meters);
  await sleep(1600);
  // τρέχουμε την προσομοίωση 600 βήματα και μετράμε χρόνο CPU
  const r = await pg.evaluate(() => {
    const g = window.__gpurun;
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) g.sim.fixedStep(1 / 120);
    const simMs = performance.now() - t0;
    const info = document.querySelector('canvas');
    void info;
    return { simMs: simMs / 600, zone: g.sim.zone,
      obstacles: g.sim.track.obstacles.length, chips: g.sim.track.chips.length };
  });
  const gl = await pg.evaluate(() => {
    const el = document.getElementById('debug');
    void el;
    return window.__renderStats || null;
  });
  rows.push({ name, ...r, gl });
}
for (const r of rows) {
  console.log(`${r.name}: προσομοίωση ${r.simMs.toFixed(3)} ms/βήμα · εμπόδια ${r.obstacles} · chips ${r.chips}` +
    (r.gl ? ` · draw ${r.gl.calls} · τρίγωνα ${r.gl.tris}` : ''));
}
console.log('σφάλματα:', errs.length);
for (const e of errs.slice(0, 6)) console.log('  ', e);
await browser.close();
