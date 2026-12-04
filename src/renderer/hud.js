// HUD: fight bars, KO banner, betting, scoreboard, toasts, comic text.
// Everything here is drawn on Z.HUD.
import { stage, ease, Z, Aborted, rand, pick, clamp, lerp } from './stage.js';
import { sfx } from './sfx.js';

export const RED = '#ff3b3b';
export const BLUE = '#3b9dff';
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const font = (size, weight = 800) => `${weight} ${Math.round(size)}px ${FONT}`;

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Outlined text that reads on any wallpaper.
function strokeText(ctx, text, x, y, { fill = '#fff', stroke = '#111', lw = 4 } = {}) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// Dark rounded panel with a drop shadow.
function panel(ctx, x, y, w, h, r = 10, fill = 'rgba(18,18,26,0.92)', edge = 'rgba(255,255,255,0.85)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
}

class Toast {
  constructor(text, { ms, x, y, color }) {
    this.text = String(text);
    this.life = (ms ?? 1600 + this.text.length * 40) / 1000;
    this.t = 0;
    this.x = x ?? stage.w / 2;
    this.y = y ?? stage.h - 110;
    this.color = color || '#fff';
  }
  update(dt) {
    this.t += dt;
    if (this.t >= this.life) this.dead = true;
  }
  draw(ctx) {
    const k = this.t / this.life;
    const a = Math.min(1, this.t / 0.15) * (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1);
    const yy = this.y - this.t * 22;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = font(16, 700);
    const w = ctx.measureText(this.text).width + 26;
    const x = clamp(this.x - w / 2, 6, stage.w - w - 6);
    const y = clamp(yy - 15, 6, stage.h - 36);
    panel(ctx, x, y, w, 30, 15, 'rgba(18,18,26,0.88)', this.color);
    ctx.fillStyle = this.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.text, x + w / 2, y + 15.5);
  }
}

export function toast(text, { ms, x, y, color } = {}) {
  const t = new Toast(text, { ms, x, y, color });
  stage.add(t, Z.HUD);
  return t;
}

class ComicText {
  constructor(text, x, y, { color = '#ffd23f', size = 54 }) {
    this.text = String(text);
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = size;
    this.t = 0;
    this.life = 0.6;
    this.rot = rand(-0.25, 0.25);
    this.seed = Math.random() * 10;
  }
  update(dt) {
    this.t += dt;
    if (this.t >= this.life) this.dead = true;
  }
  draw(ctx) {
    const t = this.t;
    const s = t < 0.12 ? ease.back(t / 0.12) * 1.15 : 1.15 - Math.min(0.15, (t - 0.12) * 0.6);
    const a = t > 0.42 ? 1 - (t - 0.42) / 0.18 : 1;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.font = font(this.size, 900);
    const tw = ctx.measureText(this.text).width;
    const R = Math.max(tw * 0.62, this.size * 0.9);
    const x = clamp(this.x, R, stage.w - R);
    const y = clamp(this.y, R * 0.8, stage.h - R * 0.8);
    ctx.translate(x, y);
    ctx.rotate(this.rot + Math.sin(t * 40) * 0.06 * (1 - t / this.life));
    ctx.scale(s, s);
    // starburst
    const n = 14;
    ctx.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const ang = (i / (n * 2)) * Math.PI * 2;
      const rr = i % 2 ? R * 0.7 : R * (1 + 0.12 * Math.sin(i * 7.3 + this.seed));
      ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.72);
    }
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#111';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#111';
    ctx.fillText(this.text, 3, 5);
    strokeText(ctx, this.text, 0, 0, { fill: this.color, stroke: '#111', lw: 6 });
  }
}

export function comicText(text, x, y, { color, size } = {}) {
  const c = new ComicText(text, x, y, { color, size });
  stage.add(c, Z.HUD);
  return c;
}

let liveHud = null; // the FightHud on screen, so the scoreboard can dodge it

export class FightHud {
  constructor({ rogueName = 'ROGUE', goodName = 'GOOD' } = {}) {
    this.names = { rogue: String(rogueName).toUpperCase(), good: String(goodName).toUpperCase() };
    this.bars = {
      rogue: { hp: 100, shown: 100, chunk: 100, hold: 0, shake: 0 },
      good: { hp: 100, shown: 100, chunk: 100, hold: 0, shake: 0 },
    };
    this.slide = 0; // 0 hidden .. 1 shown
    this.banner = null; // { text, color, size, scale, alpha, rot }
    this.t = 0;
    stage.add(this, Z.HUD);
  }

