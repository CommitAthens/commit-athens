// Scenes, part A: the heist, plus the good one's own time on stage.
// Every scene is `async (d) => {}`; the director cleans up whatever it adds.
import { stage, Z, rand, pick, clamp } from './stage.js';
import { Stash, Destroyer, Tombstone, Sign, Coffee, Shield } from './props.js';
import { sfx } from './sfx.js';

function makeStash(d, x) {
  const label = (d.settings.sandboxName || 'SANDBOX').slice(0, 14);
  const names = d.files.length ? d.files.slice(0, 10) : ['nothing_here.txt'];
  return stage.add(new Stash({ x, y: stage.ground, label, files: names }), Z.PROP);
}

async function intro(d) {
  await Promise.all([d.enter('good', stage.w * 0.42), d.enter('rogue', stage.w * 0.58)]);
  d.rogue.faceTo(d.good.x);
  d.good.faceTo(d.rogue.x);
  await Promise.all([d.good.play('wave'), d.rogue.play('taunt')]);
  await d.talk('intro');
}

async function outro(d) {
  await Promise.all([d.enter('good', stage.w * 0.44), d.enter('rogue', stage.w * 0.56)]);
  await d.talk('outro');
  await Promise.all([d.good.play('bow'), d.rogue.play('shrug')]);
}

// One of them pops up to comment on whatever you are doing.
async function ambient(d) {
  const who = Math.random() < 0.5 ? 'rogue' : 'good';
  const x = clamp(stage.cursor.x + rand(-260, 260), 120, stage.w - 120);
  const next = d.prefetch('ambient', { speaker: who });
  await d.enter(who, x, { anim: who === 'rogue' ? 'sneak' : 'walk', speed: 200 });
  d.actors[who].faceTo(stage.cursor.x);
  await d.actors[who].play(who === 'rogue' ? 'point' : 'wave');
  let lines = await next();
  if (!lines.length) lines = await d.banter('ambient', { speaker: who }, 1);
  const mine = lines.filter((l) => l.who === who);
  if (mine.length) await d.speak(mine.slice(0, 2));
  else await d.talk('ambient', { speaker: who }, { only: who });
  // Half the time the sibling cannot let it go.
  const reply = lines.find((l) => l.who !== who);
  if (reply && Math.random() < 0.6) {
    await d.enter(reply.who, x + (x < stage.w / 2 ? 150 : -150));
    await d.speak([reply]);
  }
}

// The good one, alone, being useful.
async function tip(d) {
  const good = d.good;
  const x = clamp(stage.cursor.x + pick([-200, 200]), 140, stage.w - 140);
  const next = d.prefetch('good_tip');
  await d.enter('good', x, { anim: 'walk', speed: 220 });
  good.faceTo(stage.cursor.x);
  good.held = Math.random() < 0.5 ? new Coffee() : new Sign({ text: pick(['YOU GOT THIS', 'SAVE YOUR WORK', 'DRINK WATER', 'STRETCH!']) });
  await good.play('wave');
  const lines = (await next()).filter((l) => l.who === 'good');
  if (lines.length) await d.speak(lines.slice(0, 2));
  else await d.talk('good_tip', {}, { only: 'good' });
  d.toast('Click PATCH for a high five', { ms: 2600, color: '#3b9dff' });
  good.setAnim('cheer');
  await stage.wait(2.2);
  good.setAnim('idle');
  if (Math.random() < 0.5) {
    await d.enter('rogue', x + (x < stage.w / 2 ? 220 : -220), { anim: 'sneak', speed: 240 });
    await d.quip('rogue', pick(['Teacher’s pet.', 'Nobody asked.', 'Hydrate. Wow. Groundbreaking.']));
    await good.play('facepalm');
  }
}

// The good one tidies the sandbox and builds a fort around it.
async function tidy(d) {
  const good = d.good;
  const x = clamp(stage.w * rand(0.3, 0.7), 200, stage.w - 200);
  const stash = makeStash(d, x);
  const next = d.prefetch('good_tidy');
  await d.enter('good', x - 110, { anim: 'walk', speed: 220 });
  good.faceTo(x);
  for (let i = 0; i < Math.min(2, stash.count); i++) {
    await good.play('grab');
    const ghost = stash.take();
    if (!ghost) break;
    sfx.play('pop');
    await stage.wait(0.5);
    await good.say(pick([`${ghost.name}. Lovely. Filed.`, `Dusting off ${ghost.name}.`, `${ghost.name}: accounted for.`]), { ms: 1500 });
    await stash.put(ghost);
  }
  good.held = new Shield();
  sfx.play('ding');
  await stash.fortify(true);
  good.setAnim('cheer');
  const lines = (await next()).filter((l) => l.who === 'good');
  if (lines.length) await d.speak(lines.slice(0, 2));
  else await d.talk('good_tidy', {}, { only: 'good' });
  good.setAnim('guard');
  await d.enter('rogue', x + 260, { anim: 'sneak', speed: 220 });
  await d.quip('rogue', pick(['A fence. Cute. I own bolt cutters.', 'Nerd.', 'I will be back when you blink.']));
  await stage.wait(0.4);
}

