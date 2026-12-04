// hud dev page: cycles through every HUD piece.
// ?part=bars|round|ko|bet|score|toast  jumps straight to one piece.
import { stage } from '../src/renderer/stage.js';
import { FightHud, BetPrompt, Scoreboard, toast, comicText } from '../src/renderer/hud.js';
import { sfx } from '../src/renderer/sfx.js';

stage.init(document.getElementById('c'));
const part = new URLSearchParams(location.search).get('part');
const log = (...a) => console.log('[hud-dev]', ...a);

const hud = new FightHud({ rogueName: 'Rogue', goodName: 'Goodie' });
const board = new Scoreboard();

async function bars() {
  await hud.show();
  hud.set('rogue', 100);
  hud.set('good', 100);
  const hits = [['good', 82], ['rogue', 70], ['good', 55], ['good', 31], ['rogue', 44], ['good', 18]];
  for (const [side, hp] of hits) {
    await stage.wait(0.45);
    hud.set(side, hp);
    sfx.play('punch');
    comicText(side === 'good' ? 'POW!' : 'BONK!', stage.w * (side === 'good' ? 0.65 : 0.35), stage.h * 0.55, {
      color: side === 'good' ? '#ff3b3b' : '#3b9dff',
    });
  }
  await stage.wait(0.8);
}

async function round() {
  await hud.show();
  await hud.round('ROUND 1');
}

async function ko(winner) {
  await hud.show();
  hud.set(winner === 'good' ? 'rogue' : 'good', 12);
  await stage.wait(0.4);
  await hud.ko(winner);
}

async function bet(autoclick) {
  const p = new BetPrompt({ seconds: 4 });
  if (autoclick) {
    stage.wait(1.2).then(() => {
      const b = p._btn(autoclick);
      stage.setCursor(b.x + b.w / 2, b.y + b.h / 2, false);
      stage._click(b.x + b.w / 2, b.y + b.h / 2);
    });
  }
  const r = await p.ask();
  log('bet result', r, 'hits left', stage.hits.length);
  toast(r ? `You bet on ${r.toUpperCase()}` : 'No bet. Coward.', { color: r === 'good' ? '#3b9dff' : '#ff3b3b' });
}

async function score() {
  board.set({ rogue: 2, good: 1, betsWon: 1, betsLost: 0 });
  await board.show();
  await stage.wait(1);
  board.set({ good: 2, betsWon: 2 });
  await stage.wait(1);
}

async function toasts() {
  toast('Rogue stole "taxes_final_FINAL.pdf"', { color: '#ff3b3b' });
  await stage.wait(0.5);
  toast('Good: I backed it up. Twice. Three times.', { color: '#3b9dff', y: stage.h - 170 });
  comicText('KAPOW!', stage.w * 0.3, stage.h * 0.5);
  comicText('WHAM', stage.w * 0.7, stage.h * 0.45, { color: '#3b9dff', size: 40 });
  await stage.wait(1.5);
}

const PARTS = { bars, round, ko: () => ko('good'), bet: () => bet('rogue'), score, toast: toasts };

(async () => {
  try {
    if (part && PARTS[part]) {
      await PARTS[part]();
      return;
    }
    for (;;) {
      await bars();
      await round();
      await ko('rogue');
      await hud.hide();
      await ko('good');
      await bet('good');
      await bet(null);
      await score();
      await toasts();
      await board.hide();
      await hud.hide();
    }
  } catch (e) {
    log('error', e && e.stack);
  }
})();
