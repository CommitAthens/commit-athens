// Dev page: cycles through every fx/hud piece. ?only=dialogs|storm|graffiti|dark|hud
import { stage, ease, Aborted } from '../src/renderer/stage.js';
import { FakeDialog, FAKE_DIALOG_KINDS, spawnDialogStorm, Graffiti, GRAFFITI_KINDS, DarkWebPanel } from '../src/renderer/fx.js';
import { FightHud, BetPrompt, Scoreboard, toast, comicText } from '../src/renderer/hud.js';
import { sfx } from '../src/renderer/sfx.js';

stage.init(document.getElementById('c'));
const only = new URLSearchParams(location.search).get('only');
const t0 = performance.now();
const log = (m) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${m}`);
window.addEventListener('error', (e) => console.error('ERR', e.message, e.filename, e.lineno));
window.addEventListener('unhandledrejection', (e) => console.error('UNHANDLED', e.reason && e.reason.stack));

async function dialogs() {
  for (let page = 0; page < FAKE_DIALOG_KINDS.length; page += 6) {
    const kinds = FAKE_DIALOG_KINDS.slice(page, page + 6);
    log('dialogs ' + kinds.join(','));
    const ds = kinds.map((kind, i) => new FakeDialog({ kind, x: 30 + (i % 3) * 410, y: 40 + Math.floor(i / 3) * 210, delay: i * 0.08 }));
    await stage.wait(2.2);
    await ds[0].flutter();
    await Promise.all(ds.map((d, i) => stage.wait(i * 0.08).then(() => d.tear())));
  }
}

async function storm() {
  log('storm');
  const ds = spawnDialogStorm(7, { x: 40, y: 40, w: stage.w - 80, h: stage.h - 80 });
  await stage.wait(2.2);
  for (const d of ds) { d.tear(); await stage.wait(0.1); }
  await stage.wait(1.2);
}

async function graffiti() {
  log('graffiti');
  const cols = ['#ff3b3b', '#ff3b3b', '#ffd23f', '#3dff7a', '#ff5ad1', '#ff3b3b', '#ff8a00', '#ff3b3b', '#ffffff'];
  const specs = [
    { kind: 'tag', text: 'ROGUE WAS HERE', x: 330, y: 120 },
    { kind: 'tag', text: 'skill issue', x: 950, y: 120, size: 64 },
    { kind: 'moustache', x: 180, y: 330 },
    { kind: 'crown', x: 470, y: 330 },
    { kind: 'arrow', text: 'this guy', x: 880, y: 400 },
    { kind: 'stickman', x: 1130, y: 330 },
    { kind: 'scribble', x: 220, y: 580 },
    { kind: 'clown', x: 560, y: 590 },
    { kind: 'horns', x: 1000, y: 620 },
  ];
  const gs = specs.map((s, i) => new Graffiti({ ...s, color: cols[i] }));
  sfx.play('spray');
  await Promise.all(gs.map((g, i) => stage.wait(i * 0.1).then(() => stage.tween(g, { progress: 1 }, 1.6, ease.inOut))));
  await stage.wait(1.4);
  log('wiping');
  // mop half of them with wipe() circles, wipeAll() the rest
  await Promise.all(gs.map(async (g, i) => {
    if (i % 2) return g.wipeAll(0.9);
    const b = g.bbox();
    for (let yy = b.y; yy < b.y + b.h + 30 && !g.dead; yy += 26)
      for (let xx = b.x; xx < b.x + b.w + 30 && !g.dead; xx += 40) { g.wipe(xx, yy, 36); await stage.wait(0.012); }
  }));
  log('cleared ' + gs.map((g) => g.cleared.toFixed(2)).join(' '));
  await stage.wait(0.6);
}

async function dark() {
  log('dark');
  const p = new DarkWebPanel({ x: stage.w / 2 - 210, y: 220, files: ['resume_FINAL_final2.pdf', 'tax_return_2019.pdf', 'cat_in_bread.jpg', 'diary_do_not_read.txt', 'startup_idea_#47.md', 'mixtape.mp3', 'secret.zip', 'more.png'] });
  await p.open();
  for (let i = 0; i < 4; i++) await p.addBid();
  await stage.wait(0.8);
  await p.sold('cat_in_bread.jpg');
  await p.sold('diary_do_not_read.txt');
  await stage.wait(0.8);
  await p.seize();
}

async function hud() {
  log('hud');
  const sb = new Scoreboard({ rogue: 2, good: 1, betsWon: 1, betsLost: 0 });
  sb.show();
  const h = new FightHud({ rogueName: 'Rogue', goodName: 'Goodie' });
  await h.show();
  await h.round('ROUND 1');
  const bet = new BetPrompt({ seconds: 3 });
  const ans = await bet.ask();
  log('bet -> ' + ans);
  for (const [side, hp, txt] of [['good', 80, 'POW!'], ['rogue', 70, 'BONK'], ['good', 55, 'WHAM!'], ['good', 20, 'OOF'], ['rogue', 60, 'SLAP']]) {
    h.set(side, hp);
    sfx.play('punch');
    comicText(txt, side === 'good' ? stage.w * 0.62 : stage.w * 0.38, stage.h * 0.6, { color: side === 'good' ? '#ff3b3b' : '#3b9dff' });
    toast(side === 'good' ? 'the good one felt that' : 'rogue: "that was a warm-up"', { color: side === 'good' ? '#3b9dff' : '#ff3b3b' });
    await stage.wait(0.7);
  }
  h.set('good', 0);
  await h.ko('rogue');
  sb.set({ rogue: 3 });
  await h.hide();
  toast('Tip: you can slap them. Please slap them.');
  await stage.wait(1.5);
}

const parts = { dialogs, storm, graffiti, dark, hud };
(async () => {
  try {
    if (only) await parts[only]();
    else for (const k of Object.keys(parts)) await parts[k]();
    log('done');
  } catch (e) {
    if (e instanceof Aborted) log('aborted');
    else console.error('FAIL', e && e.stack);
  }
})();
