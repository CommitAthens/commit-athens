import { chromium } from 'playwright';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const OUT = '/tmp/claude-0/s/592362424350/scratchpad/shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const pg = await ctx.newPage();
await pg.goto('http://127.0.0.1:4173/', { waitUntil: 'load' });
await sleep(800);
await pg.click('#btn-play'); await sleep(250); await pg.click('#btn-skip'); await sleep(900);
for (const [name, m] of [['z0', 200], ['z1', 900], ['z2', 1700]]) {
  await pg.evaluate((d) => { const s = window.__gpurun.sim; s.distance = d; s.player.z = -d; s.track.reset(); s.track.ensureAhead(-d); s.phase = "running"; s.chase = "far"; s.track.obstacles = s.track.obstacles.filter(o => o.z < -d - 40); }, m);
  await sleep(2200);
  await pg.screenshot({ path: `${OUT}/zone-${name}.png` });
  const z = await pg.evaluate(() => window.__gpurun.sim.zone);
  console.log(name, '→ ζώνη', z);
}
await browser.close();