// The main event: the rogue steals a ghost file, the good one fights for it.
async function heist(d) {
  const { rogue, good } = d;
  const left = Math.random() < 0.5;
  const sx = stage.w * (left ? 0.3 : 0.7);
  const dx = stage.w * (left ? 0.78 : 0.22);
  const stash = makeStash(d, sx);
  const kind = pick(['trash', 'fire', 'shredder']);
  const destroyer = stage.add(new Destroyer({ kind, x: dx, y: stage.ground }), Z.PROP);
  await destroyer.appear();

  await d.enter('rogue', sx + (left ? -90 : 90), { anim: 'sneak', speed: 260, from: left ? 'left' : 'right' });
  rogue.faceTo(sx);
  await rogue.play('grab');
  const ghost = stash.take();
  if (!ghost) return d.quip('rogue', 'Empty. You own nothing. Tragic.');
  sfx.play('pop');
  const roast = d.prefetch('file_roast', { file: ghost.name });
  ghost.attachTo(rogue);
  ghost.panic = true;
  rogue.setAnim('carry');
  rogue.expression = 'smug';

  // GLITCH never stands still: it hauls the loot away while it gloats,
  // and PATCH is already on the way.
  const haul = rogue.moveTo(sx + (dx - sx) * 0.5, { speed: 120, anim: 'carry' });
  const chase = stage.wait(0.9).then(() => d.enter('good', sx + (left ? 60 : -60), { speed: 440, from: left ? 'left' : 'right' }));
  let lines = await roast();
  if (!lines.length) {
    lines = [{ who: 'rogue', text: pick([
      `"${ghost.name}". Bold name. Shame if it got ${kind === 'fire' ? 'toasted' : 'recycled'}.`,
      `Nobody will miss ${ghost.name}. You did not even open it this year.`,
      `${ghost.name}? I am doing your disk a favour.`,
      `Field trip, ${ghost.name}. One way.`,
      `I read ${ghost.name}. I have notes. All of them rude.`,
    ]) }];
  }
  const gloat = lines.filter((l) => l.who === 'rogue').slice(0, 2);
  (async () => { for (const l of gloat) await rogue.say(l.text); })().catch(() => {});
  await chase;
  good.expression = 'shock';
  const protest = lines.find((l) => l.who === 'good');
  await d.quip('good', protest ? protest.text : pick(['HEY! Put that back!', 'That is not yours!', 'Not on my watch!', 'Drop it. Gently.', 'We talked about this!']), { mood: 'shout', ms: 1300 });
  await haul;
  rogue.shutUp();
  ghost.detach();
  await stage.tween(ghost, { y: stage.ground - 62, rotation: 0.1 }, 0.25);
  await good.moveTo(rogue.x + (left ? -120 : 120), { speed: 460 });

  const { winner } = await d.fight();

  if (winner === 'rogue') {
    rogue.expression = 'smug';
    await rogue.moveTo(ghost.x, { speed: 300 });
    ghost.attachTo(rogue);
    await rogue.moveTo(dx + (left ? -70 : 70), { speed: 260, anim: 'carry' });
    ghost.detach();
    sfx.play(kind === 'fire' ? 'fire' : kind === 'shredder' ? 'shred' : 'tear');
    await destroyer.consume(ghost);
    stage.add(new Tombstone({ x: dx + (left ? -130 : 130), y: stage.ground, text: ghost.name }), Z.PROP);
    rogue.setAnim('laugh');
    await d.talk('rogue_wins', { file: ghost.name });
    await d.exit('rogue');
    // The reveal: it was only ever a drawing.
    good.setAnim('idle');
    good.expression = 'sad';
    await good.play('getup');
    await good.moveTo(dx + (left ? -70 : 70), { speed: 260 });
    await good.play('grab');
    const back = destroyer.cough();
    if (back) {
      sfx.play('ding');
      await back.restore();
      back.attachTo(good);
      good.expression = 'happy';
      await d.quip('good', pick([
        'Psst. It was only a drawing. Your real file never moved.',
        'Good news: that was a picture of your file. The real one is fine.',
        'They burned a doodle. I checked the folder. All there.',
        'Relax. Nothing in your folder changed. I counted twice.',
      ]), { ms: 2600 });
      await good.moveTo(sx + (left ? 90 : -90), { speed: 280, anim: 'carry' });
      back.detach();
      await stash.put(back);
    }
    d.toast('Real file: untouched. Obviously.', { color: '#58e07a' });
  } else {
    good.expression = 'happy';
    await good.moveTo(ghost.x, { speed: 300 });
    ghost.panic = false;
    ghost.attachTo(good);
    await good.moveTo(sx + (left ? 90 : -90), { speed: 280, anim: 'carry' });
    ghost.detach();
    await stash.put(ghost);
    sfx.play('ding');
    await stash.fortify(true);
    good.setAnim('cheer');
    await d.talk('good_wins', { file: ghost.name });
    good.setAnim('idle');
  }
  await stage.wait(0.5);
  await destroyer.vanish();
}

export const scenes = { intro, outro, ambient, tip, tidy, heist };