  set(side, hp) {
    const b = this.bars[side];
    if (!b) return;
    hp = clamp(Number(hp) || 0, 0, 100);
    if (hp < b.hp) {
      b.shake = 0.35;
      b.hold = 0.55;
      b.chunk = Math.max(b.chunk, b.shown);
    }
    b.hp = hp;
  }

  async show() {
    this.dead = false;
    liveHud = this;
    stage.add(this, Z.HUD);
    sfx.play('whoosh');
    await stage.tween(this, { slide: 1 }, 0.45, ease.back);
  }

  async hide() {
    await stage.tween(this, { slide: 0 }, 0.35, ease.in);
  }

  destroy() {
    this.dead = true;
  }

  // Centre-screen slam banner. Resolves after `hold` seconds.
  async _banner(text, color, size, hold, { slam = false } = {}) {
    const b = { text, color, size, scale: slam ? 3.2 : 0.2, alpha: 0, rot: rand(-0.06, 0.06) };
    this.banner = b;
    try {
      await stage.tween(b, { scale: 1, alpha: 1 }, slam ? 0.22 : 0.3, slam ? ease.in : ease.back);
      await stage.wait(hold);
      await stage.tween(b, { alpha: 0, scale: 1.25 }, 0.2, ease.in);
    } finally {
      if (this.banner === b) this.banner = null;
    }
  }

  async round(text = 'ROUND 1') {
    sfx.play('ding');
    await this._banner(text, '#fff', 64, 0.7);
    sfx.play('zap');
    stage.shake(4, 0.2);
    await this._banner('FIGHT!', '#ffd23f', 92, 0.55, { slam: true });
  }

  async ko(winner) {
    const name = this.names[winner] || String(winner || '').toUpperCase();
    const color = winner === 'good' ? BLUE : RED;
    const loser = winner === 'good' ? 'rogue' : 'good';
    if (this.bars[loser]) this.set(loser, 0);
    const cx = stage.w / 2;
    const cy = stage.h * 0.38;
    const slam = this._banner('K.O.', '#ffd23f', 150, 0.75, { slam: true });
    await stage.wait(0.22);
    sfx.play('ko');
    stage.shake(16, 0.5);
    stage.burst(cx, cy, { count: 40, color: ['#ffd23f', '#fff', color], speed: 700, size: 6, shape: 'spark', life: 0.9, gravity: 300 });
    stage.burst(cx, cy, { count: 24, color: ['#ffd23f', color], speed: 500, size: 5, shape: 'rect', life: 1.1 });
    await slam;
    sfx.play('cheer');
    await this._banner(`${name} WINS`, color, 72, 1.6);
  }

  update(dt) {
    this.t += dt;
    for (const b of Object.values(this.bars)) {
      b.shown = lerp(b.shown, b.hp, 1 - Math.exp(-dt * 18));
      b.shake = Math.max(0, b.shake - dt);
      if (b.hold > 0) b.hold -= dt;
      else b.chunk = Math.max(b.shown, b.chunk - dt * 60);
    }
  }

  draw(ctx) {
    if (this.slide > 0.001) this._drawBars(ctx);
    if (this.banner) this._drawBanner(ctx);
  }

