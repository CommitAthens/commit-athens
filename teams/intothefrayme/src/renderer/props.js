// Props: ghost files, the stash, destroyers, tombstones and held items.
// Everything is drawn with canvas paths. Nothing here touches real files:
// a GhostFile is only a picture of a file name.
import { stage, ease, Z, rand, pick, clamp, lerp } from './stage.js';

const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const HAND = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", ' + FONT;
const OUTLINE = 'rgba(15,17,24,0.85)';

// ---- helpers ---------------------------------------------------------------
const EXT_COLORS = [
  [['pdf'], '#e5484d'],
  [['doc', 'docx', 'pages', 'rtf'], '#2f7cf6'],
  [['xls', 'xlsx', 'csv', 'numbers', 'tsv'], '#2fa84f'],
  [['png', 'jpg', 'jpeg', 'gif', 'heic', 'webp', 'svg', 'bmp', 'tiff'], '#8e4ee6'],
  [['zip', 'rar', '7z', 'tar', 'gz', 'dmg'], '#f2b705'],
  [['txt', 'md', 'log', 'rtfd'], '#8a929c'],
  [['js', 'ts', 'py', 'rb', 'go', 'rs', 'java', 'c', 'cpp', 'h', 'swift', 'sh', 'json', 'html', 'css', 'jsx', 'tsx', 'kt', 'php'], '#14a3a3'],
];

export function extOf(name) {
  const m = /\.([a-z0-9]{1,6})$/i.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
}

export function fileColor(name) {
  const e = extOf(name);
  for (const [list, c] of EXT_COLORS) if (list.includes(e)) return c;
  return '#5b6b82';
}

function fileKind(name) {
  const c = fileColor(name);
  if (c === '#8e4ee6') return 'image';
  if (c === '#f2b705') return 'zip';
  if (c === '#14a3a3') return 'code';
  if (c === '#2fa84f') return 'sheet';
  return 'text';
}

// Middle ellipsis: "a_very_long_file_name.pdf" -> "a_very_lo…name.pdf"
export function shortName(name, max = 18) {
  name = String(name || '');
  if (name.length <= max) return name;
  const keep = max - 1;
  const tail = Math.ceil(keep * 0.45);
  return name.slice(0, keep - tail) + '…' + name.slice(name.length - tail);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Arc an object's x/y to a target along a parabola.
function arcTo(obj, tx, ty, height, dur, fn = ease.inOut) {
  const sx = obj.x;
  const sy = obj.y;
  const p = {
    _t: 0,
    get t() {
      return this._t;
    },
    set t(v) {
      this._t = v;
      obj.x = lerp(sx, tx, v);
      obj.y = lerp(sy, ty, v) - height * 4 * v * (1 - v);
    },
  };
  return stage.tween(p, { t: 1 }, dur, fn);
}

// fire-and-forget animation: swallow Aborted so it is never unhandled
const bg = (p) => p.catch(() => {});

// deterministic pseudo random for stable layouts
const hash = (i, s = 1) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const DW = 46;
const DH = 58;
const FOLD = 14;

function docPath(ctx) {
  const l = -DW / 2, t = -DH / 2, r = DW / 2, b = DH / 2;
  ctx.beginPath();
  ctx.moveTo(l + 4, t);
  ctx.lineTo(r - FOLD, t);
  ctx.lineTo(r, t + FOLD);
  ctx.lineTo(r, b - 4);
  ctx.quadraticCurveTo(r, b, r - 4, b);
  ctx.lineTo(l + 4, b);
  ctx.quadraticCurveTo(l, b, l, b - 4);
  ctx.lineTo(l, t + 4);
  ctx.quadraticCurveTo(l, t, l + 4, t);
  ctx.closePath();
}

// Draw a document icon centred at 0,0 (46 x 58).
function drawDoc(ctx, name, { face = null, shadow = true } = {}) {
  const col = fileColor(name);
  const ext = extOf(name).toUpperCase().slice(0, 4) || '???';
  const kind = fileKind(name);
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
  }
  docPath(ctx);
  const g = ctx.createLinearGradient(0, -DH / 2, 0, DH / 2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#e9edf3');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  docPath(ctx);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // folded corner
  ctx.beginPath();
  ctx.moveTo(DW / 2 - FOLD, -DH / 2);
  ctx.lineTo(DW / 2 - FOLD, -DH / 2 + FOLD - 3);
  ctx.quadraticCurveTo(DW / 2 - FOLD, -DH / 2 + FOLD, DW / 2 - FOLD + 3, -DH / 2 + FOLD);
  ctx.lineTo(DW / 2, -DH / 2 + FOLD);
  ctx.closePath();
  ctx.fillStyle = '#cfd6e0';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // content glyph
  ctx.save();
  if (!face) {
    if (kind === 'image') {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.arc(-9, -13, 4, 0, 7);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(-7, -11);
      ctx.lineTo(0, -4);
      ctx.lineTo(6, -9);
      ctx.lineTo(17, 0);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'zip') {
      ctx.strokeStyle = '#6b5a1a';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(-3 + (i % 2) * 3, -24 + i * 4);
        ctx.lineTo(1 + (i % 2) * 3, -24 + i * 4);
        ctx.stroke();
      }
      rr(ctx, -4, 0, 8, 6, 1.5);
      ctx.stroke();
    } else if (kind === 'code') {
      ctx.fillStyle = col;
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('</>', -2, -9);
    } else if (kind === 'sheet') {
      ctx.strokeStyle = '#9bb3a2';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-15, -20 + i * 6);
        ctx.lineTo(13, -20 + i * 6);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-15 + i * 10, -20);
        ctx.lineTo(-15 + i * 10, -2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#b6bfcb';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      const lens = [22, 28, 18, 26, 14];
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-15, -19 + i * 5);
        ctx.lineTo(-15 + (i === 0 ? 16 : lens[i]), -19 + i * 5);
        ctx.stroke();
      }
    }
  } else {
    // panicking face
    ctx.fillStyle = '#1b1d24';
    for (const ex of [-8, 6]) {
      ctx.beginPath();
      ctx.arc(ex, -12, 4.2, 0, 7);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = '#1b1d24';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex + face.look, -12 + face.look * 0.2, 1.7, 0, 7);
      ctx.fillStyle = '#1b1d24';
      ctx.fill();
    }
    // wobbly mouth
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = -8 + i * 2;
      const py = -1 + Math.sin(i * 1.6 + face.t * 20) * 1.6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#1b1d24';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // extension badge
  ctx.save();
  ctx.font = `800 10px ${FONT}`;
  const bw = Math.max(26, ctx.measureText(ext).width + 10);
  rr(ctx, -DW / 2 - 4, 8, bw, 15, 4);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ext, -DW / 2 - 4 + bw / 2, 16);
  ctx.restore();
}

