// Scenes, part B: vandalism and its cleanup.
import { stage, Z, ease, rand, pick, clamp } from './stage.js';
import { FakeDialog, FAKE_DIALOG_KINDS, Graffiti, DarkWebPanel } from './fx.js';
import { Mop, SprayCan, Megaphone } from './props.js';
import { sfx } from './sfx.js';

const shuffled = (arr) => [...arr].sort(() => Math.random() - 0.5);

// Fake system dialogs everywhere; the good one rips them down one by one.
async function dialogs(d) {
  const { rogue, good } = d;
  const count = [4, 7, 10][d.chaos - 1];
  const kinds = shuffled(FAKE_DIALOG_KINDS);
  const next = d.prefetch('fake_dialogs');
  await d.enter('rogue', stage.w * rand(0.35, 0.65), { speed: 340 });
  rogue.held = new Megaphone();
  await rogue.play('taunt');
  const open = [];
  for (let i = 0; i < count; i++) {
    const dlg = new FakeDialog({
      kind: kinds[i % kinds.length],
      x: rand(40, Math.max(60, stage.w - 440)),
      y: rand(70, Math.max(90, stage.ground - 420)),
      rotation: rand(-0.06, 0.06),
    });
    stage.add(dlg, Z.DIALOG);
    open.push(dlg);
    sfx.play(i % 3 === 0 ? 'alarm' : 'pop');
    await stage.wait(i < 3 ? 0.45 : 0.18);
  }
  rogue.setAnim('laugh');
  const lines = await next();
  await d.speak(lines.filter((l) => l.who === 'rogue').slice(0, 1));

  await d.enter('good', rogue.x + (rogue.x < stage.w / 2 ? 200 : -200), { speed: 460 });
  good.expression = 'shock';
  const reply = lines.find((l) => l.who === 'good');
  await d.quip('good', reply ? reply.text : 'None of these are real! Do not click anything!', { mood: 'shout', ms: 1500 });
  rogue.setAnim('idle');
  rogue.held = null;

  let sneaky = d.chaos; // extra dialogs the rogue slips in during cleanup
  while (open.length) {
    const dlg = open.shift();
    const b = dlg.bbox();
    await good.moveTo(clamp(b.x + b.w / 2, 60, stage.w - 60), { speed: 620 });
    await good.jumpTo(b.x + b.w / 2, clamp(b.y + b.h + 70, 120, stage.ground), { height: 60, duration: 0.3 });
    const rip = good.play('tear', { speed: 1.4 });
    await stage.wait(0.12);
    sfx.play('tear');
    await Promise.all([rip, dlg.tear()]);
    await good.jumpTo(good.x, stage.ground, { height: 20, duration: 0.25 });
    if (sneaky > 0 && Math.random() < 0.5) {
      sneaky--;
      const extra = new FakeDialog({ kind: pick(FAKE_DIALOG_KINDS), x: rand(40, stage.w - 440), y: rand(70, stage.ground - 420) });
      stage.add(extra, Z.DIALOG);
      open.push(extra);
      sfx.play('pop');
      d.quip('rogue', pick(['One more. For morale.', 'Missed a spot.', 'I have thousands of these.']), { ms: 1000 }).catch(() => {});
    }
  }
  good.setAnim('cheer');
  good.expression = 'happy';
  await d.quip('good', pick(['All fake. All gone. You are welcome.', 'Clean screen. Deep breath.']));
  good.setAnim('idle');
  await rogue.play('shrug');
}