  _drawBars(ctx) {
    const gap = 70;
    const bw = Math.min(380, (stage.w - gap - 40) / 2);
    const bh = 22;
    const top = lerp(-90, 22, this.slide);
    const cx = stage.w / 2;
    ctx.globalAlpha = clamp(this.slide * 1.5, 0, 1);
    // backing plate
    panel(ctx, cx - gap / 2 - bw - 10, top - 8, bw * 2 + gap + 20, bh + 40, 12);
    for (const side of ['rogue', 'good']) {
      const b = this.bars[side];
      const left = side === 'rogue';
      const color = left ? RED : BLUE;
      const sx = b.shake > 0 ? (Math.random() - 0.5) * 10 * (b.shake / 0.35) : 0;
      const sy = b.shake > 0 ? (Math.random() - 0.5) * 6 * (b.shake / 0.35) : 0;
      const x0 = (left ? cx - gap / 2 - bw : cx + gap / 2) + sx;
      const y0 = top + sy;
      ctx.save();
      roundRect(ctx, x0, y0, bw, bh, 5);
      ctx.fillStyle = '#2a0e12';
      if (!left) ctx.fillStyle = '#0d1a2e';
      ctx.fill();
      ctx.clip();
      // bars are anchored at the VS badge and drain toward the outside edge
      const fillW = (v) => (bw * v) / 100;
      const at = (w) => (left ? x0 + bw - w : x0);
      const cw = fillW(b.chunk);
      ctx.fillStyle = '#fff';
      ctx.fillRect(at(cw), y0, cw, bh);
      const hw = fillW(b.shown);
      const low = b.shown < 25 && Math.sin(this.t * 14) > 0;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
      g.addColorStop(0, low ? '#ffd23f' : lighten(color));
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.fillRect(at(hw), y0, hw, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x0, y0 + 2, bw, 4);
      ctx.restore();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fff';
      roundRect(ctx, x0, y0, bw, bh, 5);
      ctx.stroke();
      // name under the bar
      ctx.font = font(15, 900);
      ctx.textBaseline = 'top';
      ctx.textAlign = left ? 'left' : 'right';
      strokeText(ctx, this.names[side], left ? x0 + 2 : x0 + bw - 2, y0 + bh + 5, { fill: color, lw: 4 });
      ctx.font = font(12, 700);
      ctx.textAlign = left ? 'right' : 'left';
      strokeText(ctx, `${Math.round(b.hp)}`, left ? x0 + bw - 2 : x0 + 2, y0 + bh + 6, { fill: '#fff', lw: 3 });
    }
    // VS badge
    const pulse = 1 + Math.sin(this.t * 4) * 0.05;
    ctx.save();
    ctx.translate(cx, top + bh / 2 + 4);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111';
    ctx.stroke();
    ctx.font = font(22, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    strokeText(ctx, 'VS', 0, 1, { fill: '#fff', stroke: '#111', lw: 4 });
    ctx.restore();
  }

  _drawBanner(ctx) {
    const b = this.banner;
    ctx.globalAlpha = clamp(b.alpha, 0, 1);
    ctx.translate(stage.w / 2, stage.h * 0.38);
    ctx.rotate(b.rot + Math.sin(this.t * 6) * 0.015);
    let size = b.size;
    ctx.font = font(size, 900);
    const maxW = stage.w * 0.9;
    const w = ctx.measureText(b.text).width;
    if (w > maxW) size *= maxW / w;
    ctx.scale(b.scale, b.scale);
    ctx.font = font(size, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(b.text, size * 0.05, size * 0.08);
    strokeText(ctx, b.text, 0, 0, { fill: b.color, stroke: '#111', lw: Math.max(6, size * 0.12) });
  }
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const m = (c) => Math.min(255, Math.round(c + (255 - c) * 0.45));
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
}

export class BetPrompt {
  constructor({ seconds = 6 } = {}) {
    this.seconds = seconds;
    this.left = seconds;
    this.appear = 0;
    this.choice = null;
    this.pop = { rogue: 0, good: 0 };
    this.t = 0;
    this.w = 300;
    this.h = 124;
  }

  _rect() {
    const x = stage.w / 2 - this.w / 2;
    const y = 96 + (1 - this.appear) * -30;
    return { x, y, w: this.w, h: this.h };
  }

  _btn(side) {
    const r = this._rect();
    const bw = 116;
    const bh = 50;
    const x = side === 'rogue' ? r.x + 18 : r.x + r.w - 18 - bw;
    return { x, y: r.y + 58, w: bw, h: bh };
  }

  async ask() {
    this.left = this.seconds;
    this.choice = null;
    this.done = false;
    stage.add(this, Z.HUD);
    sfx.play('pop');
    const removers = ['rogue', 'good'].map((side) =>
      stage.addHit({
        bbox: () => (this.done || this.appear < 0.5 ? null : this._btn(side)),
        onClick: () => {
          if (this.done) return;
          this.done = true;
          this.choice = side;
          this.pop[side] = 1;
          sfx.play('pop');
          sfx.play('coin');
          const b = this._btn(side);
          stage.burst(b.x + b.w / 2, b.y + b.h / 2, { count: 16, color: [side === 'rogue' ? RED : BLUE, '#ffd23f', '#fff'], speed: 320, size: 4 });
        },
      }),
    );
    try {
      await stage.tween(this, { appear: 1 }, 0.3, ease.back);
      // Count down in small steps so a click ends it promptly.
      while (!this.done && this.left > 0) await stage.wait(0.05);
      this.done = true;
      const choice = this.choice;
      if (!choice) sfx.play('boo');
      await stage.wait(choice ? 0.45 : 0.25);
      await stage.tween(this, { appear: 0 }, 0.2, ease.in);
      return choice;
    } finally {
      this.done = true;
      for (const rm of removers) rm();
      this.dead = true;
    }
  }

  update(dt) {
    this.t += dt;
    if (!this.done && this.appear > 0.5) this.left = Math.max(0, this.left - dt);
    for (const k of Object.keys(this.pop)) this.pop[k] = Math.max(0, this.pop[k] - dt * 3);
  }

  draw(ctx) {
    if (this.appear <= 0.01) return;
    const r = this._rect();
    ctx.globalAlpha = clamp(this.appear, 0, 1);
    panel(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.font = font(20, 900);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    strokeText(ctx, 'Place your bet!', r.x + 18, r.y + 28, { fill: '#ffd23f', lw: 4 });
    // countdown ring
    const cx = r.x + r.w - 30;
    const cy = r.y + 28;
    const k = this.left / this.seconds;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = k < 0.3 ? RED : '#ffd23f';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    ctx.stroke();
    ctx.font = font(13, 900);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(Math.ceil(this.left)), cx, cy + 1);
    // buttons
    for (const side of ['rogue', 'good']) {
      const b = this._btn(side);
      const color = side === 'rogue' ? RED : BLUE;
      const c = stage.cursor;
      const hover = !this.done && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h;
      const faded = this.done && this.choice && this.choice !== side;
      const s = 1 + this.pop[side] * 0.25 + (hover ? 0.05 : 0) + (!this.done ? Math.sin(this.t * 5 + (side === 'good' ? 1.5 : 0)) * 0.02 : 0);
      ctx.save();
      ctx.globalAlpha *= faded ? 0.35 : 1;
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, -b.w / 2, -b.h / 2 + 4, b.w, b.h, 12);
      ctx.fill();
      roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 12);
      ctx.fillStyle = hover ? lighten(color) : color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = this.choice === side ? '#ffd23f' : '#fff';
      ctx.stroke();
      ctx.font = font(22, 900);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      strokeText(ctx, side === 'rogue' ? 'ROGUE' : 'GOOD', 0, 1, { fill: '#fff', stroke: '#111', lw: 4 });
      ctx.restore();
    }
  }
}