function drawPill(ctx, text, y, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `600 11px ${FONT}`;
  const w = ctx.measureText(text).width + 12;
  rr(ctx, -w / 2, y, w, 17, 8.5);
  ctx.fillStyle = 'rgba(18,20,28,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, y + 9);
  ctx.restore();
}

function flame(ctx, x, y, w, h, t) {
  const sway = Math.sin(t) * w * 0.35;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2, y - h * 0.5, x + sway, y - h);
  ctx.quadraticCurveTo(x + w / 2, y - h * 0.5, x + w / 2, y);
  ctx.closePath();
}

function drawFlames(ctx, cx, baseY, width, height, t, n = 5) {
  const layers = [
    ['#ff5a1f', 1],
    ['#ffa21f', 0.72],
    ['#ffe45c', 0.42],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  for (const [c, k] of layers) {
    ctx.fillStyle = c;
    for (let i = 0; i < n; i++) {
      const fx = cx - width / 2 + (width / (n - 1 || 1)) * i;
      const edge = 1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2 + 0.5);
      const h = height * k * (0.55 + 0.45 * edge) * (0.8 + 0.25 * Math.sin(t * 11 + i * 2.3));
      flame(ctx, fx, baseY, (width / n) * 1.6 * k + 4, h, t * 7 + i);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- GhostFile -------------------------------------------------------------
export class GhostFile {
  constructor({ name, x = 0, y = 0 }) {
    this.name = String(name || 'mystery.file');
    this.x = x;
    this.y = y;
    this.rotation = 0;
    this.scale = 1;
    this.alpha = 0.95;
    this.z = Z.PROP;
    this.visible = true;
    this.state = 'ok'; // 'ok' | 'burning' | 'shredded' | 'crumpled' | 'gone'
    this.panic = false;
    this.holder = null;
    this._fx = null; // 'burn' | 'shred' | 'crumple'
    this._p = 0;
    this._drop = 70;
    this._t = Math.random() * 10;
  }

  attachTo(stick) {
    this.holder = stick;
    this.z = Z.CARRIED;
  }

  detach() {
    if (this.holder) this.z = Z.PROP;
    this.holder = null;
    this.rotation = 0;
  }

  bbox() {
    const s = this.scale;
    return { x: this.x - (DW / 2 + 4) * s, y: this.y - (DH / 2) * s, w: (DW + 8) * s, h: (DH + 24) * s };
  }

  update(dt) {
    this._t += dt;
    if (this.holder && this.holder.handPos) {
      const hp = this.holder.handPos();
      this.x = hp.x;
      this.y = hp.y - 34 + Math.sin(this._t * 9) * 2;
      this.rotation = Math.sin(this._t * 6) * 0.08;
    }
    if (this._fx === 'burn' && this.visible) {
      const ly = this.y + (DH / 2 - this._p * (DH + 8)) * this.scale;
      if (Math.random() < 0.6) {
        stage.burst(this.x + rand(-20, 20), ly, {
          count: 1, color: ['#3a3a3a', '#666', '#222', '#8a8178'], gravity: -60, speed: 50,
          life: 1.3, size: 2.5, shape: 'rect', spread: 1.5,
        });
      }
      if (Math.random() < 0.4) {
        stage.burst(this.x + rand(-18, 18), ly - 6, {
          count: 1, color: ['#ffb02e', '#ffe45c'], gravity: -200, speed: 90, life: 0.5, size: 2, shape: 'spark', spread: 1,
        });
      }
    }
  }

  draw(ctx) {
    if (this.state === 'gone' && !this._fx) return;
    ctx.globalAlpha = clamp(this.alpha, 0, 1);
    let jx = 0, jy = 0;
    if (this.panic && !this._fx) {
      jx = (Math.random() - 0.5) * 3;
      jy = (Math.random() - 0.5) * 2;
    }
    ctx.translate(this.x + jx, this.y + jy);
    ctx.rotate(this.rotation);
    ctx.scale(this.scale, this.scale);
    // faint ghostly halo
    ctx.save();
    ctx.shadowColor = 'rgba(170,215,255,0.55)';
    ctx.shadowBlur = 14;
    if (!this._fx) {
      docPath(ctx);
      ctx.fillStyle = 'rgba(255,255,255,0.01)';
      ctx.fill();
    }
    ctx.restore();

    if (this._fx === 'burn') return this._drawBurn(ctx);
    if (this._fx === 'shred') return this._drawShred(ctx);
    if (this._fx === 'crumple') return this._drawCrumple(ctx);

    const face = this.panic ? { t: this._t, look: Math.sin(this._t * 13) * 1.6 } : null;
    drawDoc(ctx, this.name, { face });
    if (this.panic) this._drawSweat(ctx);
    drawPill(ctx, shortName(this.name, 18), DH / 2 + 5);
  }

  _drawSweat(ctx) {
    for (let i = 0; i < 2; i++) {
      const k = (this._t * 1.6 + i * 0.5) % 1;
      const sx = i ? DW / 2 + 6 : -DW / 2 - 5;
      const sy = -DH / 2 + 4 + k * 22;
      ctx.save();
      ctx.globalAlpha *= 1 - k;
      ctx.fillStyle = '#7fd0ff';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.quadraticCurveTo(sx + 4, sy, sx, sy + 3);
      ctx.quadraticCurveTo(sx - 4, sy, sx, sy - 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawBurn(ctx) {
    const p = this._p;
    const ly = DH / 2 - p * (DH + 8);
    ctx.save();
    // curl: narrow and lean as it burns
    ctx.transform(1 - 0.25 * p, 0, Math.sin(this._t * 3) * 0.08 * p, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(-DW, -DH, DW * 2, ly + DH + 1);
    ctx.clip();
    drawDoc(ctx, this.name, { face: { t: this._t * 2, look: 1.5 } });
    // char band
    ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(0, ly - 22, 0, ly);
    g.addColorStop(0, 'rgba(60,30,10,0)');
    g.addColorStop(0.6, 'rgba(60,30,10,0.75)');
    g.addColorStop(1, 'rgba(10,6,4,1)');
    ctx.fillStyle = g;
    ctx.fillRect(-DW, ly - 22, DW * 2, 23);
    ctx.restore();
    if (p < 0.98) drawFlames(ctx, 0, ly + 2, DW * (1 - 0.2 * p), 30 * (1 - p * 0.4), this._t, 5);
    drawPill(ctx, shortName(this.name, 18), DH / 2 + 5, clamp(1 - p * 3, 0, 1));
  }

  _drawShred(ctx) {
    const q = this._p;
    const N = 7;
    const sw = (DW + 8) / N;
    const slide = clamp(q / 0.3, 0, 1) * 18;
    for (let i = 0; i < N; i++) {
      const t = Math.max(0, q - 0.28 - hash(i) * 0.12);
      const dy = slide + 520 * t * t;
      const dx = (i - N / 2) * 22 * t;
      const rot = (hash(i, 2) - 0.5) * 3 * t;
      ctx.save();
      ctx.globalAlpha *= clamp(1.4 - q * 1.4, 0, 1);
      ctx.translate(dx + (q < 0.28 ? (Math.random() - 0.5) * 2 : 0), dy);
      ctx.rotate(rot);
      ctx.beginPath();
      const gap = q > 0.15 ? 1.2 : 0;
      ctx.rect(-DW / 2 - 4 + i * sw + gap, -DH, sw - gap * 2, DH * 2);
      ctx.clip();
      drawDoc(ctx, this.name, { shadow: false });
      ctx.restore();
    }
    drawPill(ctx, shortName(this.name, 18), DH / 2 + 5, clamp(1 - q * 4, 0, 1));
  }

  _drawCrumple(ctx) {
    const c = this._p;
    if (c < 0.5) {
      const k = c / 0.5;
      ctx.save();
      ctx.rotate(Math.sin(c * 40) * 0.15 * k);
      ctx.scale(1 - 0.55 * k, 1 - 0.6 * k + Math.sin(c * 50) * 0.05);
      drawDoc(ctx, this.name);
      // creases
      ctx.strokeStyle = `rgba(80,90,110,${0.8 * k})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-20, -20); ctx.lineTo(4, 2); ctx.lineTo(-10, 24);
      ctx.moveTo(18, -18); ctx.lineTo(0, 6); ctx.lineTo(20, 22);
      ctx.stroke();
      ctx.restore();
      drawPill(ctx, shortName(this.name, 18), DH / 2 + 5, 1 - k);
      return;
    }
    const k = clamp((c - 0.5) / 0.5, 0, 1);
    const fall = k < 0.75 ? this._drop * Math.pow(k / 0.75, 2) : this._drop - Math.sin(((k - 0.75) / 0.25) * Math.PI) * 14;
    ctx.translate(0, fall);
    ctx.rotate(k * 6);
    const R = 15;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = R * (0.8 + hash(i, 5) * 0.35);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#f4f6f9';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 5;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#9aa4b4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9, -6); ctx.lineTo(0, 1); ctx.lineTo(-4, 10);
    ctx.moveTo(8, -10); ctx.lineTo(2, -1); ctx.lineTo(10, 6);
    ctx.stroke();
    ctx.fillStyle = fileColor(this.name);
    ctx.fillRect(-6, 4, 7, 4);
  }

  async _run(fx, state, dur, fn = ease.linear) {
    this.detach();
    this.panic = false;
    this.visible = true;
    this.state = state;
    this._fx = fx;
    this._p = 0;
    await stage.tween(this, { _p: 1 }, dur, fn);
    this._fx = null;
    this.state = 'gone';
    this.visible = false;
  }

  async burn() {
    await this._run('burn', 'burning', 1.6);
    stage.burst(this.x, this.y + DH / 2 - 8, { count: 10, color: ['#555', '#888', '#bbb'], gravity: -40, speed: 60, life: 1, size: 5 });
  }

  async shred() {
    await this._run('shred', 'shredded', 1.3);
  }

  async crumple({ drop = 70 } = {}) {
    this._drop = drop;
    await this._run('crumple', 'crumpled', 1.1);
    stage.burst(this.x, this.y + drop, { count: 8, color: ['#ddd', '#fff', '#aaa'], speed: 140, life: 0.4, size: 3 });
  }

  async restore() {
    this._fx = null;
    this.state = 'restoring';
    this.panic = false;
    stage.burst(this.x, this.y, { count: 22, color: ['#fff6b0', '#ffd23f', '#ffffff', '#9fe0ff'], shape: 'spark', speed: 260, gravity: 0, life: 0.6, size: 3 });
    stage.burst(this.x, this.y - 30, { count: 3, shape: 'text', text: '✨', color: '#ffd23f', speed: 120, gravity: -50, life: 0.9, size: 5 });
    this.visible = true;
    this.alpha = 0.95;
    this.rotation = 0;
    this.scale = 0.05;
    await stage.tween(this, { scale: 1 }, 0.5, ease.back);
    this.state = 'ok';
  }
}

// ---- Stash -----------------------------------------------------------------
export class Stash {
  constructor({ x = 200, y = 700, label = 'SANDBOX', files = [] }) {
    this.x = x;
    this.y = y;
    this.label = String(label || 'SANDBOX');
    this.files = files.map((f) => (typeof f === 'string' ? f : f && f.name)).filter(Boolean);
    this.rotation = 0;
    this.scale = 1;
    this.alpha = 1;
    this.z = Z.PROP;
    this.visible = true;
    this.fortified = false;
    this._fort = 0;
    this._bounce = 0;
    this._t = 0;
  }

  get count() {
    return this.files.length;
  }

  names() {
    return [...this.files];
  }

  bbox() {
    return { x: this.x - 80 * this.scale, y: this.y - 120 * this.scale, w: 160 * this.scale, h: 120 * this.scale };
  }

  update(dt) {
    this._t += dt;
    this._bounce = Math.max(0, this._bounce - dt * 3);
  }

  take(name) {
    if (!this.files.length) return null;
    let i = name ? this.files.indexOf(name) : Math.floor(Math.random() * this.files.length);
    if (i < 0) return null;
    const [n] = this.files.splice(i, 1);
    const g = new GhostFile({ name: n, x: this.x + rand(-30, 30), y: this.y - 85 });
    g.scale = 0.6;
    stage.add(g, Z.PROP);
    this._bounce = 1;
    bg(arcTo(g, this.x + rand(-25, 25), this.y - 140, 60, 0.45, ease.out));
    bg(stage.tween(g, { scale: 1 }, 0.35, ease.back));
    return g;
  }

  async put(ghost) {
    if (!ghost) return;
    ghost.detach();
    ghost.panic = false;
    await Promise.all([arcTo(ghost, this.x, this.y - 80, 90, 0.55), stage.tween(ghost, { scale: 0.5 }, 0.55)]);
    stage.remove(ghost);
    if (!this.files.includes(ghost.name)) this.files.push(ghost.name);
    this._bounce = 1;
    stage.burst(this.x, this.y - 80, { count: 8, color: ['#fff', '#ffd23f'], shape: 'spark', speed: 160, gravity: 200, life: 0.4 });
  }

  fortify(on = true) {
    this.fortified = !!on;
    stage.burst(this.x, this.y - 40, { count: 14, color: ['#c9b38a', '#fff', '#3b9dff'], speed: 220, life: 0.5, size: 3 });
    return stage.tween(this, { _fort: on ? 1 : 0 }, on ? 0.55 : 0.3, on ? ease.back : ease.in);
  }

  draw(ctx) {
    ctx.globalAlpha = this.alpha;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    const b = Math.sin(this._bounce * Math.PI * 3) * this._bounce;
    ctx.scale(this.scale * (1 + b * 0.05), this.scale * (1 - b * 0.06));
    // floor shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 86, 9, 0, 0, 7);
    ctx.fill();

    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#4a3410';
    ctx.lineWidth = 2.5;
    // back panel with tab
    ctx.beginPath();
    ctx.moveTo(-72, 0);
    ctx.lineTo(-72, -100);
    ctx.lineTo(-62, -110);
    ctx.lineTo(-22, -110);
    ctx.lineTo(-14, -100);
    ctx.lineTo(70, -100);
    ctx.lineTo(70, 0);
    ctx.closePath();
    ctx.fillStyle = '#d9a94e';
    ctx.fill();
    ctx.stroke();

    // pile of files
    const show = this.files.slice(0, 6);
    show.forEach((n, i) => {
      const k = show.length === 1 ? 0.5 : i / (show.length - 1);
      ctx.save();
      ctx.translate(-48 + k * 96, -88 - (i % 2) * 10 - Math.sin(k * Math.PI) * 10);
      ctx.rotate((hash(i, 3) - 0.5) * 0.6);
      ctx.scale(0.62, 0.62);
      drawDoc(ctx, n);
      ctx.restore();
    });

    // front panel
    ctx.beginPath();
    ctx.moveTo(-78, 0);
    ctx.lineTo(-74, -70);
    ctx.lineTo(74, -74);
    ctx.lineTo(78, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -74, 0, 0);
    g.addColorStop(0, '#f6d27f');
    g.addColorStop(1, '#e8b85c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
    // label
    ctx.save();
    ctx.rotate(-0.03);
    ctx.font = `700 ${this.label.length > 12 ? 13 : 17}px ${HAND}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3a2408';
    ctx.fillText(shortName(this.label, 16), 0, -50);
    ctx.font = `600 10px ${HAND}`;
    ctx.fillStyle = 'rgba(58,36,8,0.7)';
    ctx.fillText('(do not steal)', 0, -34);
    ctx.restore();

    if (this.files.length > 6) {
      ctx.save();
      ctx.translate(64, -104);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, 7);
      ctx.fillStyle = '#ff3b3b';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+' + (this.files.length - 6), 0, 0.5);
      ctx.restore();
    }
    if (!this.files.length) {
      ctx.font = `700 12px ${HAND}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#3a2408';
      ctx.fillText('empty :(', 0, -82);
    }

    if (this._fort > 0.01) this._drawFort(ctx);
  }

  _drawFort(ctx) {
    const f = this._fort;
    const N = 11;
    // rails
    ctx.save();
    ctx.globalAlpha *= clamp(f, 0, 1);
    ctx.fillStyle = '#f4efe4';
    ctx.strokeStyle = '#3d3326';
    ctx.lineWidth = 2;
    rr(ctx, -98, -20 * f, 196, 5, 2);
    ctx.fill();
    ctx.stroke();
    rr(ctx, -98, -9 * f, 196, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    for (let i = 0; i < N; i++) {
      const k = clamp(f * 1.5 - i * 0.04, 0, 1.2);
      const px = -94 + i * (188 / (N - 1));
      const h = 30 * k;
      ctx.beginPath();
      ctx.moveTo(px - 6, 0);
      ctx.lineTo(px - 6, -h + 6);
      ctx.lineTo(px, -h);
      ctx.lineTo(px + 6, -h + 6);
      ctx.lineTo(px + 6, 0);
      ctx.closePath();
      ctx.fillStyle = '#fbf8f1';
      ctx.fill();
      ctx.strokeStyle = '#3d3326';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // shield emblem above
    ctx.save();
    ctx.translate(0, -150);
    ctx.scale(f, f);
    ctx.rotate(Math.sin(this._t * 2) * 0.06);
    drawShieldShape(ctx, 24);
    ctx.restore();
  }
}

function drawShieldShape(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.quadraticCurveTo(s * 0.6, -s * 0.75, s * 0.95, -s * 0.8);
  ctx.quadraticCurveTo(s, s * 0.3, 0, s * 1.05);
  ctx.quadraticCurveTo(-s, s * 0.3, -s * 0.95, -s * 0.8);
  ctx.quadraticCurveTo(-s * 0.6, -s * 0.75, 0, -s);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -s, 0, s);
  g.addColorStop(0, '#6cb8ff');
  g.addColorStop(1, '#1f6fd1');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = s * 0.12;
  ctx.strokeStyle = '#f4f8ff';
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // check mark
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, 0);
  ctx.lineTo(-s * 0.08, s * 0.35);
  ctx.lineTo(s * 0.45, -s * 0.35);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = s * 0.2;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
}

// ---- Destroyer -------------------------------------------------------------
export class Destroyer {
  constructor({ kind = 'trash', x = 600, y = 700 }) {
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.rotation = 0;
    this.scale = 1;
    this.alpha = 1;
    this.z = Z.PROP;
    this.visible = true;
    this.last = null;
    this._ap = 1;
    this._lid = 0;
    this._boost = 0;
    this._busy = 0;
    this._jig = 0;
    this._strips = [];
    this._t = Math.random() * 5;
  }

  get height() {
    return this.kind === 'trash' ? 80 : this.kind === 'fire' ? 60 : 88;
  }

  bbox() {
    const w = this.kind === 'fire' ? 70 : 80;
    const h = this.height + (this.kind === 'fire' ? 50 : 10);
    return { x: this.x - (w / 2) * this.scale, y: this.y - h * this.scale, w: w * this.scale, h: h * this.scale };
  }

  update(dt) {
    this._t += dt;
    this._jig = Math.max(0, this._jig - dt * 2.5);
    if (this.kind === 'fire' && this.visible && this._ap > 0.5) {
      if (Math.random() < 0.08 + this._boost * 0.4) {
        stage.burst(this.x + rand(-14, 14), this.y - 95 - this._boost * 30, {
          count: 1, color: ['rgba(90,90,90,0.6)', 'rgba(140,140,140,0.5)'], gravity: -90, speed: 30, life: 1.4, size: 6, spread: 1,
        });
      }
      if (Math.random() < 0.15 + this._boost * 0.6) {
        stage.burst(this.x + rand(-16, 16), this.y - 70, {
          count: 1, color: ['#ffb02e', '#ffe45c', '#ff6a1f'], gravity: -150, speed: 120, life: 0.6, size: 2, shape: 'spark', spread: 0.8,
        });
      }
    }
  }

  async appear() {
    this.visible = true;
    this._ap = 0;
    stage.burst(this.x, this.y - 4, { count: 14, color: ['#c8bca8', '#e8e0d0', '#9a8f7c'], speed: 200, spread: 2.2, life: 0.5, size: 4 });
    await stage.tween(this, { _ap: 1 }, 0.5, ease.back);
  }

  async vanish() {
    stage.burst(this.x, this.y - this.height / 2, { count: 22, color: ['#ddd', '#bbb', '#fff'], speed: 220, gravity: -40, life: 0.6, size: 8 });
    stage.burst(this.x, this.y - this.height, { count: 1, shape: 'text', text: 'poof', color: '#fff', speed: 60, gravity: -60, life: 0.8, size: 5 });
    await stage.tween(this, { _ap: 0 }, 0.25, ease.in);
    this.visible = false;
  }

  async consume(ghost) {
    if (!ghost) return;
    ghost.detach();
    ghost.panic = true;
    this.last = ghost;
    const top = this.y - this.height;
    if (this.kind === 'trash') {
      ghost.z = Z.CARRIED;
      await Promise.all([arcTo(ghost, this.x, top - 60, 70, 0.55), stage.tween(this, { _lid: 1 }, 0.3, ease.back)]);
      ghost.z = this.z - 0.1;
      await ghost.crumple({ drop: 85 });
      stage.burst(this.x, top, { count: 3, shape: 'text', text: 'CHOMP', color: '#ffffff', speed: 80, gravity: -80, life: 0.8, size: 4 });
      for (let i = 0; i < 2; i++) {
        await stage.tween(this, { _lid: 0 }, 0.09, ease.in);
        this._jig = 1;
        stage.shake(3, 0.15);
        await stage.tween(this, { _lid: 0.6 }, 0.12, ease.out);
      }
      await stage.tween(this, { _lid: 0 }, 0.1, ease.in);
      stage.burst(this.x, top, { count: 10, color: ['#9aa3ad', '#ddd'], speed: 180, life: 0.4, size: 3 });
    } else if (this.kind === 'fire') {
      ghost.z = Z.CARRIED;
      await arcTo(ghost, this.x, top - 70, 80, 0.55);
      this._boost = 1;
      stage.burst(this.x, top - 40, { count: 20, color: ['#ffb02e', '#ffe45c', '#ff5a1f'], shape: 'spark', speed: 300, life: 0.5, size: 3 });
      await ghost.burn();
      bg(stage.tween(this, { _boost: 0 }, 0.8));
    } else {
      ghost.z = Z.CARRIED;
      await arcTo(ghost, this.x, top - 42, 60, 0.5);
      ghost.z = this.z - 0.1;
      this._busy = 1;
      this._jig = 1;
      await stage.tween(ghost, { y: top + 6 }, 0.35, ease.in);
      const shredding = ghost.shred();
      this._jig = 1;
      stage.shake(2, 1.2);
      this._strips.push(fileColor(ghost.name));
      if (this._strips.length > 8) this._strips.shift();
      await shredding;
      this._busy = 0;
      stage.burst(this.x, this.y - 30, { count: 12, color: ['#fff', fileColor(ghost.name)], shape: 'rect', speed: 160, life: 0.6, size: 3 });
    }
    ghost.panic = false;
  }

  cough() {
    const g = this.last;
    if (!g) return null;
    this.last = null;
    g.detach();
    g._fx = null;
    g.state = 'gone';
    g.visible = false;
    g.x = this.x;
    g.y = this.y - this.height - 55;
    g.z = Z.PROP;
    if (!stage.entities.includes(g)) stage.add(g, Z.PROP);
    this._jig = 1;
    if (this.kind === 'trash') bg(stage.tween(this, { _lid: 0.8 }, 0.12).then(() => stage.tween(this, { _lid: 0 }, 0.25, ease.bounce)));
    stage.burst(this.x, this.y - this.height - 10, { count: 14, color: ['#aaa', '#ddd', '#fff'], speed: 200, gravity: -100, life: 0.6, size: 6 });
    stage.burst(this.x, this.y - this.height - 20, { count: 1, shape: 'text', text: '*hack*', color: '#ffffff', speed: 50, gravity: -50, life: 0.9, size: 4 });
    return g;
  }

  draw(ctx) {
    if (this._ap <= 0.001) return;
    ctx.globalAlpha = this.alpha;
    const jig = this._jig > 0 ? Math.sin(this._t * 60) * this._jig * 0.06 : 0;
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation + jig);
    const s = this.scale * this._ap;
    ctx.scale(s * (1 + this._jig * 0.04), s);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 44, 7, 0, 0, 7);
    ctx.fill();
    ctx.lineJoin = 'round';
    if (this.kind === 'trash') this._drawTrash(ctx);
    else if (this.kind === 'fire') this._drawFire(ctx);
    else this._drawShredder(ctx);
  }

  _drawTrash(ctx) {
    ctx.strokeStyle = '#22262d';
    ctx.lineWidth = 2.5;
    // body
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.lineTo(-32, -74);
    ctx.lineTo(32, -74);
    ctx.lineTo(27, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-32, 0, 32, 0);
    g.addColorStop(0, '#7d8792');
    g.addColorStop(0.4, '#c3cad2');
    g.addColorStop(1, '#6f7883');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
    // ridges
    ctx.strokeStyle = 'rgba(30,34,40,0.45)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 10.5, -6);
      ctx.lineTo(i * 12, -68);
      ctx.stroke();
    }
    // dent
    ctx.fillStyle = 'rgba(40,45,55,0.35)';
    ctx.beginPath();
    ctx.ellipse(10, -30, 8, 6, 0.5, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(10, -30, 7, 3.6, 5.2);
    ctx.stroke();
    // opening (dark) + eyes when lid is open
    const lid = this._lid;
    if (lid > 0.05) {
      ctx.fillStyle = '#121418';
      ctx.beginPath();
      ctx.ellipse(0, -74, 32, 6, 0, 0, 7);
      ctx.fill();
      if (lid > 0.3) {
        ctx.fillStyle = '#ffe14d';
        for (const ex of [-8, 8]) {
          ctx.beginPath();
          ctx.ellipse(ex, -75, 3, 2.2 * lid, 0, 0, 7);
          ctx.fill();
        }
      }
    }
    // lid hinged at the right
    ctx.save();
    ctx.translate(34, -76);
    ctx.rotate(-lid * 1.9);
    ctx.fillStyle = '#9aa3ad';
    ctx.strokeStyle = '#22262d';
    ctx.lineWidth = 2.5;
    rr(ctx, -70, -6, 72, 9, 4);
    ctx.fill();
    ctx.stroke();
    rr(ctx, -44, -12, 20, 7, 3);
    ctx.fill();
    ctx.stroke();
    // teeth under the lid when open (it chomps)
    if (lid > 0.1) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const tx = -64 + i * 11;
        ctx.moveTo(tx, 3);
        ctx.lineTo(tx + 5.5, 10);
        ctx.lineTo(tx + 11, 3);
      }
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
    // fly
    const fa = this._t * 3;
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(Math.cos(fa) * 22, -95 + Math.sin(fa * 2.3) * 8, 2, 0, 7);
    ctx.fill();
  }

  _drawFire(ctx) {
    const b = this._boost;
    // flames behind the barrel rim
    drawFlames(ctx, 0, -54, 50 + b * 14, 46 + b * 60, this._t, 5);
    // barrel
    ctx.strokeStyle = '#2a1a12';
    ctx.lineWidth = 2.5;
    rr(ctx, -27, -60, 54, 60, 6);
    const g = ctx.createLinearGradient(-27, 0, 27, 0);
    g.addColorStop(0, '#7a3b22');
    g.addColorStop(0.45, '#b8613a');
    g.addColorStop(1, '#6a311c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    for (const yy of [-45, -15]) {
      ctx.beginPath();
      ctx.moveTo(-27, yy);
      ctx.lineTo(27, yy);
      ctx.stroke();
    }
    // rust spots and glow from inside
    ctx.fillStyle = 'rgba(60,25,10,0.5)';
    ctx.beginPath();
    ctx.arc(-12, -30, 4, 0, 7);
    ctx.arc(14, -8, 3, 0, 7);
    ctx.fill();
    ctx.fillStyle = `rgba(255,180,60,${0.5 + 0.3 * Math.sin(this._t * 9)})`;
    ctx.beginPath();
    ctx.ellipse(0, -60, 25, 4, 0, 0, 7);
    ctx.fill();
    // warning label
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#2a1a12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(10, -22);
    ctx.lineTo(-10, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2a1a12';
    ctx.font = `900 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -24);
  }

  _drawShredder(ctx) {
    // wire basket
    ctx.strokeStyle = '#2b2f36';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.lineTo(-35, -54);
    ctx.lineTo(35, -54);
    ctx.lineTo(30, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(60,66,76,0.35)';
    ctx.fill();
    // strip pile
    this._strips.forEach((c, i) => {
      for (let j = 0; j < 7; j++) {
        ctx.save();
        ctx.translate(-24 + j * 8 + hash(i * 7 + j) * 4, -4 - i * 3.5 - hash(j, i) * 3);
        ctx.rotate((hash(i, j) - 0.5) * 1.2);
        ctx.fillStyle = j % 3 === 0 ? c : '#f2f4f7';
        ctx.fillRect(-2, -8, 4, 16);
        ctx.restore();
      }
    });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(30,34,40,0.6)';
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 8.5, -2);
      ctx.lineTo(i * 10, -52);
      ctx.stroke();
    }
    // head
    ctx.strokeStyle = '#15171c';
    ctx.lineWidth = 2.5;
    rr(ctx, -48, -88, 96, 34, 7);
    const g = ctx.createLinearGradient(0, -88, 0, -54);
    g.addColorStop(0, '#4a505c');
    g.addColorStop(1, '#2a2e36');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();
    // slot
    ctx.fillStyle = '#050608';
    rr(ctx, -30, -90, 60, 5, 2.5);
    ctx.fill();
    // teeth under the head
    ctx.fillStyle = '#cfd5dd';
    ctx.beginPath();
    const off = this._busy ? (this._t * 60) % 6 : 0;
    for (let i = 0; i < 10; i++) {
      const tx = -30 + i * 6 + off * 0;
      ctx.moveTo(tx, -54);
      ctx.lineTo(tx + 3, -49 + (this._busy ? Math.sin(this._t * 50 + i) * 1.5 : 0));
      ctx.lineTo(tx + 6, -54);
    }
    ctx.fill();
    // name plate
    ctx.fillStyle = '#e8ecf2';
    ctx.font = `800 8px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHRED-O-MATIC', -42, -72);
    ctx.fillStyle = '#ff5a5a';
    ctx.fillText('3000', -42, -63);
    // blinking light
    const on = this._busy ? Math.sin(this._t * 25) > 0 : Math.sin(this._t * 4) > -0.2;
    const lc = this._busy ? '#ff3b3b' : '#3dff7a';
    ctx.beginPath();
    ctx.arc(37, -71, 5, 0, 7);
    ctx.fillStyle = on ? lc : '#333';
    if (on) {
      ctx.shadowColor = lc;
      ctx.shadowBlur = 10;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// ---- Tombstone -------------------------------------------------------------
export class Tombstone {
  constructor({ x = 900, y = 700, text = 'file.txt' }) {
    this.x = x;
    this.y = y;
    this.text = String(text);
    this.rotation = (Math.random() - 0.5) * 0.12;
    this.scale = 1;
    this.alpha = 1;
    this.z = Z.PROP;
    this.visible = true;
    this._rise = 0;
    this._started = false;
    this._t = 0;
  }

  bbox() {
    return { x: this.x - 34, y: this.y - 84 * this._rise, w: 68, h: 84 * this._rise };
  }

  appear() {
    this._started = true;
    stage.burst(this.x, this.y - 2, { count: 16, color: ['#6b4f2a', '#8a6a3a', '#4b3520'], speed: 220, spread: 2, life: 0.6, size: 3 });
    return stage.tween(this, { _rise: 1 }, 0.6, ease.back);
  }

  update(dt) {
    this._t += dt;
    if (!this._started) bg(this.appear());
  }

  async vanish() {
    this._started = true;
    await stage.tween(this, { _rise: 0 }, 0.45, ease.in);
    stage.burst(this.x, this.y - 2, { count: 8, color: ['#6b4f2a', '#8a6a3a'], speed: 140, spread: 2, life: 0.4, size: 3 });
    this.visible = false;
    this.dead = true;
  }

  draw(ctx) {
    ctx.globalAlpha = this.alpha;
    ctx.translate(this.x, this.y);
    // dirt mound (outside clip)
    ctx.fillStyle = '#5b4325';
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 7, 0, Math.PI, 0);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.rect(-60, -200, 120, 200);
    ctx.clip();
    ctx.translate(0, (1 - this._rise) * 90);
    ctx.rotate(this.rotation);
    ctx.scale(this.scale, this.scale);
    ctx.beginPath();
    ctx.moveTo(-32, 0);
    ctx.lineTo(-32, -50);
    ctx.arc(0, -50, 32, Math.PI, 0);
    ctx.lineTo(32, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-32, 0, 32, 0);
    g.addColorStop(0, '#8d949c');
    g.addColorStop(1, '#c3c9cf');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#2b2f36';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // crack
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(20, -72);
    ctx.lineTo(14, -63);
    ctx.lineTo(19, -56);
    ctx.stroke();
    ctx.fillStyle = '#23262c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 18px ${FONT}`;
    ctx.fillText('RIP', 0, -58);
    const nm = shortName(this.text, 12);
    ctx.font = `700 ${nm.length > 9 ? 9 : 11}px ${FONT}`;
    ctx.fillText(nm, 0, -39);
    ctx.font = `italic 600 8px ${FONT}`;
    ctx.fillText('gone too soon', 0, -26);
    // grass + flower
    ctx.fillStyle = '#3c9a3c';
    ctx.beginPath();
    for (let i = 0; i < 11; i++) {
      const gx = -33 + i * 6.6;
      ctx.moveTo(gx - 3, 0);
      ctx.lineTo(gx, -7 - (i % 3) * 2);
      ctx.lineTo(gx + 3, 0);
    }
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff6fae';
    ctx.beginPath();
    ctx.arc(-38, -8, 3.2, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(-38, -8, 1.3, 0, 7);
    ctx.fill();
  }
}

// ---- held items (stick.held) -----------------------------------------------
// draw(ctx, x, y, angle, facing): the handle/grip sits at (x, y).
function held(ctx, x, y, angle, facing, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing < 0 ? -1 : 1, 1);
  ctx.rotate(angle || 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  fn(ctx, facing < 0 ? -1 : 1);
  ctx.restore();
}

function stick(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function wrapText(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export class Sign {
  constructor({ text = 'HI', color = '#2a1a0a' } = {}) {
    this.text = String(text);
    this.color = color; // paint colour of the text
  }
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c, f) => {
      stick(c, 0, 14, 0, -48, 5, '#a8743f');
      const W = 84, H = 46;
      c.save();
      c.translate(0, -70);
      c.rotate(-0.04);
      rr(c, -W / 2, -H / 2, W, H, 4);
      c.fillStyle = '#f0d3a0';
      c.shadowColor = 'rgba(0,0,0,0.35)';
      c.shadowBlur = 5;
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = '#5a3a18';
      c.lineWidth = 2.5;
      c.stroke();
      c.strokeStyle = 'rgba(120,80,40,0.25)';
      c.lineWidth = 1;
      for (const yy of [-10, 3, 14]) {
        c.beginPath();
        c.moveTo(-W / 2 + 4, yy);
        c.lineTo(W / 2 - 4, yy + 1);
        c.stroke();
      }
      c.scale(f, 1); // keep text readable when facing left
      let size = 14;
      let lines;
      do {
        c.font = `800 ${size}px ${HAND}`;
        lines = wrapText(c, this.text, W - 10);
        size -= 1;
      } while ((lines.length * (size + 2) > H - 6 || lines.some((l) => c.measureText(l).width > W - 6)) && size > 7);
      c.fillStyle = this.color;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const lh = size + 3;
      lines.forEach((l, i) => c.fillText(l, 0, (i - (lines.length - 1) / 2) * lh));
      c.restore();
    });
  }
}

export class Mop {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      stick(c, 0, -22, 0, 40, 4, '#c98a4b');
      c.fillStyle = '#5b7fa6';
      rr(c, -10, 38, 20, 6, 2);
      c.fill();
      c.strokeStyle = OUTLINE;
      c.lineWidth = 1.5;
      c.stroke();
      c.strokeStyle = '#e9edf2';
      c.lineWidth = 3;
      const t = stage.time;
      for (let i = 0; i < 7; i++) {
        const sx = -9 + i * 3;
        c.beginPath();
        c.moveTo(sx, 44);
        c.quadraticCurveTo(sx + Math.sin(t * 6 + i) * 3, 52, sx + (i - 3) * 1.6, 60);
        c.stroke();
      }
      c.fillStyle = '#7fd0ff';
      c.beginPath();
      c.arc(6 + Math.sin(t * 3) * 2, 64 + ((t * 30) % 8), 1.8, 0, 7);
      c.fill();
    });
  }
}

export class Broom {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      stick(c, 0, -24, 0, 38, 4, '#b8834a');
      c.fillStyle = '#c94a3a';
      rr(c, -6, 34, 12, 6, 2);
      c.fill();
      c.beginPath();
      c.moveTo(-6, 40);
      c.lineTo(-16, 64);
      c.lineTo(16, 64);
      c.lineTo(6, 40);
      c.closePath();
      c.fillStyle = '#e8c35a';
      c.fill();
      c.strokeStyle = OUTLINE;
      c.lineWidth = 1.8;
      c.stroke();
      c.strokeStyle = '#a7832a';
      c.lineWidth = 1;
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.moveTo(i * 1.5, 42);
        c.lineTo(i * 4.5, 63);
        c.stroke();
      }
    });
  }
}

