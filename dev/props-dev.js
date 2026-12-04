// Dev page for props.js: static gallery on top, looping demo on the floor.
// ?only=stash|trash|fire|shredder|tomb to run one demo (handy for snapshots).
import { stage, Z } from '../src/renderer/stage.js';
import {
  GhostFile, Stash, Destroyer, Tombstone,
  Sign, Mop, Broom, SprayCan, Shield, Coffee, Megaphone, Wrench,
} from '../src/renderer/props.js';

const NAMES = [
  'final_final_v3.docx', 'taxes_2019_REAL.pdf', 'definitely_not_passwords.txt', 'IMG_4032.png',
  'untitled(7).zip', 'budget.xlsx', 'todo.md', 'script.py',
];
const only = new URLSearchParams(location.search).get('only');

stage.init(document.getElementById('c'));
const G = () => stage.ground;

// ---- static gallery: held items drawn with a fake hand dot ----------------
const items = [
  ['Sign', new Sign({ text: 'GIVE BACK THE FILES PLEASE', color: '#3b9dff' })],
  ['Sign', new Sign({ text: 'lol', color: '#ff3b3b' })],
  ['Mop', new Mop()], ['Broom', new Broom()], ['SprayCan', new SprayCan({ color: '#ff3b3b' })],
  ['Shield', new Shield()], ['Coffee', new Coffee()], ['Megaphone', new Megaphone()], ['Wrench', new Wrench()],
];
stage.add({
  z: Z.HUD,
  update() {},
  draw(ctx) {
    const n = items.length;
    items.forEach(([label, it], i) => {
      const x = 70 + i * ((stage.w - 140) / (n - 1));
      const y = 150;
      const facing = i % 2 ? -1 : 1;
      it.draw(ctx, x, y, Math.sin(stage.time * 2 + i) * 0.15, facing);
      ctx.fillStyle = '#ff00aa';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#888';
      ctx.fillText(label + (facing < 0 ? ' (L)' : ''), x, y + 52);
    });
  },
});

// a row of ghost files, one panicking
NAMES.forEach((name, i) => {
  const g = new GhostFile({ name, x: 90 + i * ((stage.w - 180) / 7), y: 290 });
  g.panic = i === 2;
  stage.add(g);
});

// ---- fake stick: a hand dot that walks around ------------------------------
const hand = { x: 200, y: 0, visible: true };
const fakeStick = { handPos: () => ({ x: hand.x, y: hand.y }) };
stage.add({
  z: Z.STICK,
  update() {},
  draw(ctx) {
    if (!hand.visible) return;
    ctx.strokeStyle = '#ff3b3b';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(hand.x - 14, hand.y + 30); ctx.stroke();
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath(); ctx.arc(hand.x, hand.y, 5, 0, Math.PI * 2); ctx.fill();
  },
});

// ---- demos -----------------------------------------------------------------
const stash = stage.add(new Stash({ x: 200, y: 0, label: 'Sandbox', files: NAMES.map((name) => ({ name })) }));

function layout() {
  stash.y = G();
  hand.y = G() - 70;
}
layout();

async function carryTo(ghost, x) {
  hand.x = ghost.x;
  ghost.attachTo(fakeStick);
  await stage.tween(hand, { x }, 0.9);
}

async function demoDestroyer(kind, x) {
  const d = stage.add(new Destroyer({ kind, x, y: G() }));
  await d.appear();
  const g = stash.take();
  if (!g) return;
  await stage.wait(0.4);
  g.panic = true;
  await carryTo(g, x - 60);
  await d.consume(g);
  await stage.wait(0.5);
  const back = d.cough();
  if (back) {
    await stage.wait(0.3);
    await back.restore();
    await stage.wait(0.3);
    await stash.put(back);
  }
  await d.vanish();
}

async function demoTomb(x) {
  const t = stage.add(new Tombstone({ x, y: G(), text: 'taxes_2019_REAL.pdf' }));
  await stage.wait(2);
  await t.vanish();
}

async function demoStash() {
  await stash.fortify(true);
  await stage.wait(1.2);
  const g = stash.take('IMG_4032.png');
  await stage.wait(0.6);
  await stash.put(g);
  await stash.fortify(false);
}

const DEMOS = {
  stash: demoStash,
  trash: () => demoDestroyer('trash', 520),
  fire: () => demoDestroyer('fire', 720),
  shredder: () => demoDestroyer('shredder', 920),
  tomb: () => demoTomb(1100),
};

async function loop() {
  const order = only && DEMOS[only] ? [only] : Object.keys(DEMOS);
  for (;;) {
    for (const k of order) {
      try { await DEMOS[k](); } catch (e) { console.error(k, e); }
      await stage.wait(0.4);
    }
  }
}

// static extras so a single snapshot shows the floor props too
if (only === 'all') {
  stage.add(new Destroyer({ kind: 'trash', x: 520, y: G() }));
  stage.add(new Destroyer({ kind: 'fire', x: 720, y: G() }));
  stage.add(new Destroyer({ kind: 'shredder', x: 920, y: G() }));
  stage.add(new Tombstone({ x: 1100, y: G(), text: 'definitely_not_passwords.txt' }));
  stash.fortify(true);
} else {
  loop();
}