export class Scoreboard {
  constructor() {
    this.s = { rogue: 0, good: 0, betsWon: 0, betsLost: 0 };
    this.appear = 0;
    this.bump = 0;
  }

  set({ rogue, good, betsWon, betsLost } = {}) {
    const n = { ...this.s };
    if (rogue !== undefined) n.rogue = rogue;
    if (good !== undefined) n.good = good;
    if (betsWon !== undefined) n.betsWon = betsWon;
    if (betsLost !== undefined) n.betsLost = betsLost;
    if (JSON.stringify(n) !== JSON.stringify(this.s)) this.bump = 1;
    this.s = n;
  }

  async show() {
    this.dead = false;
    stage.add(this, Z.HUD);
    await stage.tween(this, { appear: 1 }, 0.35, ease.back);
  }

  async hide() {
    await stage.tween(this, { appear: 0 }, 0.25, ease.in);
    this.dead = true;
  }

  update(dt) {
    this.bump = Math.max(0, this.bump - dt * 2.5);
  }

  draw(ctx) {
    if (this.appear <= 0.01) return;
    const s = this.s;
    const parts = [
      { t: 'ROGUE ', c: RED },
      { t: `${s.rogue} : ${s.good}`, c: '#fff' },
      { t: ' GOOD', c: BLUE },
      { t: `  ·  bets ${s.betsWon}W ${s.betsLost}L`, c: '#ffd23f' },
    ];
    ctx.font = font(14, 800);
    const widths = parts.map((p) => ctx.measureText(p.t).width);
    const tw = widths.reduce((a, b) => a + b, 0);
    const w = tw + 28;
    const h = 30;
    const x = stage.w - w - 14 + (1 - this.appear) * (w + 30);
    // Drop below the fight bars if they would overlap on a narrow screen.
    const barsRight = stage.w / 2 + 35 + Math.min(380, (stage.w - 110) / 2) + 14;
    const barsUp = liveHud && !liveHud.dead ? liveHud.slide : 0;
    const y = x < barsRight ? lerp(14, 84, clamp(barsUp, 0, 1)) : 14;
    ctx.globalAlpha = clamp(this.appear, 0, 1);
    const sc = 1 + this.bump * 0.12;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);
    panel(ctx, 0, 0, w, h, 15);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let px = 14;
    parts.forEach((p, i) => {
      ctx.fillStyle = p.c;
      ctx.fillText(p.t, px, h / 2 + 1);
      px += widths[i];
    });
  }
}
