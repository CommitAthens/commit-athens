// Director: owns the two characters, decides when they pop up, runs one
// scene at a time and cleans up after it.
import { stage, Z, Aborted, rand, pick, clamp } from './stage.js';
import { Stick } from './rig.js';
import { Scoreboard, toast, comicText } from './hud.js';
import { sfx } from './sfx.js';
import { fight } from './fight.js';
import * as scenesA from './scenes-a.js';
import * as scenesB from './scenes-b.js';
import * as scenesC from './scenes-c.js';
import { GOOD_ADVICE, ROGUE_QUIPS, GOOD_COMEBACKS, ROGUE_COMEBACKS } from './smalltalk.js';

export const NAMES = { rogue: 'GLITCH', good: 'PATCH' };

// Only these events are about files. Everything else gets no file names,
// so GLITCH finds something else to talk about.
const FILE_EVENTS = new Set(['heist', 'file_roast', 'rogue_wins', 'good_wins', 'auction', 'good_tidy']);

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

  // The angel to GLITCH's devil: a small halo that floats over PATCH.
  stage.add({
    update() {},
    draw(ctx) {
      if (!good.visible) return;
      const h = good.headPos();
      ctx.globalAlpha = 0.95 * (good.alpha ?? 1);
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y - 27 + Math.sin(stage.time * 2.2) * 1.5, 14, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffe066';
      ctx.stroke();
    },
  }, Z.STICK + 1);

  const scoreboard = new Scoreboard();
  const score = { rogue: 0, good: 0, betsWon: 0, betsLost: 0 };
  let files = [];
  let running = null; // name of the scene in progress
  let gen = 0; // bumps on every stop, so stale loops notice
  let auto = false;
  let fightState = null; // set by fight.js while a fight is on
  let lastPoke = 0;
  let lastScene = '';

  // The last few lines spoken, sent along so the model picks a new angle.
  const recent = [];
  const remember = (text) => {
    recent.push(String(text).slice(0, 40));
    if (recent.length > 4) recent.shift();
  };
  const ANGLES = ['the file extension', 'how old it probably is', 'the naming style', 'what it says about the user', 'the time of day', 'the app in front', 'their productivity', 'an absurd conspiracy'];
  const avoidHint = () => `fresh angle: ${pick(ANGLES)}. do not reuse: ${recent.join(' | ')}`;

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
      if (!FILE_EVENTS.has(event) && !('files' in extra)) extra = { ...extra, files: [] };
      const ask = bridge.invoke('banter', { event, score, extra: avoidHint(), ...extra }).catch(() => null);
      const res = await Promise.race([ask, stage.wait(maxWait).then(() => null)]);
      const lines = res && Array.isArray(res.lines) ? res.lines.filter((l) => l && actors[l.who] && l.text) : [];
      return lines;
    },
    prefetch(event, extra = {}) {
      if (!FILE_EVENTS.has(event) && !('files' in extra)) extra = { ...extra, files: [] };
      const p = bridge.invoke('banter', { event, score, extra: avoidHint(), ...extra }).catch(() => null);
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
        remember(line.text);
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
      if (!s.visible) {
        s.x = side === 'left' ? -60 : stage.w + 60;
        s.y = stage.ground;
      }
      s.visible = true;
      s.setAnim('idle');
      // Already on stage and perched somewhere: hop down, do not teleport.
      if (s.y < stage.ground - 4) await s.jumpTo(clamp(s.x + (x > s.x ? 50 : -50), 60, stage.w - 60), stage.ground, { height: 50, duration: 0.45 });
      s.y = stage.ground;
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
  const SCENES = { ...scenesA.scenes, ...scenesB.scenes, ...scenesC.scenes, hangout: () => hangout(22) };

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
      // A scene that never returns would freeze the whole loop and leave a
      // character stuck mid-stride for the rest of the session. Cut it loose
      // exactly the way the panic key does, so every pending wait and tween
      // inside it rejects and it cannot touch the stage again.
      let watchdog;
      const timeout = new Promise((_, reject) => {
        watchdog = setTimeout(() => {
          // A stopped scene may have been superseded while awaiting work that
          // does not use stage timers. Its watchdog must never cancel the new run.
          if (my !== gen || running !== name) {
            reject(new Aborted());
            return;
          }
          d.log(`scene ${name} watchdog`);
          stage.abortAll();
          rogue.cancel();
          good.cancel();
          reject(new Aborted());
        }, 70_000);
      });
      try {
        await Promise.race([SCENES[name](d), timeout]);
      } finally {
        // A completed scene must not leave a timer behind that can abort a
        // later scene after 70 seconds.
        clearTimeout(watchdog);
      }
      // They stay on stage afterwards; hangout() finds them somewhere to sit.
      for (const s of [rogue, good]) {
        s.shutUp();
        if (s.visible) s.setAnim('idle');
      }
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

  // Between scenes they do not leave. Like an angel and a devil on your
  // shoulders, they sit on top of the front window (or on the Dock line)
  // and make small talk until the next scene starts.
  async function hangout(sec) {
    const win = d.frontWindow();
    const seat = (who) => {
      const leftSide = who === 'rogue';
      if (win) return { x: clamp(win.x + win.w * (leftSide ? 0.16 : 0.84), 70, stage.w - 70), y: win.y, win };
      return { x: leftSide ? 110 : stage.w - 110, y: stage.ground, win: null };
    };
    const seats = { rogue: seat('rogue'), good: seat('good') };
    await Promise.all(
      ['rogue', 'good'].map(async (who) => {
        const s = actors[who];
        const to = seats[who];
        if (!s.visible) await d.enter(who, to.x, { anim: 'walk', speed: 230 });
        else {
          if (s.y < stage.ground - 4 && !to.win) await s.jumpTo(s.x, stage.ground, { height: 40, duration: 0.4 });
          if (Math.abs(s.x - to.x) > 150 && s.y >= stage.ground - 4) await s.moveTo(clamp(to.x + (to.x > s.x ? -90 : 90), 60, stage.w - 60), { speed: 260, anim: 'walk' });
        }
        if (to.y < stage.ground - 4) await s.jumpTo(to.x, to.y, { height: 170, duration: 0.65 });
        else await s.moveTo(to.x, { speed: 220, anim: 'walk' });
        s.facing = who === 'rogue' ? 1 : -1;
        s.setAnim('sit');
        s.expression = who === 'rogue' ? 'smug' : 'happy';
      }),
    );
    // Ride along if the window moves.
    const follow = stage.add({
      update() {
        if (!win) return;
        const now = ((stage.world && stage.world.windows) || []).find((w) => w.id === win.id);
        if (!now) return;
        for (const who of ['rogue', 'good']) {
          const s = actors[who];
          const tx = clamp(now.x + now.w * (who === 'rogue' ? 0.16 : 0.84), 70, stage.w - 70);
          s.x += (tx - s.x) * 0.2;
          s.y += (now.y - s.y) * 0.2;
        }
      },
      draw() {},
    });
    try {
      let left = sec;
      while (left > 0) {
        const gap = Math.min(left, rand(5, 9));
        await stage.wait(gap);
        left -= gap;
        if (left <= 0) break;
        const goodTurn = Math.random() < 0.55;
        if (goodTurn) {
          let text = pick(GOOD_ADVICE);
          if (Math.random() < 0.35) {
            const got = (await d.banter('good_tip', { files: [] }, 3)).find((l) => l.who === 'good');
            if (got) text = got.text;
          }
          await d.quip('good', text);
          if (Math.random() < 0.4) await d.quip('rogue', pick(ROGUE_COMEBACKS), { ms: 1600 });
        } else {
          let text = pick(ROGUE_QUIPS);
          if (Math.random() < 0.35) {
            const got = (await d.banter('ambient', { files: [], speaker: 'rogue', extra: 'do not mention files; comment on the app or the hour' }, 3)).find((l) => l.who === 'rogue');
            if (got) text = got.text;
          }
          await d.quip('rogue', text);
          if (Math.random() < 0.5) await d.quip('good', pick(GOOD_COMEBACKS), { ms: 1600 });
        }
        left -= 3;
      }
    } finally {
      stage.remove(follow);
    }
  }

  function nextScene() {
    const s = d.settings;
    const hasFiles = files.length > 0;
    const pool = [['ambient', 3], ['tip', 3], ['loiter', 3], ['rampage', 3], ['hack', 3]];
    if (hasFiles) pool.push(['heist', 3], ['tidy', 1], ['auction', 2]);
    if (s.fakeDialogs !== false) pool.push(['dialogs', 1 + d.chaos]);
    if (s.graffiti !== false) pool.push(['graffiti', 1 + d.chaos]);
    if (s.mouseKick) pool.push(['mousekick', 1 + d.chaos]);
    // Never the same scene twice in a row.
    const fresh = pool.filter(([name]) => name !== lastScene);
    let roll = Math.random() * fresh.reduce((a, [, w]) => a + w, 0);
    for (const [name, w] of fresh) if ((roll -= w) <= 0) return (lastScene = name);
    return (lastScene = 'ambient');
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
        await hangout(rand(lo, hi) / (0.6 + 0.4 * d.chaos));
      }
    } catch (err) {
      if (!(err instanceof Aborted)) console.error(err);
    }
  }

  async function demo() {
    await stop();
    const my = gen;
    const order = ['intro', 'heist', 'rampage', 'dialogs', 'hack', 'graffiti', 'auction', 'loiter', 'tip'];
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