export class SprayCan {
  constructor({ color = '#ff3b3b' } = {}) {
    this.color = color;
  }
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      c.strokeStyle = OUTLINE;
      c.lineWidth = 2;
      rr(c, -8, -24, 16, 34, 4);
      c.fillStyle = '#d7dce3';
      c.fill();
      c.stroke();
      c.fillStyle = this.color;
      c.fillRect(-7, -14, 14, 14);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(-5, -22, 3, 28);
      // cap + nozzle
      rr(c, -6, -32, 12, 9, 3);
      c.fillStyle = this.color;
      c.fill();
      c.stroke();
      c.fillStyle = '#222';
      c.fillRect(4, -30, 5, 3);
      c.fillStyle = '#fff';
      c.font = `900 8px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('!!', 0, -7);
    });
  }
}

export class Shield {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      c.translate(10, -4);
      drawShieldShape(c, 22);
    });
  }
}

export class Coffee {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      c.translate(10, -6);
      // steam
      const t = stage.time;
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const sy = -16 - k * 1.8;
          const sx = -3 + i * 7 + Math.sin(t * 5 + k * 0.6 + i * 2) * 2.5;
          if (k === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        }
        c.strokeStyle = 'rgba(0,0,0,0.3)';
        c.lineWidth = 4;
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 2;
        c.stroke();
      }
      c.strokeStyle = OUTLINE;
      c.lineWidth = 2;
      // handle
      c.beginPath();
      c.arc(-11, -2, 6, Math.PI * 0.5, Math.PI * 1.5);
      c.lineWidth = 3.5;
      c.stroke();
      c.lineWidth = 2;
      rr(c, -11, -14, 22, 24, 4);
      c.fillStyle = '#fafafa';
      c.fill();
      c.stroke();
      c.fillStyle = '#6b3a1e';
      c.fillRect(-9, -13, 18, 3);
      c.fillStyle = '#ff4d6d';
      c.font = `900 9px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('#1', 0, -1);
    });
  }
}

