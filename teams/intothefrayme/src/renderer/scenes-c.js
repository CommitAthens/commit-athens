// Scenes, part C: the rampage. GLITCH smashes the glass and sets your
// desktop on fire; PATCH puts it out and tapes the cracks. All painted on
// the overlay: the real desktop is never touched.
import { stage, Z, ease, rand, pick, clamp } from './stage.js';
import { Fire, Crack } from './damage.js';
import { Wrench, SprayCan } from './props.js';
import { sfx } from './sfx.js';

const ROGUE_SMASH = ['Your screen had it coming.', 'Structural test. It failed.', 'Oops. And oops. And oops.', 'I am redecorating.', 'Glass is just a suggestion.'];
const ROGUE_FIRE = ['Your desktop looked cold. I fixed it.', 'Cosy, right? Smells like deadlines.', 'I call this one: "Burnout".', 'Warm colours really open the room up.', 'Relax, it is a dry heat.'];
const GOOD_FIRE = ['FIRE?! Who gave you fire?!', 'Not the desktop! They JUST tidied the icons!', 'Stand back, I trained for this. Online. Once.', 'This is going in my report!'];
const GOOD_DONE = ['Out. All out. Nobody panic. I panicked for you.', 'Good as new. Mostly tape, but new.', 'Fixed! Please do not look too closely.', 'There. Your desktop is safe and only slightly damp.'];

async function rampage(d) {
  const { rogue, good } = d;
  const win = d.frontWindow();
  const cracks = [];
  const fires = [];

  // --- act one: smash ------------------------------------------------------
  await d.enter('rogue', stage.w * rand(0.3, 0.7), { speed: 380 });
  rogue.held = new Wrench();
  rogue.expression = 'smug';
  d.quip('rogue', pick(ROGUE_SMASH), { ms: 1600 }).catch(() => {});
  const hits = 2 + d.chaos;
  for (let i = 0; i < hits; i++) {
    const tx = clamp(stage.w * rand(0.12, 0.88), 100, stage.w - 100);
    const ty = clamp(stage.ground - rand(200, 520), (stage.top || 0) + 140, stage.ground - 160);
    await rogue.moveTo(clamp(tx - 60, 60, stage.w - 60), { speed: 560 });
    await rogue.jumpTo(tx - 34, ty + 70, { height: 90, duration: 0.38 });
    rogue.faceTo(tx);
    const swing = rogue.play(pick(['punch', 'uppercut', 'kick']), { speed: 1.3 });
    await stage.wait(0.16);
    const c = stage.add(new Crack({ x: tx, y: ty, size: rand(110, 190) }));
    cracks.push(c);
    sfx.play('punch');
    sfx.play('tear');
    stage.shake(12, 0.3);
    d.comicText(pick(['CRACK!', 'SMASH!', 'KRSSH!', 'TINK!']), tx, ty - 70, { color: '#ffffff', size: 44 });
    stage.burst(tx, ty, { count: 18, color: ['#ffffff', '#cfe8ff', '#9fd0ff'], shape: 'rect', speed: 460, size: 3 });
    await Promise.all([swing, stage.tween(c, { grow: 1 }, 0.22, ease.out)]);
    await rogue.jumpTo(rogue.x, stage.ground, { height: 20, duration: 0.3 });
  }

  // --- act two: fire -------------------------------------------------------
  rogue.held = new SprayCan({ color: '#ff8a00' });
  const lines = [{ x: 0, y: stage.ground, w: stage.w }]; // the Dock line
  if (win) lines.push({ x: win.x, y: win.y, w: win.w }); // top of the front window
  await rogue.moveTo(stage.w * 0.5, { speed: 420 });
  rogue.setAnim('spray');
  d.quip('rogue', pick(ROGUE_FIRE), { ms: 2200 }).catch(() => {});
  for (const l of lines) {
    const f = stage.add(new Fire(l));
    fires.push(f);
    sfx.play('fire');
    await stage.tween(f, { intensity: 1 }, 1.1, ease.out);
  }
  rogue.setAnim('laugh');
  await stage.wait(1.4);

  // --- act three: PATCH to the rescue --------------------------------------
  await d.enter('good', stage.w * 0.12, { speed: 520 });
  good.expression = 'shock';
  await d.quip('good', pick(GOOD_FIRE), { mood: 'shout', ms: 1500 });
  good.held = new SprayCan({ color: '#9fe8ff' });
  good.expression = 'angry';
  rogue.setAnim('idle');
  for (const f of fires) {
    if (f.y < stage.ground - 4) await good.jumpTo(clamp(f.x + 40, 60, stage.w - 60), f.y, { height: 160, duration: 0.6 });
    else await good.moveTo(clamp(f.x + 60, 60, stage.w - 60), { speed: 520 });
    good.faceTo(f.x + f.w);
    good.setAnim('spray');
    sfx.play('spray');
    const foam = stage.add({ update() { stage.burst(good.x + 40, good.y - 70, { count: 2, color: ['#ffffff', '#dff6ff'], speed: 300, spread: 0.7, angle: -0.3, life: 0.5, gravity: 300, size: 4 }); }, draw() {} });
    const end = clamp(f.x + f.w - 60, 60, stage.w - 60);
    await Promise.all([stage.tween(good, { x: end }, 1.5, ease.inOut), stage.tween(f, { intensity: 0 }, 1.6, ease.in)]);
    stage.remove(foam);
    stage.remove(f);
    good.setAnim('idle');
    if (good.y < stage.ground - 4) await good.jumpTo(good.x, stage.ground, { height: 30, duration: 0.4 });
  }
  good.held = new Wrench();
  for (const c of cracks) {
    await good.moveTo(clamp(c.x - 50, 60, stage.w - 60), { speed: 600 });
    await good.jumpTo(c.x - 30, c.y + 70, { height: 80, duration: 0.34 });
    good.faceTo(c.x);
    const fix = good.play('grab', { speed: 1.5 });
    sfx.play('pop');
    await Promise.all([fix, stage.tween(c, { taped: 1 }, 0.25, ease.back)]);
    await good.jumpTo(good.x, stage.ground, { height: 20, duration: 0.28 });
  }
  good.held = null;
  good.expression = 'happy';
  good.setAnim('cheer');
  await d.quip('good', pick(GOOD_DONE), { ms: 2400 });
  good.setAnim('idle');
  await Promise.all(cracks.map((c) => stage.tween(c, { alpha: 0 }, 1.2)));
  for (const c of cracks) stage.remove(c);
  rogue.held = null;
  await rogue.play('shrug');
  d.toast('Painted damage only. Your real desktop never changed.', { color: '#58e07a' });
}

