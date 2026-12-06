/**
 * Πραγματική διαδρομή σε browser (ανάθεση 20).
 * Ανοίγει το παιχνίδι, παίζει με πλήκτρα, βγάζει στιγμιότυπα και μαζεύει
 * σφάλματα κονσόλας. Δεν είναι μέρος του παιχνιδιού.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL || 'http://127.0.0.1:5173/';
const OUT = process.env.OUT || '/tmp/claude-0/s/592362424350/scratchpad/shots';
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  small: { width: 360, height: 800 },
  desk: { width: 1440, height: 900 },
  land: { width: 844, height: 390 }
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const logs = [];

async function session(name, viewport, script) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => {
    const t = `${name}:${m.type()}: ${m.text()}`;
    logs.push(t);
    if (m.type() === 'error') errors.push(t);
  });
  page.on('pageerror', e => errors.push(`${name}:pageerror: ${e.message}`));
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(1200);
  await script(page, name);
  await ctx.close();
}

const shot = async (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

/** Διαβάζει την κατάσταση από το DOM, όχι από εσωτερικά του παιχνιδιού. */
const hud = (page) => page.evaluate(() => ({
  score: document.getElementById('hud-score')?.textContent,
  meters: document.getElementById('hud-meters')?.textContent,
  zone: document.getElementById('hud-zone')?.textContent,
  charge: document.querySelectorAll('#hud-charge .on').length,
  ocDisabled: document.getElementById('btn-oc')?.disabled,
  warnVisible: !document.getElementById('hud-warn')?.classList.contains('hidden'),
  screen: [...document.querySelectorAll('.screen')].find(s => !s.classList.contains('hidden'))?.id || 'none',
  hudHidden: document.getElementById('hud')?.classList.contains('hidden')
}));

// ---------- 1. τίτλος → εισαγωγή → παιχνίδι ----------
await session('phone', VIEWPORTS.phone, async (page, name) => {
  await shot(page, `${name}-1-title`);
  await page.click('#btn-play');
  await sleep(900);
  await shot(page, `${name}-2-intro1`);
  await sleep(2600);
  await shot(page, `${name}-3-intro2`);
  await sleep(2400);
  await shot(page, `${name}-4-intro3`);
  await sleep(2600);
  const s1 = await hud(page);
  console.log('μετά την εισαγωγή:', JSON.stringify(s1));

  // παίζουμε λίγο: μαζεύουμε chips και κάνουμε κινήσεις
  await sleep(1500);
  await shot(page, `${name}-5-run`);
  await page.keyboard.press('ArrowRight');
  await sleep(700);
  await page.keyboard.press('ArrowUp');
  await sleep(900);
  await shot(page, `${name}-6-jump`);
  await page.keyboard.press('ArrowDown');
  await sleep(500);
  await shot(page, `${name}-7-slide`);
  const s2 = await hud(page);
  console.log('στο τρέξιμο:', JSON.stringify(s2));

  // παύση και επιστροφή
  await page.keyboard.press('Escape');
  await sleep(400);
  const paused = await hud(page);
  console.log('παύση:', JSON.stringify(paused));
  await shot(page, `${name}-8-pause`);
  await page.click('#btn-resume');
  await sleep(600);

  // αφήνουμε να χτυπήσει δύο φορές για να δούμε το τέλος
  for (let i = 0; i < 70; i++) {
    await sleep(250);
    const st = await hud(page);
    if (st.screen === 'screen-over') break;
  }
  const over = await hud(page);
  console.log('τέλος:', JSON.stringify(over));
  await shot(page, `${name}-9-over`);
  const texts = await page.evaluate(() => ({
    cause: document.getElementById('over-cause')?.textContent,
    line: document.getElementById('over-line')?.textContent,
    score: document.getElementById('over-score')?.textContent,
    best: document.getElementById('over-best')?.textContent
  }));
  console.log('κείμενα τέλους:', JSON.stringify(texts));

  // διπλό «Ξανά»: πρέπει να φτιάξει μία μόνο παρτίδα
  await page.click('#btn-again');
  await page.click('#btn-again');
  await sleep(1400);
  const again = await hud(page);
  console.log('μετά από διπλό Ξανά:', JSON.stringify(again));
  await shot(page, `${name}-10-restart`);
});