export class Megaphone {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      c.strokeStyle = OUTLINE;
      c.lineWidth = 2;
      rr(c, -4, -6, 8, 16, 3);
      c.fillStyle = '#333';
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-6, -12);
      c.lineTo(10, -14);
      c.lineTo(42, -28);
      c.lineTo(42, 6);
      c.lineTo(10, -4);
      c.lineTo(-6, -4);
      c.closePath();
      c.fillStyle = '#ff8a1f';
      c.fill();
      c.stroke();
      c.fillStyle = '#fff';
      c.fillRect(22, -21, 5, 21);
      c.beginPath();
      c.ellipse(42, -11, 4, 17, 0, 0, 7);
      c.fillStyle = '#c65f0a';
      c.fill();
      c.stroke();
    });
  }
}

export class Wrench {
  draw(ctx, x, y, angle, facing) {
    held(ctx, x, y, angle, facing, (c) => {
      stick(c, 0, 12, 0, -34, 6, '#b9c2cc');
      // open jaw: a thick C shape with the gap at the top
      c.beginPath();
      c.arc(0, -42, 8, -Math.PI * 0.32, Math.PI * 1.32);
      c.strokeStyle = OUTLINE;
      c.lineWidth = 10;
      c.lineCap = 'butt';
      c.stroke();
      c.strokeStyle = '#b9c2cc';
      c.lineWidth = 7;
      c.stroke();
      c.lineCap = 'round';
      c.lineWidth = 2;
      c.strokeStyle = OUTLINE;
      c.fillStyle = '#e04848';
      rr(c, -4.5, -2, 9, 18, 3);
      c.fill();
      c.stroke();
    });
  }
}

export const HELD_ITEMS = { Sign, Mop, SprayCan, Shield, Coffee, Broom, Megaphone, Wrench };