// Full-screen rows of green characters sliding sideways, movie-hacker style.
class MatrixRain {
  constructor() {
    this.alpha = 0;
    this.z = Z.GRAFFITI;
    this.t = 0;
    this.msg = '';
    const glyphs = '01<>/\\{}[]#$%&*+=ｱｲｳｴｵｶｷｸｹｺ01ABCDEF';
    const cols = Math.ceil(stage.w / 11) + 40;
    this.rows = [];
    for (let y = (stage.top || 0) + 14; y < stage.h; y += 20) {
      let s = '';
      for (let i = 0; i < cols; i++) s += Math.random() < 0.22 ? ' ' : glyphs[Math.floor(Math.random() * glyphs.length)];
      this.rows.push({ y, s, speed: rand(40, 220) * (Math.random() < 0.5 ? 1 : -1), bright: Math.random() < 0.18 });
    }
  }
  update(dt) {
    this.t += dt;
  }
  draw(ctx) {
    if (this.alpha <= 0.01) return;
    ctx.globalAlpha = this.alpha * 0.82;
    ctx.fillStyle = 'rgba(0,10,2,0.78)';
    ctx.fillRect(0, 0, stage.w, stage.h);
    ctx.font = '15px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'top';
    for (const r of this.rows) {
      const span = 11 * 40;
      const off = (((this.t * r.speed) % span) + span) % span;
      ctx.globalAlpha = this.alpha * (r.bright ? 1 : 0.55);
      ctx.fillStyle = r.bright ? '#b6ffcb' : '#22e05a';
      ctx.fillText(r.s, -off, r.y);
    }
    if (this.msg) {
      ctx.globalAlpha = this.alpha;
      const blink = Math.floor(this.t * 3) % 2 === 0;
      ctx.font = '800 64px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(this.msg).width + 80;
      ctx.fillStyle = 'rgba(0,0,0,0.9)';
      ctx.fillRect(stage.w / 2 - w / 2, stage.h * 0.4 - 60, w, 120);
      ctx.strokeStyle = '#22e05a';
      ctx.lineWidth = 3;
      ctx.strokeRect(stage.w / 2 - w / 2, stage.h * 0.4 - 60, w, 120);
      ctx.fillStyle = blink ? '#b6ffcb' : '#22e05a';
      ctx.fillText(this.msg, stage.w / 2, stage.h * 0.4);
    }
  }
}

const HACK_STEPS = ['BYPASSING FIREWALL…', 'GUESSING PASSWORD: "password"', 'IT WAS "password"', 'DOWNLOADING YOUR VIBES', 'ACCESS GRANTED'];
const ROGUE_HACK = ['I am in.', 'Mainframe: hacked. Whatever a mainframe is.', 'Typing fast means I am winning.', 'Two keyboards would be faster.'];
const GOOD_HACK = ['That is a screensaver and you know it!', 'You are not "in" anything. That is green text!', 'Stop "hacking". You do not even have Wi-Fi.'];

// PATCH does not argue with green text. PATCH ships a fix.
const PATCH_DIFF = [
  'diff --git a/firewall.js b/firewall.js',
  '- if (intruder) allow();',
  '+ if (intruder) yeet();',
  '+ // sorry about my brother',
  '+ // and about the wall of green',
];

