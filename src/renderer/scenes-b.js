// Scenes, part B: vandalism and its cleanup.
import { stage, Z, ease, rand, pick, clamp } from './stage.js';
import { FakeDialog, FAKE_DIALOG_KINDS, Graffiti, DarkWebPanel } from './fx.js';
import { Mop, SprayCan, Megaphone } from './props.js';
import { sfx } from './sfx.js';

const shuffled = (arr) => [...arr].sort(() => Math.random() - 0.5);

// PATCH gets rid of one fake dialog. Six different ways, so it never
// looks the same twice in a row.
async function smash(d, dlg, style) {
  const { good, rogue } = d;
  const b = dlg.bbox();
  const cx = b.x + b.w / 2;
  const dir = cx < stage.w / 2 ? 1 : -1;
  const gone = () => { dlg.dead = true; };
  await good.moveTo(clamp(cx - dir * 40, 60, stage.w - 60), { speed: 640 });
  if (style === 'stomp') {
    await good.jumpTo(cx, b.y + 6, { height: 150, duration: 0.45 });
    const st = good.play('stomp', { speed: 1.3 });
    await stage.wait(0.15);
    sfx.play('land');
    stage.shake(7, 0.2);
    d.comicText('STOMP!', cx, b.y - 30, { color: '#3b9dff', size: 38 });
    await Promise.all([st, stage.tween(dlg, { y: stage.h + 220, rotation: dir * 0.5 }, 0.55, ease.in), stage.tween(good, { y: stage.ground }, 0.55, ease.in)]);
    return gone();
  }
  await good.jumpTo(cx - dir * 30, clamp(b.y + b.h + 64, 120, stage.ground), { height: 70, duration: 0.32 });
  good.faceTo(cx);
  if (style === 'tear') {
    const rip = good.play('tear', { speed: 1.4 });
    await stage.wait(0.12);
    sfx.play('tear');
    await Promise.all([rip, dlg.tear()]);
  } else if (style === 'throw' && rogue.visible) {
    await good.play('grab', { speed: 1.4 });
    const toss = good.play('throw', { speed: 1.2 });
    sfx.play('whoosh');
    await stage.tween(dlg, { x: rogue.x - b.w / 2, y: rogue.y - 90 - b.h / 2, scale: 0.25, rotation: dir * 5 }, 0.45, ease.in);
    sfx.play('punch');
    d.comicText('RETURN TO SENDER', rogue.x, rogue.y - 150, { color: '#3b9dff', size: 26 });
    rogue.play('hit').catch(() => {});
    gone();
    await toss;
  } else if (style === 'sweep') {
    const sw = good.play('kick', { speed: 1.2 });
    await stage.wait(0.14);
    sfx.play('whoosh');
    await Promise.all([sw, stage.tween(dlg, { x: dlg.x + dir * (stage.w + 200), rotation: dir * 0.3, alpha: 0.2 }, 0.5, ease.in)]);
    gone();
  } else {
    const up = style === 'uppercut';
    const hit = good.play(up ? 'uppercut' : 'kick', { speed: 1.3 });
    await stage.wait(0.15);
    sfx.play(up ? 'punch' : 'kick');
    stage.shake(6, 0.18);
    d.comicText(up ? 'BEGONE!' : 'DENIED!', cx, b.y + b.h / 2, { color: '#3b9dff', size: 38 });
    stage.burst(cx, b.y + b.h, { count: 12, color: ['#ffffff', '#cfd6e4'], shape: 'rect', speed: 420 });
    const to = up ? { y: -b.h - 260, rotation: dir * 2.5 } : { x: dlg.x + dir * 900, y: dlg.y - 320, rotation: dir * 4 };
    await Promise.all([hit, stage.tween(dlg, { ...to, alpha: 0 }, 0.6, ease.in)]);
    gone();
  }
  if (good.y < stage.ground - 2) await good.jumpTo(good.x, stage.ground, { height: 20, duration: 0.25 });
}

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

  const styles = shuffled(['tear', 'kick', 'uppercut', 'stomp', 'throw', 'sweep']);
  let n = 0;
  let sneaky = d.chaos; // extra dialogs the rogue slips in during cleanup
  while (open.length) {
    // Grand finale: the last few all go at once.
    if (open.length <= 4 && open.length >= 2 && sneaky <= 0) {
      await good.moveTo(stage.w / 2, { speed: 680 });
      good.expression = 'angry';
      d.quip('good', pick(['ENOUGH!', 'FORCE QUIT!', 'CONTROL. ALT. DELETE!']), { mood: 'shout', ms: 1200 }).catch(() => {});
      await good.jumpTo(stage.w / 2, clamp(stage.ground - 300, 160, stage.ground), { height: 160, duration: 0.5 });
      const boom = good.play('jumpjoy', { speed: 1.2 });
      await stage.wait(0.18);
      sfx.play('ko');
      stage.shake(20, 0.5);
      d.comicText('FORCE QUIT!', stage.w / 2, stage.ground - 420, { color: '#3b9dff', size: 72 });
      stage.burst(good.x, good.y - 60, { count: 46, color: ['#3b9dff', '#ffffff', '#ffd23f'], shape: 'spark', speed: 900, life: 0.8, gravity: 200 });
      const blown = open.splice(0);
      await Promise.all([
        boom,
        ...blown.map((dlg) => {
          const b = dlg.bbox();
          const ang = Math.atan2(b.y + b.h / 2 - (good.y - 60), b.x + b.w / 2 - good.x);
          return stage
            .tween(dlg, { x: dlg.x + Math.cos(ang) * 1700, y: dlg.y + Math.sin(ang) * 1300, rotation: rand(-5, 5), alpha: 0 }, 0.75, ease.in)
            .then(() => { dlg.dead = true; });
        }),
      ]);
      if (rogue.visible) rogue.flyTo(clamp(rogue.x + (rogue.x < stage.w / 2 ? -200 : 200), 80, stage.w - 80), stage.ground, { height: 160, duration: 0.6, spins: 1 }).catch(() => {});
      await good.jumpTo(good.x, stage.ground, { height: 20, duration: 0.4 });
      break;
    }
    const dlg = open.shift();
    await smash(d, dlg, styles[n++ % styles.length]);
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
      y: stage.ground - rand(250, 300), // low enough for a mop to reach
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
    // Start at the left edge of this drawing and scrub across it, mop up,
    // so the wipe happens exactly where the mop is.
    const b = g.bbox();
    // Where the paint actually is. A mop on the floor erases the floor, and
    // this tag is up on the screen, so PATCH has to go up to it.
    const brushY = b.y + b.h - 14;
    const startX = clamp(b.x + 26, 60, stage.w - 60);
    const tx = clamp(b.x + b.w + 30, 60, stage.w - 60);
    await good.moveTo(startX, { speed: 420 });
    good.faceTo(tx);
    good.heldAngle = 0;
    good.setAnim('mop');
    // Measure where the brush head really hangs, then choose the height that
    // puts it on the paint. No magic number.
    await stage.wait(0.06);
    const brushOff = good.handPos().y + 46 - good.y;
    const standY = clamp(brushY - brushOff, (stage.top || 0) + 90, stage.ground);
    const reach = standY < stage.ground - 6;
    if (reach) await good.jumpTo(startX, standY, { height: 130, duration: 0.5 });
    sfx.play('whoosh');
    // The paint only goes where the mop has been: the eraser is the brush
    // head, sampled every frame, not a timer over the whole drawing.
    // The mop also has weight: it moves on the rig's own locomotion, so it
    // accelerates, cruises and brakes into the stop instead of sliding at a
    // constant speed like it is on rails.
    const sweep = reach
      ? good.jumpTo(tx, standY, { height: 20, duration: clamp(Math.abs(tx - startX) / 330, 0.6, 1.8) })
      : good.moveTo(tx, { speed: 215, anim: 'mop' });
    const scrub = (async () => {
      const deadline = stage.time + 9;
      while (!g.dead && stage.time < deadline) {
        const hand = good.handPos();
        g.wipe(hand.x + good.facing * 6, hand.y + 46, 58);
        if (!good._motion) break;
        await stage.wait(1 / 60);
      }
      if (!g.dead) {
        const hand = good.handPos();
        g.wipe(hand.x + good.facing * 6, hand.y + 46, 58);
      }
    })();
    await Promise.all([scrub, sweep]);
    if (reach) await good.jumpTo(tx, stage.ground, { height: 30, duration: 0.32 });
    if (!g.dead) await g.wipeAll(0.28);
    stage.burst(good.x, b.y + b.h / 2, { count: 8, color: ['#ffffff', '#9fe8ff'], speed: 160, gravity: 200 });
    good.heldAngle = null;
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
    // It is asleep ON the pointer, so while it snores it rides along. The
    // moment the pointer pulls away it drops from where it actually is,
    // not from where it first dozed off.
    d.talk('sleep_on_cursor', {}, { only: 'rogue' }).catch(() => {});
    const t0 = stage.time;
    let snored = 0;
    while (stage.time - t0 < 9) {
      await stage.wait(1 / 60);
      const c = stage.cursor;
      const tx = clamp(c.x, 40, stage.w - 40);
      const ty = clamp(c.y + 18, 120, stage.ground);
      // a lazy grip, so the body lags a little behind the pointer
      rogue.x += (tx - rogue.x) * 0.4;
      rogue.y += (ty - rogue.y) * 0.4;
      if (stage.time - t0 - snored > 2.4) {
        snored = stage.time - t0;
        sfx.play('snore');
      }
      if (Math.hypot(stage.cursor.x - start.x, stage.cursor.y - start.y) > 70) break;
    }
    // You pulled the pointer out from under it: down it goes.
    rogue.shutUp();
    rogue.expression = 'shock';
    d.comicText('!?', rogue.x, rogue.y - 120, { color: '#ffd23f', size: 40 });
    sfx.play('whoosh');
    const fall = clamp((stage.ground - rogue.y) / 900, 0.25, 0.8);
    await rogue.flyTo(clamp(rogue.x + rand(-60, 60), 60, stage.w - 60), stage.ground, { height: 30, duration: fall, spins: 1 });
    sfx.play('land');
    stage.shake(9, 0.25);
    d.comicText('THUD', rogue.x, rogue.y - 60, { color: '#ffffff', size: 44 });
    stage.burst(rogue.x, stage.ground, { count: 14, color: ['#d8d8d8', '#ffffff'], speed: 240, spread: Math.PI, gravity: 500 });
    rogue.expression = 'dizzy';
    rogue.setAnim('lie');
    await stage.wait(1.1);
    await rogue.play('getup');
    rogue.expression = 'angry';
    rogue.setAnim('idle');
    await d.talk('woken', { files: [] }, { only: 'rogue' });
    if (Math.random() < 0.6) {
      await d.enter('good', clamp(rogue.x + 170, 60, stage.w - 60), { speed: 300 });
      await d.quip('good', pick(['That is what you get for napping on their pointer.', 'Are you okay? Also: deserved.', 'Ten out of ten landing. Zero for the idea.']), { ms: 2000 });
    }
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
