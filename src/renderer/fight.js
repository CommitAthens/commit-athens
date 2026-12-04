// The fight system: health bars, betting, exchanges of blows, a KO, and
// the user meddling (slap the rogue, high-five the good one, shake to fling).
import { stage, rand, pick, clamp } from './stage.js';
import { FightHud, BetPrompt } from './hud.js';
import { sfx } from './sfx.js';

const MOVES = [
  { anim: 'punch', sound: 'punch', dmg: [9, 16], words: ['POW!', 'BAP!', 'BONK!'] },
  { anim: 'kick', sound: 'kick', dmg: [12, 20], words: ['WHAM!', 'THWACK!', 'OOF!'] },
  { anim: 'uppercut', sound: 'punch', dmg: [16, 26], words: ['KAPOW!', 'BOOM!', 'YIKES!'] },
];
const TRASH = {
  rogue: ['Too slow.', 'Is that all?', 'Adorable.', 'Hold still.', 'Nothing personal. Actually, personal.'],
  good: ['Not the files!', 'Leave them alone!', 'I believe in me!', 'For the user!', 'Bad sibling!'],
};
const COLOR = { rogue: '#ff3b3b', good: '#3b9dff' };

// Resolves 'rogue' or 'good'. The loser is left lying dizzy on the floor.
export async function fight(d, { bets = true } = {}) {
  const { rogue, good, actors, NAMES } = d;
  const hp = { rogue: 100, good: 100 };
  const hud = new FightHud({ rogueName: NAMES.rogue, goodName: NAMES.good });
  let lastUser = -5;
  const hurt = (who, amount) => {
    hp[who] = clamp(hp[who] - amount, 0, 100);
    hud.set(who, hp[who]);
  };

  d.setFight({
    userHit(who) {
      if (stage.time - lastUser < 0.6) return;
      lastUser = stage.time;
      const s = actors[who];
      if (who === 'rogue') {
        sfx.play('slap');
        d.comicText('SLAP!', s.x, s.y - 130, { color: '#ffd23f', size: 40 });
        hurt('rogue', 7);
        s.expression = 'shock';
      } else {
        sfx.play('ding');
        d.comicText('+HP', s.x, s.y - 130, { color: '#58e07a', size: 36 });
        hurt('good', -8);
        s.expression = 'happy';
      }
    },
    userFling() {
      if (stage.time - lastUser < 1.5) return;
      lastUser = stage.time;
      sfx.play('whoosh');
      d.comicText('YEET!', rogue.x, rogue.y - 140, { color: '#ffd23f', size: 44 });
      hurt('rogue', 14);
      stage.shake(8, 0.3);
    },
  });

  try {
    rogue.faceTo(good.x);
    good.faceTo(rogue.x);
    rogue.setAnim('guard');
    good.setAnim('guard');
    rogue.expression = 'angry';
    good.expression = 'angry';
    // Round and K.O. banners appear over the fighters, not mid-screen.
    const focus = () => {
      stage.focus = { x: clamp((rogue.x + good.x) / 2, 320, stage.w - 320), y: clamp(stage.ground - 300, (stage.top || 0) + 160, stage.h) };
    };
    focus();
    await hud.show();

    let bet = null;
    if (bets && d.settings.bets !== false) {
      const asking = new BetPrompt({ seconds: 4 }).ask();
      d.quip('rogue', pick(['Bet on me. I cheat.', 'Smart money is red.'])).catch(() => {});
      bet = await asking;
      if (bet) d.toast(`You bet on ${NAMES[bet]}.`, { color: COLOR[bet] });
    }
    sfx.play('ding');
    focus();
    await hud.round('ROUND 1');

    // The secret: one of them is having a better day. The user can still tip it.
    const favoured = Math.random() < 0.5 ? 'rogue' : 'good';
    let turns = 0;
    while (hp.rogue > 0 && hp.good > 0 && turns < 14) {
      turns++;
      const who = Math.random() < (favoured === 'rogue' ? 0.6 : 0.4) ? 'rogue' : 'good';
      const atk = actors[who];
      const def = d.other(who);
      const defId = who === 'rogue' ? 'good' : 'rogue';
      const dir = Math.sign(def.x - atk.x) || 1;
      atk.faceTo(def.x);
      await atk.moveTo(clamp(def.x - dir * 62, 50, stage.w - 50), { speed: 520, anim: 'run' });
      atk.faceTo(def.x);
      def.faceTo(atk.x);

      const move = pick(MOVES);
      const swing = atk.play(move.anim, { speed: 1.2 });
      sfx.play('whoosh');
      await stage.wait(0.16);

      if (Math.random() < 0.18) {
        sfx.play('pop');
        d.comicText('BLOCKED', def.x, def.y - 135, { color: '#ffffff', size: 28 });
        await Promise.all([swing, def.play('block')]);
      } else {
        const dmg = rand(move.dmg[0], move.dmg[1]) * (0.85 + 0.1 * d.chaos);
        hurt(defId, dmg);
        sfx.play(move.sound);
        stage.shake(4 + dmg * 0.25, 0.18);
        stage.burst(def.x, def.y - 70, { count: 10, color: ['#ffd23f', '#ffffff', COLOR[who]], shape: 'spark', speed: 380 });
        d.comicText(pick(move.words), def.x, def.y - 140, { color: COLOR[who], size: 34 + dmg });
        def.expression = 'shock';
        const push = clamp(def.x + dir * rand(35, 90), 60, stage.w - 60);
        await Promise.all([swing, def.play('hit'), stage.tween(def, { x: push }, 0.22)]);
        def.expression = 'angry';
      }
      atk.setAnim('guard');
      def.setAnim('guard');
      if (turns % 3 === 0 && hp.rogue > 0 && hp.good > 0) {
        d.quip(who, pick(TRASH[who]), { ms: 1100 }).catch(() => {});
        await stage.wait(0.5);
      }
      await stage.wait(rand(0.12, 0.3));
    }

    const winner = hp.rogue <= 0 ? 'good' : hp.good <= 0 ? 'rogue' : hp.rogue > hp.good ? 'rogue' : 'good';
    const loserId = winner === 'rogue' ? 'good' : 'rogue';
    const win = actors[winner];
    const lose = actors[loserId];
    const dir = Math.sign(lose.x - win.x) || 1;

    // Finisher.
    win.faceTo(lose.x);
    await win.moveTo(clamp(lose.x - dir * 62, 50, stage.w - 50), { speed: 560 });
    const blow = win.play('uppercut', { speed: 1.1 });
    await stage.wait(0.16);
    sfx.play('ko');
    stage.shake(16, 0.45);
    stage.burst(lose.x, lose.y - 80, { count: 26, color: ['#ffd23f', '#ffffff', COLOR[winner]], shape: 'spark', speed: 620 });
    lose.expression = 'dizzy';
    hurt(loserId, 100);
    await Promise.all([
      blow,
      lose.flyTo(clamp(lose.x + dir * rand(180, 300), 80, stage.w - 80), stage.ground, { height: 240, duration: 0.8, spins: 2 }),
    ]);
    lose.setAnim('dizzy');
    win.setAnim('cheer');
    win.expression = winner === 'rogue' ? 'smug' : 'happy';
    sfx.play(winner === 'good' ? 'cheer' : 'boo');
    focus();
    await hud.ko(winner);

    d.score[winner]++;
    if (bet) {
      const won = bet === winner;
      d.score[won ? 'betsWon' : 'betsLost']++;
      sfx.play(won ? 'coin' : 'boo');
      d.toast(won ? 'You won the bet. Payout: pride.' : 'You lost the bet. Payout: shame.', { color: won ? '#58e07a' : '#ff8a8a' });
    }
    d.scoreboard.set(d.score);
    d.scoreboard.show().catch(() => {});
    lose.setAnim('lie');
    win.setAnim('idle');
    await hud.hide();
    return { winner, bet };
  } finally {
    d.setFight(null);
    stage.focus = null;
    if (hud.destroy) hud.destroy();
    else stage.remove(hud);
  }
}