// ---------- 2. μεγάλη οθόνη, μακρά παρτίδα, OVERCLOCK ----------
await session('desk', VIEWPORTS.desk, async (page, name) => {
  await page.click('#btn-play');
  await sleep(500);
  await page.click('#btn-skip');
  await sleep(600);
  await shot(page, `${name}-1-run`);

  // παίζουμε με απλή λογική ώστε να επιβιώσουμε και να γεμίσει η μπάρα
  const deadline = Date.now() + 45000;
  let ocUsed = false, zonesSeen = new Set();
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => {
      const g = window.__gpurun;
      if (!g) return null;
      return { lane: g.sim.player.lane, z: g.sim.player.z, speed: g.sim.speed,
        charge: g.sim.charge, oc: g.sim.ocActive, phase: g.sim.phase, zone: g.sim.zone,
        obstacles: g.sim.track.obstacles.filter(o => !o.destroyed && o.z < g.sim.player.z && o.z > g.sim.player.z - 60)
          .map(o => ({ lane: o.lane, kind: o.kind, d: g.sim.player.z - o.z })),
        lin: g.sim.linPhase, linLane: g.sim.linLane };
    });
    if (!st) break;
    zonesSeen.add(st.zone);
    if (st.phase === 'over') break;
    if (st.charge >= 10 && !ocUsed) { await page.keyboard.press('Space'); ocUsed = true; }

    // απλή αποφυγή
    const mine = st.obstacles.filter(o => o.lane === st.lane).sort((a, b) => a.d - b.d)[0];
    if (mine && mine.d < st.speed * 1.4) {
      if (mine.kind === 'rack') {
        const free = [-1, 0, 1].filter(l => Math.abs(l - st.lane) === 1)
          .find(l => !st.obstacles.some(o => o.lane === l && o.kind === 'rack' && Math.abs(o.d - mine.d) < 12));
        if (free !== undefined) await page.keyboard.press(free > st.lane ? 'ArrowRight' : 'ArrowLeft');
      } else if (mine.d < st.speed * 0.32) {
        await page.keyboard.press(mine.kind === 'arm' ? 'ArrowDown' : 'ArrowUp');
      }
    }
    if (st.lin === 'aim' && st.linLane === st.lane) {
      await page.keyboard.press(st.lane < 1 ? 'ArrowRight' : 'ArrowLeft');
    }
    await sleep(60);
  }
  const fin = await page.evaluate(() => ({
    meters: Math.floor(window.__gpurun.sim.distance), zone: window.__gpurun.sim.zone,
    chips: window.__gpurun.sim.chips, phase: window.__gpurun.sim.phase
  }));
  console.log('μακρά παρτίδα:', JSON.stringify(fin), 'ζώνες:', [...zonesSeen].join(','), 'OC:', ocUsed);
  await shot(page, `${name}-2-late`);
});

// ---------- 3. διατάξεις ----------
for (const [name, vp] of Object.entries({ small: VIEWPORTS.small, land: VIEWPORTS.land })) {
  await session(name, vp, async (page, n) => {
    await shot(page, `${n}-1-title`);
    await page.click('#btn-play');
    await sleep(400);
    await page.click('#btn-skip');
    await sleep(2500);
    await shot(page, `${n}-2-run`);
    const st = await hud(page);
    console.log(`${n}:`, JSON.stringify(st));
  });
}

await browser.close();
console.log('\n=== σφάλματα κονσόλας:', errors.length, '===');
for (const e of errors.slice(0, 10)) console.log(' ', e);
process.exit(errors.length ? 1 : 0);