// A little floating diff window: the patch PATCH is writing, line by line.
class PatchConsole {
  constructor({ x, y }) {
    this.x = x;
    this.y = y;
    this.w = 470;
    this.h = 214;
    this.lines = [];
    this.applied = false;
    this.alpha = 0;
    this.t = 0;
    this.z = Z.HUD - 2;
  }
  add(line) {
    this.lines.push(line);
  }
  update(dt) {
    this.t += dt;
  }
  draw(ctx) {
    if (this.alpha <= 0.01) return;
    const { w, h } = this;
    const x = Math.round(this.x - w / 2);
    const y = Math.round(this.y - h);
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = 'rgba(6,14,30,0.95)';
    ctx.strokeStyle = '#3b9dff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b9dff';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 30, { tl: 10, tr: 10, bl: 0, br: 0 });
    ctx.fill();
    ctx.fillStyle = '#04101f';
    ctx.font = '800 15px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PATCH v1.0  ~  patch.diff', x + 14, y + 16);
    ctx.font = '500 14px ui-monospace, Menlo, monospace';
    let ly = y + 50;
    for (const line of this.lines) {
      ctx.fillStyle = line.startsWith('+') ? '#7fe0a0' : line.startsWith('-') ? '#ff8a8a' : '#9fb4c8';
      ctx.fillText(line.length > 48 ? `${line.slice(0, 47)}…` : line, x + 16, ly);
      ly += 22;
    }
    if (!this.applied && Math.floor(this.t * 3.4) % 2 === 0) {
      ctx.fillStyle = '#7fb6ff';
      ctx.fillRect(x + 16, ly - 8, 8, 15);
    }
    if (this.applied) {
      ctx.save();
      ctx.translate(x + w - 92, y + h - 44);
      ctx.rotate(-0.12);
      ctx.strokeStyle = '#58e07a';
      ctx.lineWidth = 3;
      ctx.strokeRect(-52, -20, 104, 40);
      ctx.fillStyle = '#58e07a';
      ctx.font = '900 22px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('APPLIED', 0, 1);
      ctx.restore();
    }
    ctx.restore();
  }
}


// GLITCH "hacks your PC": the whole screen fills with green text. It is a
// picture of hacking. PATCH pulls the plug.
async function hack(d) {
  const { rogue, good } = d;
  await d.enter('rogue', stage.w * 0.5, { speed: 380 });
  rogue.expression = 'smug';
  await d.quip('rogue', pick(['Watch this. I am going to hack your PC.', 'Time to hack the planet. Starting with you.']), { ms: 1900 });
  rogue.setAnim('type');
  const rain = stage.add(new MatrixRain());
  sfx.play('zap');
  await stage.tween(rain, { alpha: 1 }, 0.7);
  for (const step of HACK_STEPS) {
    rain.msg = step;
    sfx.play(step === 'ACCESS GRANTED' ? 'alarm' : 'coin');
    await stage.wait(step === 'ACCESS GRANTED' ? 1.6 : 1.0);
  }
  rogue.setAnim('laugh');
  await d.quip('rogue', pick(ROGUE_HACK), { ms: 1800 });
  await d.enter('good', stage.w * 0.5 + 190, { speed: 520 });
  good.expression = 'angry';
  await d.quip('good', pick(GOOD_HACK), { mood: 'shout', ms: 2000 });

  // Fighting green text with green text is a losing game. PATCH writes code.
  await good.moveTo(stage.w * 0.5 - 215, { speed: 540 });
  good.faceTo(stage.w * 0.5);
  good.setAnim('type');
  const box = stage.add(new PatchConsole({ x: stage.w * 0.5 - 60, y: stage.ground - 250 }));
  await stage.tween(box, { alpha: 1 }, 0.22);
  sfx.play('pop');
  await stage.wait(0.3);
  for (const line of PATCH_DIFF) {
    box.add(line);
    sfx.play('pop');
    await stage.wait(0.42);
  }
  box.applied = true;
  sfx.play('ding');
  stage.shake(5, 0.22);
  // Somewhere behind the wall of green, one of those lines takes effect.
  rain.msg = 'PATCH APPLIED — 1 FILE CHANGED';
  rain.rows.forEach((r, i) => { if (i % 5 === 0) r.bright = true; });
  good.setAnim('cheer');
  await stage.wait(1.15);
  await stage.tween(box, { alpha: 0 }, 0.25);
  stage.remove(box);

  await good.moveTo(stage.w - 120, { speed: 560 });
  await good.play('grab', { speed: 1.3 });
  rain.msg = 'CONNECTION LOST (PATCH UNPLUGGED IT)';
  sfx.play('zap');
  stage.shake(10, 0.3);
  await stage.wait(0.9);
  await stage.tween(rain, { alpha: 0 }, 0.5);
  stage.remove(rain);
  rogue.setAnim('idle');
  rogue.expression = 'sad';
  await rogue.play('facepalm');
  good.expression = 'happy';
  await d.quip('good', 'Nothing was hacked. It was green text and confidence.', { ms: 2400 });
}

export const scenes = { rampage, hack };
