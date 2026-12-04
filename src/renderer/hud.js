// hud.js: fight HUD (health bars, round / K.O. banners), bet prompt,
// scoreboard pill, toasts and comic "POW!" text. Everything sits on Z.HUD
// and adds itself to the stage when constructed.
import { stage, ease, Z, rand, clamp, lerp } from './stage.js';
import { sfx } from './sfx.js';
import { rrect, fitText } from './fx.js';

const SANS = '-apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';
const PUNCHY = '"Avenir Next Condensed", "Helvetica Neue", Impact, system-ui, sans-serif';
export const COLORS = { rogue: '#ff3b3b', good: '#3b9dff' };

function outlinedText(ctx, text, x, y, fill, stroke = 'rgba(0,0,0,0.85)', lw = 4) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// =========================================================================
// FightHud
// =========================================================================
export class FightHud {
  constructor({ rogueName = 'Rogue', goodName = 'Good' } = {}) {
    this.rogueName = rogueName;
    this.goodName = goodName;
    this.hp = { rogue: 100, good: 100 };
    this.lag = { rogue: 100, good: 100 };
    this.lagDelay = { rogue: 0, good: 0 };
    this.shakeT = { rogue: 0, good: 0 };
    this.heal = { rogue: 0, good: 0 };
    this.slide = 0;
    this.banner = null;
    stage.add(this, Z.HUD);
  }

  set(side, hp) {
    if (!(side in this.hp)) return;
    hp = clamp(hp, 0, 100);
    const prev = this.hp[side];
    this.hp[side] = hp;
    if (hp < prev) {
      this.shakeT[side] = 0.3;
      this.lagDelay[side] = 0.45;
    } else {
      this.lag[side] = hp;
      if (hp > prev) this.heal[side] = 1;
    }
  }

  show() {
    return stage.tween(this, { slide: 1 }, 0.45, ease.back);
  }

  hide() {
    return stage.tween(this, { slide: 0 }, 0.3, ease.in);
  }

  async round(text = 'ROUND 1') {
    try {
      sfx.play('whoosh');
      this.banner = { text, size: 110, age: 0 };
      await stage.wait(0.95);
      sfx.play('punch');
      stage.shake(8, 0.25);
      this.banner = { text: 'FIGHT!', size: 160, age: 0 };
      await stage.wait(0.75);
    } finally {
      this.banner = null;
    }
  }

  async ko(winner) {
    try {
      sfx.play('ko');
      stage.shake(18, 0.6);
      this.banner = { text: 'K.O.', size: 200, age: 0 };
      const cx = stage.focus ? stage.focus.x : stage.w / 2;
      const cy = stage.focus ? stage.focus.y : stage.h * 0.4;
      stage.burst(cx, cy, { count: 40, color: ['#ffd23f', '#ff8a00', '#ffffff'], shape: 'spark', speed: 700, size: 5, life: 0.8, gravity: 300 });
      stage.burst(cx, cy, { count: 10, color: '#ffd23f', shape: 'text', text: '★', speed: 450, size: 6, life: 1.1 });
      await stage.wait(1.1);
      const name = winner === 'rogue' ? this.rogueName : winner === 'good' ? this.goodName : null;
      sfx.play(winner === 'good' ? 'cheer' : winner === 'rogue' ? 'boo' : 'ding');
      this.banner = {
        text: name ? `${name.toUpperCase()} WINS` : 'NOBODY WINS',
        size: 104,
        color: COLORS[winner] || '#ffffff',
        sub: winner === 'rogue' ? 'flawless? no. smug? extremely.' : winner === 'good' ? 'justice! and a little group hug' : 'everyone is disappointed',
        age: 0,
      };
      await stage.wait(1.6);
    } finally {
      this.banner = null;
    }
  }

  update(dt) {
    if (this.banner) this.banner.age += dt;
    for (const s of ['rogue', 'good']) {
      this.shakeT[s] = Math.max(0, this.shakeT[s] - dt);
      this.heal[s] = Math.max(0, this.heal[s] - dt * 2);
      if (this.lagDelay[s] > 0) this.lagDelay[s] -= dt;
      else if (this.lag[s] > this.hp[s]) this.lag[s] = Math.max(this.hp[s], this.lag[s] - 70 * dt);
    }
  }