// The rogue tags your screen; the good one follows with a mop.
async function graffiti(d) {
  const { rogue, good } = d;
  const jobs = shuffled([
    { kind: 'tag', text: pick(['GLITCH WAS HERE', 'skill issue', 'L + ratio', 'ur code smells']) },
    { kind: 'arrow', text: pick(['this guy', 'look at this nerd', 'send help']) },
    { kind: pick(['moustache', 'crown', 'clown', 'stickman', 'scribble']) },
  ]).slice(0, d.chaos);
  const next = d.prefetch('graffiti');
  await d.enter('rogue', stage.w * 0.25, { speed: 340 });
  rogue.held = new SprayCan({ color: '#ff3b3b' });
  const art = [];
  let x = stage.w * 0.2;
  for (const job of jobs) {
    await rogue.moveTo(clamp(x + 90, 80, stage.w - 80), { speed: 380 });
    // x, y is the centre of the drawing; size is px (font size for a tag).
    const g = new Graffiti({
      ...job,
      x: clamp(x + 120, 220, stage.w - 220),
      y: stage.ground - rand(330, 420),
      color: pick(['#ff3b3b', '#ffd23f', '#ff6ad5']),
      size: job.kind === 'tag' ? 64 : 170,
      rotation: rand(-0.08, 0.08),
    });
    g.progress = 0;
    stage.add(g, Z.GRAFFITI);
    art.push(g);
    rogue.setAnim('spray');
    sfx.play('spray');
    await stage.tween(g, { progress: 1 }, 1.5, ease.linear);
    rogue.setAnim('idle');
    x += stage.w * 0.26;
  }
  rogue.held = null;
  await rogue.play('taunt');
  const lines = await next();
  await d.speak(lines.filter((l) => l.who === 'rogue').slice(0, 1));

  await d.enter('good', stage.w * 0.15, { speed: 400 });
  good.held = new Mop();
  const reply = lines.find((l) => l.who === 'good');
  await d.quip('good', reply ? reply.text : pick(['Again?! I just cleaned this screen.', 'This is why we cannot have nice pixels.']), { ms: 1500 });
  rogue.setAnim('laugh');
  for (const g of art) {
    const b = g.bbox();
    await good.moveTo(clamp(b.x + b.w / 2, 60, stage.w - 60), { speed: 420 });
    good.setAnim('mop');
    sfx.play('whoosh');
    await g.wipeAll(1.1);
    stage.remove(g);
  }
  good.setAnim('idle');
  good.held = null;
  rogue.setAnim('idle');
  if (d.chaos >= 3) await d.fight();
  else await d.quip('good', pick(['Spotless. Please keep it that way.', 'Good as new!']));
}

// The rogue lists your files on a very shady market. It gets seized.
async function auction(d) {
  const { rogue, good } = d;
  const px = clamp(stage.w * 0.5 - 210, 20, stage.w - 440);
  const py = clamp(stage.ground - 470, 60, stage.h);
  const names = d.files.length ? d.files.slice(0, 5) : ['nothing_here.txt'];
  const next = d.prefetch('auction', { file: names[0] });
  await d.enter('rogue', px - 70, { anim: 'sneak', speed: 260 });
  rogue.faceTo(px + 200);
  const panel = stage.add(new DarkWebPanel({ x: px, y: py, files: names }), Z.DIALOG);
  sfx.play('zap');
  await panel.open();
  rogue.held = new Megaphone();
  rogue.setAnim('type');
  const lines = await next();
  d.speak(lines.filter((l) => l.who === 'rogue').slice(0, 1)).catch(() => {});
  for (let i = 0; i < 5; i++) {
    panel.addBid(pick(names));
    sfx.play('coin');
    await stage.wait(rand(0.5, 0.9));
  }
  rogue.setAnim('idle');
  await d.quip('rogue', `Going once… going twice… ${names[0]} sold for one expired coupon.`, { ms: 2200 });
  await panel.sold(names[0]);

  await d.enter('good', px + 500, { speed: 480 });
  good.expression = 'angry';
  good.faceTo(px + 200);
  const reply = lines.find((l) => l.who === 'good');
  await d.quip('good', reply ? reply.text : 'You cannot SELL their files! I am reporting this bazaar.', { mood: 'shout', ms: 1600 });
  await good.play('point');
  sfx.play('alarm');
  await panel.seize();
  rogue.held = null;
  await rogue.play('facepalm');
  await d.quip('rogue', pick(['It was a drawing of a market selling drawings of files.', 'Fine. Refunding the raccoon.']), { ms: 2200 });
  good.setAnim('cheer');
  d.toast('Nothing was sold. Nothing left the folder.', { color: '#58e07a' });
  await stage.wait(1.2);
  good.setAnim('idle');
}

