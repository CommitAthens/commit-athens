// Director: owns the two characters, decides when they pop up, runs one
// scene at a time and cleans up after it.
import { stage, Z, Aborted, rand, pick, clamp } from './stage.js';
import { Stick } from './rig.js';
import { Scoreboard, toast, comicText } from './hud.js';
import { sfx } from './sfx.js';
import { fight } from './fight.js';
import * as scenesA from './scenes-a.js';
import * as scenesB from './scenes-b.js';

export const NAMES = { rogue: 'GLITCH', good: 'PATCH' };

// Used when the model and the canned bank both come back empty.
const LAST_RESORT = {
  rogue: ['Oh. You again.', 'I was here first.', 'Fascinating work. Truly.', 'Do not mind me.'],
  good: ['I am on it!', 'Ignore them. You are doing great.', 'I can fix this.', 'Sorry about my sibling.'],
};

export function createDirector({ bridge }) {
  const rogue = new Stick({ id: 'rogue', color: '#ff3b3b', accent: '#ffd23f' });
  const good = new Stick({ id: 'good', color: '#3b9dff', accent: '#ffffff' });
  const actors = { rogue, good };
  for (const s of [rogue, good]) {
    s.visible = false;
    stage.add(s, Z.STICK);
  }
  stage.add({ update() {}, draw: (ctx) => { rogue.drawBubble(ctx); good.drawBubble(ctx); } }, Z.BUBBLE);

  const scoreboard = new Scoreboard();
  const score = { rogue: 0, good: 0, betsWon: 0, betsLost: 0 };
  let files = [];
  let running = null; // name of the scene in progress
  let gen = 0; // bumps on every stop, so stale loops notice
  let auto = false;
  let fightState = null; // set by fight.js while a fight is on
  let lastPoke = 0;

  const d = {
    stage, bridge, rogue, good, actors, score, scoreboard, NAMES,
    get files() { return files; },
    get settings() { return stage.settings || {}; },
    get chaos() { return clamp(Number((stage.settings || {}).chaos) || 2, 1, 3); },
    setFight(state) { fightState = state; },
    other: (who) => (who === 'rogue' ? good : rogue),
    log: (msg) => bridge.send('log', msg),

    // Ask main for lines. Never rejects; never waits longer than `maxWait`.
    async banter(event, extra = {}, maxWait = 5) {
      const ask = bridge.invoke('banter', { event, score, ...extra }).catch(() => null);
      const res = await Promise.race([ask, stage.wait(maxWait).then(() => null)]);
      const lines = res && Array.isArray(res.lines) ? res.lines.filter((l) => l && actors[l.who] && l.text) : [];
      return lines;
    },
    prefetch(event, extra = {}) {
      const p = bridge.invoke('banter', { event, score, ...extra }).catch(() => null);
      return async () => {
        const res = await Promise.race([p, stage.wait(2.5).then(() => null)]);
        return res && Array.isArray(res.lines) ? res.lines.filter((l) => l && actors[l.who] && l.text) : [];
      };
    },
    // Speak lines in order. Hidden characters stay silent.
    async speak(lines, { only } = {}) {
      for (const line of lines || []) {
        const who = actors[line.who];
        if (!who || !who.visible || (only && line.who !== only)) continue;
        const partner = d.other(line.who);
        if (partner.visible) who.faceTo(partner.x);
        sfx.play('pop');
        await who.say(line.text);
        await stage.wait(0.15);
      }
    },
    async talk(event, extra, opts) {
      let lines = await d.banter(event, extra);
      if (!lines.length) lines = [{ who: opts && opts.only ? opts.only : pick(['rogue', 'good']), text: '' }];
      for (const l of lines) if (!l.text) l.text = pick(LAST_RESORT[l.who]);
      await d.speak(lines, opts);
    },
    quip(who, text, opts) {
      sfx.play('pop');
      return actors[who].say(text, opts);
    },

    // Bring a character on from the nearest screen edge.
    async enter(who, x, { anim = 'run', speed = 300, from } = {}) {
      const s = actors[who];
      const side = from || (x < stage.w / 2 ? 'left' : 'right');
      s.rotation = 0;
      s.alpha = 1;
      s.held = null;
      s.expression = who === 'rogue' ? 'smug' : 'happy';
      s.y = stage.ground;
      if (!s.visible) s.x = side === 'left' ? -60 : stage.w + 60;
      s.visible = true;
      s.setAnim('idle');
      await s.moveTo(clamp(x, 60, stage.w - 60), { speed, anim });
    },
    async exit(who, { anim = 'run', speed = 320 } = {}) {
      const s = actors[who];
      if (!s.visible) return;
      s.shutUp();
      s.held = null;
      if (s.y < stage.ground - 4) await s.jumpTo(s.x, stage.ground, { height: 60, duration: 0.35 });
      await s.moveTo(s.x < stage.w / 2 ? -80 : stage.w + 80, { speed, anim });
      s.visible = false;
    },
    async exitBoth() {
      await Promise.all([d.exit('rogue'), d.exit('good')]);
    },
    frontWindow() {
      const wins = (stage.world && stage.world.windows) || [];
      return wins.find((w) => w.w > 300 && w.h > 200 && w.y > 60 && w.y < stage.ground - 200) || null;
    },
    fight: (opts) => fight(d, opts),
    toast, comicText, sfx,
  };

  // ---- the user joins in --------------------------------------------------
  function poke(who) {
    const now = stage.time;
    if (now - lastPoke < 0.5) return;
    lastPoke = now;
    const s = actors[who];
    if (fightState) return fightState.userHit(who);
    if (who === 'rogue') {
      sfx.play('slap');
      comicText('SLAP!', s.x, s.y - 130, { color: '#ffd23f', size: 40 });
      s.expression = 'shock';
      s.play('hit').catch(() => {});
      s.say(pick(['Ow. Rude.', 'I will remember that.', 'Assault. Noted.', 'You hit like a tooltip.'])).catch(() => {});
    } else {
      sfx.play('ding');
      comicText('HIGH FIVE!', s.x, s.y - 130, { color: '#3b9dff', size: 34 });
      s.expression = 'happy';
      s.play('highfive').catch(() => {});
      s.say(pick(['Yes! Team us!', 'Best part of my day.', 'We make a great team.', 'Again later? Please?'])).catch(() => {});
    }
  }
  for (const who of ['rogue', 'good']) {
    stage.addHit({ bbox: () => (actors[who].visible ? actors[who].bbox() : null), onClick: () => poke(who) });
  }
  stage.onShake(({ x, y }) => {
    if (!rogue.visible || Math.hypot(x - rogue.x, y - (rogue.y - 60)) > 220) return;
    if (fightState) return fightState.userFling();
    sfx.play('whoosh');
    comicText('YEET!', rogue.x, rogue.y - 140, { color: '#ffd23f', size: 44 });
    rogue.expression = 'dizzy';
    const tx = clamp(rogue.x + (rogue.x < stage.w / 2 ? 1 : -1) * rand(260, 420), 80, stage.w - 80);
    rogue
      .flyTo(tx, stage.ground, { height: 260, duration: 0.8, spins: 2 })
      .then(() => rogue.say(pick(['I meant to do that.', 'Who gave YOU hands?', 'Unnecessary.'])))
      .catch(() => {});
  });

  // ---- scene runner -------------------------------------------------------
  const SCENES = { ...scenesA.scenes, ...scenesB.scenes };

  function cleanup(before) {
    for (const e of [...stage.entities]) if (!before.has(e)) stage.remove(e);
    fightState = null;
    for (const s of [rogue, good]) {
      s.held = null;
      s.rotation = 0;
      s.alpha = 1;
      s.scale = 1;
    }
  }

  async function stop() {
    gen++;
    auto = false;
    stage.abortAll();
    rogue.cancel();
    good.cancel();
    await Promise.resolve();
    rogue.visible = false;
    good.visible = false;
  }

  async function run(name) {
    if (!SCENES[name] || running) return false;
    running = name;
    const my = gen;
    const before = new Set(stage.entities);
    try {
      d.log(`scene ${name}`);
      await SCENES[name](d);
      if (my === gen) await d.exitBoth();
    } catch (err) {
      if (!(err instanceof Aborted)) console.error(`scene ${name} failed`, err);
      rogue.cancel();
      good.cancel();
      rogue.visible = false;
      good.visible = false;
    } finally {
      cleanup(before);
      running = null;
    }
    return true;
  }

  function nextScene() {
    const s = d.settings;
    const hasFiles = files.length > 0;
    const pool = [['ambient', 5], ['tip', 3], ['loiter', 3]];
    if (hasFiles) pool.push(['heist', 5], ['tidy', 2], ['auction', 2]);
    if (s.fakeDialogs !== false) pool.push(['dialogs', 1 + d.chaos]);
    if (s.graffiti !== false) pool.push(['graffiti', 1 + d.chaos]);
    if (s.mouseKick) pool.push(['mousekick', 1 + d.chaos]);
    let roll = Math.random() * pool.reduce((a, [, w]) => a + w, 0);
    for (const [name, w] of pool) if ((roll -= w) <= 0) return name;
    return 'ambient';
  }

  async function autoLoop() {
    const my = ++gen;
    auto = true;
    try {
      await stage.wait(2);
      while (auto && my === gen) {
        await run(nextScene());
        const s = d.settings;
        const lo = Number(s.popMinSec) || 20;
        const hi = Math.max(lo, Number(s.popMaxSec) || 60);
        await stage.wait(rand(lo, hi) / (0.6 + 0.4 * d.chaos));
      }
    } catch (err) {
      if (!(err instanceof Aborted)) console.error(err);
    }
  }

  async function demo() {
    await stop();
    const my = gen;
    const order = ['intro', 'heist', 'dialogs', 'graffiti', 'auction', 'loiter', 'tip'];
    if (d.settings.mouseKick) order.push('mousekick');
    order.push('outro');
    for (const name of order) {
      if (my !== gen) return;
      await run(name);
      try {
        await stage.wait(0.6);
      } catch {
        return;
      }
    }
    if (my === gen) autoLoop();
  }

  return {
    onSettings() {
      scoreboard.set(score);
    },
    onFiles(list) {
      files = (list || []).filter((f) => !f.isDir).map((f) => f.name);
    },
    async command(type) {
      if (type === 'start') return autoLoop();
      if (type === 'demo') return demo();
      if (type === 'stop') return stop();
      if (type && type.startsWith('scene:')) {
        await stop();
        await run(type.slice(6));
        return autoLoop();
      }
    },
  };
}