  draw(ctx) {
    if (this.slide > 0.001) {
      ctx.save();
      this._bars(ctx);
      ctx.restore();
    }
    if (this.banner) this._banner(ctx);
  }

  _bars(ctx) {
    const W = clamp(stage.w - 520, 420, 760);
    const cx = stage.w / 2;
    const top = (stage.top || 0) + 18 + (this.slide - 1) * 130;
    const barW = (W - 100) / 2;
    const barH = 24;
    const t = stage.time;
    ctx.globalAlpha = clamp(this.slide, 0, 1);
    for (const side of ['rogue', 'good']) {
      const left = side === 'rogue';
      const sh = this.shakeT[side] > 0 ? (Math.random() - 0.5) * 12 * (this.shakeT[side] / 0.3) : 0;
      const x0 = (left ? cx - 50 - barW : cx + 50) + sh;
      const y0 = top + (this.shakeT[side] > 0 ? (Math.random() - 0.5) * 4 : 0);
      const skew = 10;
      const path = (inset = 0) => {
        ctx.beginPath();
        if (left) {
          ctx.moveTo(x0 + skew + inset, y0 + inset);
          ctx.lineTo(x0 + barW - inset, y0 + inset);
          ctx.lineTo(x0 + barW - skew - inset, y0 + barH - inset);
          ctx.lineTo(x0 + inset, y0 + barH - inset);
        } else {
          ctx.moveTo(x0 + inset, y0 + inset);
          ctx.lineTo(x0 + barW - skew - inset, y0 + inset);
          ctx.lineTo(x0 + barW - inset, y0 + barH - inset);
          ctx.lineTo(x0 + skew + inset, y0 + barH - inset);
        }
        ctx.closePath();
      };
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      path(-3);
      ctx.fillStyle = '#111';
      ctx.fill();
      ctx.restore();
      ctx.save();
      path(0);
      ctx.fillStyle = '#2a0f14';
      ctx.fill();
      ctx.clip();
      const frac = this.hp[side] / 100;
      const lag = this.lag[side] / 100;
      // white lagging damage chunk
      ctx.fillStyle = '#ffffff';
      if (left) ctx.fillRect(x0, y0, barW * lag, barH);
      else ctx.fillRect(x0 + barW * (1 - lag), y0, barW * lag, barH);
      const col = COLORS[side];
      const g = ctx.createLinearGradient(0, y0, 0, y0 + barH);
      const low = frac < 0.25 && Math.sin(t * 14) > 0;
      g.addColorStop(0, low ? '#ffd23f' : left ? '#ff8a7a' : '#8ccaff');
      g.addColorStop(0.45, low ? '#ffb000' : col);
      g.addColorStop(1, left ? '#a3121b' : '#1a5ea8');
      ctx.fillStyle = g;
      if (left) ctx.fillRect(x0, y0, barW * frac, barH);
      else ctx.fillRect(x0 + barW * (1 - frac), y0, barW * frac, barH);
      if (this.heal[side] > 0) {
        ctx.fillStyle = `rgba(120,255,160,${this.heal[side] * 0.6})`;
        ctx.fillRect(x0, y0, barW, barH);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x0, y0 + 2, barW, 4);
      ctx.restore();
      path(0);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
      // name + hp
      ctx.font = `800 italic 15px ${SANS}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = left ? 'left' : 'right';
      const nx = left ? x0 + 4 : x0 + barW - 4;
      outlinedText(ctx, this[side + 'Name'].toUpperCase(), nx, y0 + barH + 6, COLORS[side]);
      ctx.font = `700 12px ${SANS}`;
      ctx.textAlign = left ? 'right' : 'left';
      outlinedText(ctx, `${Math.round(this.hp[side])}`, left ? x0 + barW - 12 : x0 + 12, y0 + barH + 7, '#fff', 'rgba(0,0,0,0.85)', 3);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    // VS medallion
    const vy = top + barH / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, vy, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#16161c';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(cx, vy, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `900 italic 24px ${PUNCHY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const pulse = 1 + Math.sin(t * 6) * 0.05;
    ctx.translate(cx, vy + 1);
    ctx.scale(pulse, pulse);
    outlinedText(ctx, 'VS', 0, 0, '#ffd23f', '#000', 4);
  }

  _banner(ctx) {
    const b = this.banner;
    const cx = stage.focus ? stage.focus.x : stage.w / 2;
    const cy = stage.focus ? stage.focus.y : stage.h * 0.4;
    const k = clamp(b.age / 0.18, 0, 1);
    const s = lerp(2.6, 1, ease.out(k)) * (1 + Math.max(0, 0.06 - b.age * 0.02));
    ctx.save();
    ctx.globalAlpha = clamp(k * 2, 0, 1);
    ctx.translate(cx, cy);
    ctx.rotate(-0.05);
    ctx.scale(s, s);
    let size = b.size * (stage.focus ? 0.6 : 1);
    ctx.font = `900 italic ${size}px ${PUNCHY}`;
    const mw = ctx.measureText(b.text).width;
    if (mw > stage.w * 0.86) {
      size = (size * stage.w * 0.86) / mw;
      ctx.font = `900 italic ${size}px ${PUNCHY}`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // drop shadow copy
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(b.text, size * 0.05, size * 0.06);
    ctx.lineWidth = size * 0.1;
    ctx.strokeStyle = '#000';
    ctx.strokeText(b.text, 0, 0);
    if (b.color) {
      ctx.fillStyle = b.color;
    } else {
      const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
      g.addColorStop(0, '#fff6a0');
      g.addColorStop(0.5, '#ffd23f');
      g.addColorStop(1, '#ff6a00');
      ctx.fillStyle = g;
    }
    ctx.fillText(b.text, 0, 0);
    ctx.lineWidth = Math.max(1.5, size * 0.02);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.strokeText(b.text, 0, 0);
    if (b.sub) {
      ctx.font = `700 italic ${Math.round(size * 0.24)}px ${SANS}`;
      outlinedText(ctx, b.sub, 0, size * 0.68, '#fff', '#000', 5);
    }
    ctx.restore();
  }
}

// =========================================================================
// BetPrompt
// =========================================================================
export class BetPrompt {
  constructor({ seconds = 6 } = {}) {
    this.seconds = seconds;
    this.remaining = seconds;
    this.slide = 0;
    this.choice = undefined;
    this.pop = 0;
    this._asking = false;
    this.w = 340;
    this.h = 132;
    stage.add(this, Z.HUD);
  }

  _card() {
    return { x: stage.w / 2 - this.w / 2, y: (stage.top || 0) + 92 + (this.slide - 1) * 40, w: this.w, h: this.h };
  }

  _btn(side) {
    const c = this._card();
    const bw = 146;
    return { x: side === 'rogue' ? c.x + 16 : c.x + c.w - 16 - bw, y: c.y + 60, w: bw, h: 56 };
  }

  bbox() {
    return this._card();
  }

  async ask() {
    const removers = [];
    this.choice = undefined;
    this.remaining = this.seconds;
    try {
      for (const side of ['rogue', 'good']) {
        removers.push(
          stage.addHit({
            bbox: () => (this._asking && this.choice === undefined ? this._btn(side) : null),
            onClick: () => {
              if (this._asking && this.choice === undefined) this.choice = side;
            },
          }),
        );
      }
      sfx.play('ding');
      this._asking = true;
      await stage.tween(this, { slide: 1 }, 0.35, ease.back);
      while (this.choice === undefined && this.remaining > 0) await stage.wait(0.05);
      this._asking = false;
      const choice = this.choice === undefined ? null : this.choice;
      this.choice = choice;
      if (choice) {
        sfx.play('coin');
        const b = this._btn(choice);
        stage.burst(b.x + b.w / 2, b.y + b.h / 2, { count: 18, color: [COLORS[choice], '#ffd23f', '#fff'], shape: 'rect', speed: 380, size: 4 });
        await stage.tween(this, { pop: 1 }, 0.4, ease.out);
      } else {
        sfx.play('boo');
        await stage.wait(0.6);
      }
      await stage.tween(this, { slide: 0 }, 0.25, ease.in);
      return choice;
    } finally {
      this._asking = false;
      for (const r of removers) r();
      this.dead = true;
    }
  }

  update(dt) {
    if (this._asking && this.choice === undefined && this.slide > 0.9) this.remaining = Math.max(0, this.remaining - dt);
  }

  draw(ctx) {
    if (this.slide <= 0.001) return;
    const c = this._card();
    ctx.globalAlpha = clamp(this.slide, 0, 1);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    rrect(ctx, c.x, c.y, c.w, c.h, 16);
    ctx.fillStyle = 'rgba(18,18,26,0.94)';
    ctx.fill();
    ctx.restore();
    rrect(ctx, c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1, 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = `800 20px ${SANS}`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    const timedOut = this.choice === null;
    ctx.fillText(timedOut ? 'Too slow. No bet. Coward.' : this.choice ? 'Bet locked in!' : 'Place your bet!', c.x + 18, c.y + 26);
    ctx.font = `12px ${SANS}`;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('stakes: your pride. payout: also pride.', c.x + 18, c.y + 46);
    // countdown ring
    const rx = c.x + c.w - 32;
    const ry = c.y + 30;
    const frac = this.remaining / this.seconds;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.arc(rx, ry, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = frac < 0.3 ? '#ff3b3b' : '#ffd23f';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(rx, ry, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.font = `800 14px ${SANS}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(this.remaining)), rx, ry + 1);
    // buttons
    const subs = { rogue: 'cheats · odds 3:1', good: 'tries hard · 1:1' };
    for (const side of ['rogue', 'good']) {
      const b = this._btn(side);
      const hover = stage.cursor.x >= b.x && stage.cursor.x <= b.x + b.w && stage.cursor.y >= b.y && stage.cursor.y <= b.y + b.h;
      const chosen = this.choice === side;
      const dim = this.choice && !chosen;
      let s = hover && this._asking ? 1.05 : 1;
      if (chosen) s = 1 + Math.sin(this.pop * Math.PI) * 0.18;
      ctx.save();
      ctx.globalAlpha *= dim ? 0.35 : 1;
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(s, s);
      rrect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 12);
      const g = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
      g.addColorStop(0, side === 'rogue' ? '#ff6b6b' : '#6bb8ff');
      g.addColorStop(1, side === 'rogue' ? '#c81e1e' : '#1f6fd1');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = chosen ? '#ffd23f' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = chosen ? 4 : 2;
      ctx.stroke();
      ctx.font = `900 italic 22px ${SANS}`;
      outlinedText(ctx, side === 'rogue' ? 'ROGUE' : 'GOOD', 0, -6, '#fff', 'rgba(0,0,0,0.45)', 3);
      ctx.font = `600 10.5px ${SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(subs[side], 0, 15);
      ctx.restore();
    }
    ctx.textAlign = 'left';
  }
}

// =========================================================================
// Scoreboard
// =========================================================================
export class Scoreboard {
  constructor({ rogue = 0, good = 0, betsWon = 0, betsLost = 0 } = {}) {
    Object.assign(this, { rogue, good, betsWon, betsLost });
    this.a = 0;
    this.bump = 0;
    stage.add(this, Z.HUD);
  }

  set(v = {}) {
    for (const k of ['rogue', 'good', 'betsWon', 'betsLost']) if (v[k] !== undefined && v[k] !== this[k]) {
      this[k] = v[k];
      this.bump = 1;
    }
  }

  show() {
    return stage.tween(this, { a: 1 }, 0.3, ease.out);
  }

  hide() {
    return stage.tween(this, { a: 0 }, 0.25, ease.in);
  }

  update(dt) {
    this.bump = Math.max(0, this.bump - dt * 3);
  }

  draw(ctx) {
    if (this.a <= 0.001) return;
    const segs = [
      [`ROGUE ${this.rogue}`, COLORS.rogue, 800],
      [' : ', '#fff', 800],
      [`${this.good} GOOD`, COLORS.good, 800],
      [`  ·  bets ${this.betsWon}W ${this.betsLost}L`, 'rgba(255,255,255,0.8)', 600],
    ];
    let w = 0;
    for (const s of segs) {
      ctx.font = `${s[2]} 13px ${SANS}`;
      s.w = ctx.measureText(s[0]).width;
      w += s.w;
    }
    const pw = w + 28;
    const ph = 30;
    const x = stage.w - pw - 14;
    const y = (stage.top || 0) + 14 + (this.a - 1) * 20;
    ctx.globalAlpha = this.a;
    const sc = 1 + this.bump * 0.12;
    ctx.translate(x + pw / 2, y + ph / 2);
    ctx.scale(sc, sc);
    ctx.translate(-pw / 2, -ph / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 12;
    rrect(ctx, 0, 0, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(16,16,22,0.9)';
    ctx.fill();
    ctx.restore();
    rrect(ctx, 0.5, 0.5, pw - 1, ph - 1, ph / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    let cx = 14;
    ctx.textBaseline = 'middle';
    for (const s of segs) {
      ctx.font = `${s[2]} 13px ${SANS}`;
      ctx.fillStyle = s[1];
      ctx.fillText(s[0], cx, ph / 2 + 1);
      cx += s.w;
    }
  }
}

// =========================================================================
// toast + comicText
// =========================================================================
class Toast {
  constructor(text, { ms, x, y, color = '#ffd23f' } = {}) {
    this.text = String(text);
    this.dur = (ms || Math.max(1600, 900 + this.text.length * 45)) / 1000;
    this.x = x ?? stage.w / 2;
    this.y = y ?? Math.min(stage.h - 110, stage.ground - 80);
    this.color = color;
    this.age = 0;
  }
  update(dt) {
    this.age += dt;
    if (this.age >= this.dur) this.dead = true;
  }
  draw(ctx) {
    const t = this.age;
    const a = Math.min(1, t / 0.15, (this.dur - t) / 0.3);
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = `700 15px ${SANS}`;
    const txt = fitText(ctx, this.text, stage.w - 80);
    const tw = ctx.measureText(txt).width;
    const pw = tw + 40;
    const ph = 34;
    const x = clamp(this.x - pw / 2, 8, stage.w - pw - 8);
    const y = clamp(this.y - (t / this.dur) * 34 - ph / 2 + (t < 0.15 ? (1 - t / 0.15) * 10 : 0), 8, stage.h - ph - 8);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    rrect(ctx, x, y, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(16,16,22,0.92)';
    ctx.fill();
    ctx.restore();
    rrect(ctx, x + 0.5, y + 0.5, pw - 1, ph - 1, ph / 2);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(x + 17, y + ph / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x + 28, y + ph / 2 + 1);
  }
}

const liveToasts = [];
export function toast(text, opts = {}) {
  for (let i = liveToasts.length - 1; i >= 0; i--) if (liveToasts[i].dead || !stage.entities.includes(liveToasts[i])) liveToasts.splice(i, 1);
  const t = new Toast(text, opts);
  if (opts.y === undefined && opts.x === undefined) {
    // only one default-position toast at a time: fast-fade the older ones
    for (const o of liveToasts) if (o.stackable) o.age = Math.max(o.age, o.dur - 0.2);
    t.stackable = true;
  }
  liveToasts.push(t);
  return stage.add(t, Z.HUD);
}

class Comic {
  constructor(text, x, y, { color = '#ff3b3b', size = 44 } = {}) {
    this.text = String(text);
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = size;
    this.age = 0;
    this.dur = 0.8;
    this.rot = rand(-0.25, 0.25);
    this.seed = Math.random() * 10;
  }
  update(dt) {
    this.age += dt;
    if (this.age >= this.dur) this.dead = true;
  }
  draw(ctx) {
    const t = this.age;
    let s;
    if (t < 0.1) s = ease.out(t / 0.1) * 1.3;
    else if (t < 0.22) s = lerp(1.3, 1, (t - 0.1) / 0.12);
    else s = 1 + (t - 0.22) * 0.15;
    const a = t < 0.55 ? 1 : clamp(1 - (t - 0.55) / (this.dur - 0.55), 0, 1);
    ctx.font = `900 italic ${this.size}px ${PUNCHY}`;
    const tw = ctx.measureText(this.text).width;
    const rx = tw * 0.62 + 22;
    const ry = this.size * 1.0;
    const x = clamp(this.x, rx + 6, stage.w - rx - 6);
    const y = clamp(this.y, ry + 6, stage.h - ry - 6);
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(this.rot + Math.sin(t * 28) * 0.09 * Math.max(0, 1 - t * 2));
    ctx.scale(s, s);
    // starburst
    const n = 14;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const ang = (i / (n * 2)) * Math.PI * 2;
      const out = i % 2 === 0;
      const j = out ? 1 + 0.18 * Math.sin(i * 7.3 + this.seed) : 0.72;
      ctx.lineTo(Math.cos(ang) * rx * j, Math.sin(ang) * ry * j);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffe14a';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(this.text, 3, 4);
    outlinedText(ctx, this.text, 0, 0, this.color, '#111', Math.max(4, this.size * 0.14));
  }
}

export function comicText(text, x, y, opts = {}) {
  return stage.add(new Comic(text, x, y, opts), Z.FX + 1);
}
