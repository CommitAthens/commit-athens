// Dev page for rig.js: grid of every loop, plus a scripted rogue and good stick.
import { stage, Z } from '../src/renderer/stage.js';
import { Stick, LOOPS, ONESHOTS, ANIMS } from '../src/renderer/rig.js';

stage.init(document.getElementById('c'));
const sticks = [];
const add = (s) => { sticks.push(s); stage.add(s, Z.STICK); return s; };
stage.add({ update() {}, draw(ctx) { for (const s of sticks) s.drawBubble(ctx); } }, Z.BUBBLE);

const cols = 9;
LOOPS.forEach((name, i) => {
  const s = add(new Stick({ id: i % 2 ? 'good' : 'rogue', color: i % 2 ? '#3b9dff' : '#ff3b3b', accent: i % 2 ? '#ffd23f' : '#ffd23f', scale: 0.8 }));
  s.x = 70 + (i % cols) * ((stage.w - 140) / (cols - 1));
  s.y = 150 + Math.floor(i / cols) * 170;
  s.label = name;
  s.setAnim(name);
});
stage.add({ update() {}, draw(ctx) {
  ctx.font = '700 13px system-ui'; ctx.textAlign = 'center';
  for (const s of sticks) if (s.label) {
    ctx.fillStyle = '#000'; ctx.fillRect(s.x - 34, s.y + 8, 68, 18);
    ctx.fillStyle = '#fff'; ctx.fillText(s.label, s.x, s.y + 22);
  }
} }, Z.HUD);

// ?big=1 : two large sticks for close inspection of faces and limbs
const q = new URLSearchParams(location.search);
if (q.get('big')) {
  for (const s of sticks) s.visible = false, s.label = null;
  const ex = q.get('ex') || 'neutral';
  const a = add(new Stick({ id: 'rogue', color: '#ff3b3b', accent: '#ffd23f', scale: 3 }));
  const b = add(new Stick({ id: 'good', color: '#3b9dff', accent: '#ffd23f', scale: 3 }));
  a.x = stage.w * 0.3; b.x = stage.w * 0.7; a.y = b.y = stage.h - 60; b.facing = -1;
  a.expression = b.expression = ex;
  a.setAnim(q.get('anim') || 'idle'); b.setAnim(q.get('anim') || 'idle');
}

// ---- scripted pair on the floor -------------------------------------------------
// ?script=0 disables; ?shot=name plays just that one-shot on repeat (snapshots)
const rogue = add(new Stick({ id: 'rogue', color: '#ff3b3b', accent: '#ffd23f' }));
const good = add(new Stick({ id: 'good', color: '#3b9dff', accent: '#ffd23f' }));
rogue.x = stage.w * 0.4; good.x = stage.w * 0.6; rogue.y = good.y = stage.ground;
rogue.faceTo(good.x); good.faceTo(rogue.x);
const log = { text: '' };
stage.add({ update() {}, draw(ctx) {
  ctx.font = '700 14px system-ui'; ctx.fillStyle = "#000"; ctx.fillRect(stage.w - 268, 8, 260, 22);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(log.text, stage.w - 262, 24);
} }, Z.HUD);

async function demo() {
  const G = () => stage.ground;
  const shot = q.get('shot');
  if (shot) { for (;;) { log.text = shot; await Promise.all([rogue.play(shot), good.play(shot)]); await stage.wait(0.3); } }
  if (q.get('moods')) {
    rogue.say('Normal bubble, a little longer so it wraps onto a second line, ok?', { ms: 60000 });
    good.say('I am WHISPERING', { mood: 'whisper', ms: 60000 });
    rogue.x = 40; good.x = stage.w - 40;
    const c = add(new Stick({ id: 'rogue', color: '#ff3b3b', accent: '#ffd23f' })); c.x = stage.w * 0.4; c.y = 170;
    const d = add(new Stick({ id: 'good', color: '#3b9dff', accent: '#ffd23f' })); d.x = stage.w * 0.65; d.y = 470;
    c.say('give me your files', { mood: 'shout', ms: 60000 });
    d.say('hmm, maybe a backup?', { mood: 'think', ms: 60000 });
    return;
  }
  for (;;) {
    for (const name of q.get('skip') ? [] : ONESHOTS) {
      log.text = 'play ' + name;
      await Promise.all([rogue.play(name), good.play(name === 'knockdown' ? 'block' : name)]);
      if (name === 'knockdown') { await stage.wait(0.4); log.text = 'play getup'; await rogue.play('getup'); }
      await stage.wait(0.25);
    }
    log.text = 'moveTo';
    await Promise.all([rogue.moveTo(stage.w * 0.2), good.moveTo(stage.w * 0.8, { anim: 'walk', speed: 140 })]);
    rogue.faceTo(good.x); good.faceTo(rogue.x);
    log.text = 'jumpTo';
    await rogue.jumpTo(stage.w * 0.3, G() - 120);
    await rogue.jumpTo(stage.w * 0.4, G());
    log.text = 'flyTo';
    await good.flyTo(stage.w * 0.6, G());
    good.faceTo(rogue.x);
    log.text = 'say';
    await rogue.say('Oh, you saved that? Cute.');
    await good.say('Please do not mind my sibling, they are going through a phase!');
    await rogue.say('MINE NOW', { mood: 'shout' });
    await good.say('(it is backed up, right?)', { mood: 'whisper' });
    await rogue.say('what if... I deleted everything', { mood: 'think' });
    log.text = 'cancel';
    const p = rogue.moveTo(0); rogue.say('wheee');
    await stage.wait(0.3); rogue.cancel(); await p.catch((e) => (log.text = 'cancel -> ' + e.name));
    await stage.wait(0.6);
    await rogue.moveTo(stage.w * 0.4, { anim: 'walk', speed: 120 });
    rogue.faceTo(good.x);
  }
}
if (q.get('script') !== '0' && !q.get('big') && !q.get('frozen') && !q.get('faces')) demo().catch((e) => console.error(e));

// ?frozen=0.5 : grid of every one-shot frozen at that fraction of its length
if (q.get('frozen')) {
  for (const s of sticks) s.visible = false, s.label = null, s.shutUp();
  const f = Number(q.get('frozen'));
  ONESHOTS.forEach((name, i) => {
    const s = add(new Stick({ id: i % 2 ? 'good' : 'rogue', color: i % 2 ? '#3b9dff' : '#ff3b3b', accent: '#ffd23f', scale: 0.9 }));
    s.x = 70 + (i % 7) * ((stage.w - 140) / 6); s.y = 180 + Math.floor(i / 7) * 230; s.label = name;
    s.play(name);
    s.update(0.2); s.speed = 0; s.t = ANIMS[name].dur * f; s._blend = 1;
  });
}

// ?faces=1 : every expression at scale 2.2
if (q.get('faces')) {
  for (const s of sticks) s.visible = false, s.label = null, s.shutUp();
  ['neutral', 'smug', 'angry', 'happy', 'sad', 'shock', 'dizzy', 'sleepy'].forEach((ex, i) => {
    const s = add(new Stick({ id: i % 2 ? 'good' : 'rogue', color: i % 2 ? '#3b9dff' : '#ff3b3b', accent: '#ffd23f', scale: 2.2 }));
    s.x = 90 + (i % 4) * ((stage.w - 180) / 3); s.y = 330 + Math.floor(i / 4) * 340; s.expression = ex; s.label = ex;
    s.facing = i % 4 < 2 ? 1 : -1;
  });
}
