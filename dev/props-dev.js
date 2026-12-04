// Dev page for props.js: loops through every prop so snapshots can judge it.
import { stage, Z, ease } from '../src/renderer/stage.js';
import {
  GhostFile, Stash, Destroyer, Tombstone,
  Sign, Mop, SprayCan, Shield, Coffee, Broom, Megaphone, Wrench,
} from '../src/renderer/props.js';

stage.init(document.getElementById('c'));
const G = stage.ground;
const log = (...a) => console.log(...a);

const NAMES = [
  'final_final_v3.docx', 'taxes_2019_REAL.pdf', 'definitely_not_passwords.txt', 'IMG_4032.png',
  'untitled(7).zip', 'budget.xlsx', 'todo.md', 'script.py',
];

// ---- held items row ----
const items = [
  ['Sign', new Sign({ text: 'LEAVE MY FILES ALONE' })],
  ['Mop', new Mop()],
  ['SprayCan', new SprayCan({ color: '#ff3b3b' })],
  ['Shield', new Shield()],
  ['Coffee', new Coffee()],
  ['Broom', new Broom()],
  ['Megaphone', new Megaphone()],
  ['Wrench', new Wrench()],
];
stage.add({
  z: Z.PROP,
  update() {},
  draw(ctx) {
    items.forEach(([label, it], i) => {
      const x = 80 + i * 160, y = 130;
      const wob = Math.sin(stage.time * 2 + i) * 0.1;
      it.draw(ctx, x, y, wob, i % 2 ? -1 : 1);
      ctx.fillStyle = '#e33';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
      ctx.font = '600 12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = x < stage.w / 2 ? '#222' : '#eee';
      ctx.fillText(label + (i % 2 ? ' (facing -1)' : ''), x, 220);
    });
  },
});

// ---- ghost file row ----
const row = NAMES.map((n, i) => stage.add(new GhostFile({ name: n, x: 90 + i * 155, y: 300 }), Z.PROP));
row[0].name = 'a_ridiculously_long_filename_for_testing.docx';

async function rowLoop() {
  for (;;) {
    await stage.wait(0.4);
    row[4].panic = true;
    const p = [row[1].burn(), row[2].shred(), row[3].crumple()];
    await Promise.all(p);
    await stage.wait(0.5);
    await Promise.all([row[1].restore(), row[2].restore(), row[3].restore()]);
    row[4].panic = false;
    await stage.wait(1.2);
  }
}

// ---- floor ----
const stash = stage.add(new Stash({ x: 170, y: G, label: '~/Sandbox', files: NAMES.map((name) => ({ name })) }));
const ds = [
  stage.add(new Destroyer({ kind: 'fire', x: 470, y: G })),
  stage.add(new Destroyer({ kind: 'trash', x: 690, y: G })),
  stage.add(new Destroyer({ kind: 'shredder', x: 910, y: G })),
];

// fake stick: a red dot that carries the ghost
function fakeStick(x) {
  const s = { x, y: G - 70, handPos: () => ({ x: s.x, y: s.y }), z: Z.STICK,
    update() {}, draw(ctx) { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, 7); ctx.fill(); } };
  return stage.add(s);
}

async function heist(d, delay) {
  await stage.wait(delay);
  const hand = fakeStick(stash.x + 60);
  for (;;) {
    const g = stash.take();
    log('take', g && g.name, 'count', stash.count);
    if (!g) { await stage.wait(1); continue; }
    await stage.wait(0.45);
    g.attachTo(hand);
    g.panic = true;
    await stage.tween(hand, { x: d.x - 60 }, 0.8, ease.inOut);
    await d.consume(g);
    log(d.kind, 'consumed', g.name, g.state, g.visible);
    await stage.wait(0.4);
    const back = d.cough();
    await stage.wait(0.3);
    await back.restore();
    log('restored', back.name, back.state);
    hand.x = stash.x + 60;
    await stash.put(back);
  }
}

async function misc() {
  for (const d of ds) { d._ap = 0; }
  await stage.wait(0.1);
  await Promise.all(ds.map((d) => d.appear()));
  const tomb = stage.add(new Tombstone({ x: 1120, y: G, text: 'taxes_2019_REAL.pdf' }));
  await stage.wait(1.5);
  await stash.fortify(true);
  await stage.wait(4.5);
  await tomb.vanish();
  await stash.fortify(false);
  await ds[0].vanish();
  await stage.wait(0.6);
  await ds[0].appear();
}

const swallow = (e) => console.error('demo error', e && e.stack || e);
rowLoop().catch(swallow);
misc().catch(swallow);
heist(ds[0], 0.6).catch(swallow);
heist(ds[1], 1.4).catch(swallow);
heist(ds[2], 2.2).catch(swallow);
window.addEventListener('error', (e) => console.error('err', e.message));
