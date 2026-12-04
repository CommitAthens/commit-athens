/** Στοχευμένες σκηνές: επίθεση Lin, OVERCLOCK, restarts, διατάξεις. */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL || 'http://127.0.0.1:5173/';
const OUT = '/tmp/claude-0/s/592362424350/scratchpad/shots';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
});
const errors = [];

async function page(viewport) {
  const ctx = await browser.newContext({ viewport });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errors.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await pg.goto(URL, { waitUntil: 'load' });
  await sleep(900);
  return { pg, ctx };
}
const state = (pg) => pg.evaluate(() => {
  const s = window.__gpurun.sim;
  return { phase: s.phase, lin: s.linPhase, linLane: s.linLane, lane: s.player.lane,
    charge: s.charge, oc: s.ocActive, chase: s.chase, meters: Math.floor(s.distance),
    cause: s.cause, missed: s.linMissedOnce, state: window.__gpurun.state };
});

/* ---- 1. Η επίθεση της Lin: αποφυγή με αλλαγή λωρίδας ---- */
{
  const { pg, ctx } = await page({ width: 390, height: 844 });
  await pg.click('#btn-play'); await sleep(300); await pg.click('#btn-skip'); await sleep(600);
  // η επίθεση έρχεται νωρίς για τη δοκιμή
  await pg.evaluate(() => { window.__gpurun.sim.linNextAt = window.__gpurun.sim.time + 0.6; });
  let locked = null;
  for (let i = 0; i < 40; i++) {
    const s = await state(pg);
    if (s.lin === 'aim' && locked === null) {
      locked = s.linLane;
      await pg.screenshot({ path: `${OUT}/lin-1-aim.png` });
      console.log('κλείδωσε λωρίδα', locked, '· ο παίκτης στη', s.lane);
      // φεύγουμε έγκαιρα
      if (s.lane === locked) await pg.keyboard.press(locked < 1 ? 'ArrowRight' : 'ArrowLeft');
    }
    if (s.lin === 'strike') { await pg.screenshot({ path: `${OUT}/lin-2-strike.png` }); break; }
    await sleep(100);
  }
  await sleep(500);
  const after = await state(pg);
  console.log('μετά την επίθεση:', JSON.stringify(after));
  await pg.screenshot({ path: `${OUT}/lin-3-miss.png` });
  await ctx.close();
}

/* ---- 2. OVERCLOCK απωθεί την αρπάγη ---- */
{
  const { pg, ctx } = await page({ width: 1440, height: 900 });
  await pg.click('#btn-play'); await sleep(300); await pg.click('#btn-skip'); await sleep(600);
  await pg.evaluate(() => {
    const s = window.__gpurun.sim;
    s.charge = 10;                     // προετοιμασία φόρτισης μόνο για τη δοκιμή
    s.linNextAt = s.time + 0.6;
  });
  let repelled = false, struck = false;
  for (let i = 0; i < 60; i++) {
    const s = await state(pg);
    if (s.lin === 'aim' && s.lane !== s.linLane) {
      await pg.keyboard.press(s.linLane > s.lane ? 'ArrowRight' : 'ArrowLeft');
    }
    if (s.lin === 'aim' && s.lane === s.linLane && !struck) {
      struck = true;
      await pg.keyboard.press('Space');       // ενεργοποίηση μόλις κλειδώσει
      await sleep(120);
      await pg.screenshot({ path: `${OUT}/oc-1-active.png` });
    }
    const ev = await pg.evaluate(() => window.__gpurun.sim.linPhase);
    if (ev === 'recover' && struck) { repelled = true; break; }
    await sleep(100);
  }
  const s2 = await state(pg);
  console.log('OVERCLOCK εναντίον αρπάγης:', JSON.stringify(s2), 'αποκρούστηκε:', repelled);
  await pg.screenshot({ path: `${OUT}/oc-2-after.png` });
  await ctx.close();
}

/* ---- 3. Είκοσι restarts ---- */
{
  const { pg, ctx } = await page({ width: 390, height: 844 });
  await pg.click('#btn-play'); await sleep(300); await pg.click('#btn-skip'); await sleep(400);
  for (let i = 0; i < 20; i++) {
    await pg.evaluate(() => { window.__gpurun.sim.phase = 'over'; });
    await sleep(260);
    await pg.click('#btn-again');
    await sleep(240);
  }
  await sleep(600);
  const fin = await pg.evaluate(() => {
    const s = window.__gpurun.sim;
    return { phase: s.phase, charge: s.charge, chips: s.chips,
      obstacles: s.track.obstacles.length, rows: s.track.rows.length,
      ocDisabled: document.getElementById('btn-oc').disabled,
      dotsOn: document.querySelectorAll('#hud-charge .on').length,
      screens: [...document.querySelectorAll('.screen')].filter(x => !x.classList.contains('hidden')).length };
  });
  console.log('μετά από 20 restarts:', JSON.stringify(fin));
  await ctx.close();
}

/* ---- 4. Διατάξεις ---- */
for (const [name, vp] of Object.entries({
  p360: { width: 360, height: 800 }, p390: { width: 390, height: 844 },
  desk: { width: 1440, height: 900 }, land: { width: 844, height: 390 }
})) {
  const { pg, ctx } = await page(vp);
  await pg.click('#btn-play'); await sleep(250); await pg.click('#btn-skip'); await sleep(2200);
  await pg.screenshot({ path: `${OUT}/layout-${name}.png` });
  const fits = await pg.evaluate(() => {
    const r = (id) => { const e = document.getElementById(id); return e ? e.getBoundingClientRect() : null; };
    const oc = r('btn-oc'), ch = r('hud-charge'), pa = r('btn-pause'), sc = r('hud-score');
    return {
      ocInside: oc && oc.right <= innerWidth + 1 && oc.bottom <= innerHeight + 1 && oc.height >= 44,
      chargeInside: ch && ch.left >= -1 && ch.bottom <= innerHeight + 1,
      pauseInside: pa && pa.right <= innerWidth + 1 && pa.height >= 44,
      noOverlap: oc && ch ? ch.right < oc.left : true,
      scoreTop: sc && sc.top >= 0
    };
  });
  console.log(`${name}:`, JSON.stringify(fits));
  await ctx.close();
}

await browser.close();
console.log('\nσφάλματα:', errors.length, errors.slice(0, 5));