// The rogue makes itself at home: on your window, or asleep on your pointer.
async function loiter(d) {
  const { rogue, good } = d;
  const win = d.frontWindow();
  const idle = (stage.world.idleSec || 0) > 20;
  if (!win || idle || Math.random() < 0.3) {
    await d.enter('rogue', clamp(stage.cursor.x - 80, 80, stage.w - 80), { anim: 'sneak', speed: 240 });
    await rogue.jumpTo(stage.cursor.x, clamp(stage.cursor.y + 18, 120, stage.ground), { height: 120 });
    rogue.setAnim('sleep');
    rogue.expression = 'sleepy';
    sfx.play('snore');
    await d.talk('sleep_on_cursor', {}, { only: 'rogue' });
    const start = { x: stage.cursor.x, y: stage.cursor.y };
    for (let t = 0; t < 8; t += 0.1) {
      await stage.wait(0.1);
      if (Math.hypot(stage.cursor.x - start.x, stage.cursor.y - start.y) > 60) break;
      if (Math.round(t * 10) % 25 === 0) sfx.play('snore');
    }
    rogue.expression = 'angry';
    rogue.setAnim('idle');
    await rogue.jumpTo(rogue.x, stage.ground, { height: 90, duration: 0.45 });
    await d.talk('woken', {}, { only: 'rogue' });
    return;
  }
  const next = d.prefetch('loiter_window');
  const seatX = clamp(win.x + win.w * rand(0.25, 0.75), 80, stage.w - 80);
  await d.enter('rogue', clamp(seatX - 120, 60, stage.w - 60), { speed: 320 });
  await rogue.jumpTo(seatX, win.y, { height: 220, duration: 0.7 });
  sfx.play('land');
  rogue.setAnim('sit');
  rogue.expression = 'smug';
  const lines = await next();
  const mine = lines.filter((l) => l.who === 'rogue');
  if (mine.length) await d.speak(mine.slice(0, 2));
  else await d.talk('loiter_window', {}, { only: 'rogue' });
  await d.enter('good', clamp(seatX + 140, 60, stage.w - 60), { speed: 300 });
  good.faceTo(seatX);
  const reply = lines.find((l) => l.who === 'good');
  await d.quip('good', reply ? reply.text : 'Please get down. That is their window, not a sofa.', { ms: 1800 });
  await stage.wait(1.5);
  await d.quip('rogue', pick(['Make me.', 'Five more minutes.', 'The view is terrible. Staying anyway.']), { ms: 1300 });
  await good.play('facepalm');
  rogue.setAnim('idle');
  await rogue.jumpTo(seatX - 60, stage.ground, { height: 80, duration: 0.5 });
}

// Opt-in only: the rogue boots your pointer across the screen.
async function mousekick(d) {
  const { rogue, good } = d;
  if (!d.settings.mouseKick) {
    await d.enter('rogue', clamp(stage.cursor.x - 90, 80, stage.w - 80), { speed: 340 });
    await d.quip('rogue', 'I would kick your pointer, but someone switched that off. Coward.', { ms: 2400 });
    return;
  }
  const start = { x: stage.cursor.x, y: stage.cursor.y };
  await d.enter('rogue', clamp(start.x - 70, 60, stage.w - 60), { speed: 520 });
  await rogue.jumpTo(stage.cursor.x - 34, clamp(stage.cursor.y + 58, 120, stage.ground), { height: 110, duration: 0.4 });
  const from = { x: stage.cursor.x, y: stage.cursor.y };
  const to = { x: clamp(from.x + pick([-1, 1]) * rand(380, 700), 60, stage.w - 60), y: clamp(from.y + rand(-260, 260), 80, stage.ground - 40) };
  const kick = rogue.play('kick', { speed: 1.3 });
  await stage.wait(0.14);
  sfx.play('kick');
  stage.shake(8, 0.25);
  d.comicText('PUNT!', from.x, from.y - 40, { color: '#ffd23f', size: 44 });
  const p = { t: 0 };
  const mover = stage.add({ update() { const k = p.t; d.bridge.send('warp', { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 160 }); }, draw() {} }, Z.FX);
  await Promise.all([kick, stage.tween(p, { t: 1 }, 0.55, ease.out)]);
  stage.remove(mover);
  await rogue.jumpTo(rogue.x, stage.ground, { height: 40, duration: 0.4 });
  rogue.setAnim('laugh');
  await d.talk('mouse_kick', {}, { only: 'rogue' });
  rogue.setAnim('idle');
  if (Math.random() < 0.7) {
    await d.enter('good', clamp(stage.cursor.x, 60, stage.w - 60), { speed: 520 });
    await d.quip('good', pick(['I will get it back! Hold on!', 'Sorry! Fetching your pointer!']), { ms: 1200 });
    const a = { x: stage.cursor.x, y: stage.cursor.y };
    const q = { t: 0 };
    const carry = stage.add({ update() { d.bridge.send('warp', { x: a.x + (start.x - a.x) * q.t, y: a.y + (start.y - a.y) * q.t }); }, draw() {} }, Z.FX);
    good.setAnim('carry');
    await Promise.all([good.moveTo(clamp(start.x, 60, stage.w - 60), { speed: 380, anim: 'carry' }), stage.tween(q, { t: 1 }, 1.1)]);
    stage.remove(carry);
    good.setAnim('idle');
    await d.quip('good', 'There. Right where you left it.', { ms: 1500 });
  }
}

export const scenes = { dialogs, graffiti, auction, loiter, mousekick };
