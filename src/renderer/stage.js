// Stage: the tiny engine every renderer module shares.
// One full-screen canvas, an entity list, tweens, timers, particles,
// click regions and the latest facts about the desktop (cursor, windows).
//
// Coordinates are screen points with the origin at the top-left of the
// primary display, so a window rect from the native helper, the cursor
// position and a stick figure's feet all live in the same space.

export const ease = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => {
    const c = 1.70158;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
  bounce: (t) => {
    const n = 7.5625;
    const d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
  elastic: (t) =>
    t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
};

// Thrown into every pending promise when a scene is cancelled (panic key,
// scene switch). Scene code lets it propagate; the director catches it.
export class Aborted extends Error {
  constructor() {
    super('aborted');
    this.name = 'Aborted';
  }
}

export const Z = {
  GRAFFITI: 5,
  PROP: 10,
  DIALOG: 15,
  STICK: 20,
  CARRIED: 25,
  FX: 30,
  HUD: 50,
  BUBBLE: 60,
};

export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

class Stage {
  constructor() {
    this.entities = [];
    this.tweens = [];
    this.timers = [];
    this.hits = [];
    this.particles = [];
    this.shakeListeners = [];
    this.w = 1280;
    this.h = 800;
    this.ground = 780; // y of the floor the characters walk on
    this.dpr = 1;
    this.time = 0;
    this.cursor = { x: -999, y: -999, vx: 0, vy: 0, speed: 0, down: false };
    this.world = { windows: [], front: null, idleSec: 0 };
    this.settings = {};
    this._shakeMag = 0;
    this._shakeT = 0;
    this._shakeDur = 0;
    this._hovering = false;
    this._reversals = [];
    this._lastDir = 0;
    this._lastShakeAt = -10;
    this.onCapture = null; // (bool) => void, set by the app to toggle click-through
  }

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('mousedown', (e) => this._click(e.clientX, e.clientY));
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this._tick(dt);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  resize() {
    this.dpr = window.devicePixelRatio || 1;
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    if (!this._groundSet) this.ground = this.h - 6;
  }

  setGround(y) {
    this.ground = y;
    this._groundSet = true;
  }

  // ---- entities -----------------------------------------------------------
  // An entity is any object with update(dt) and draw(ctx). Optional: z, dead.
  add(entity, z) {
    if (z !== undefined) entity.z = z;
    if (entity.z === undefined) entity.z = Z.PROP;
    entity.dead = false;
    if (!this.entities.includes(entity)) this.entities.push(entity);
    return entity;
  }

  remove(entity) {
    const i = this.entities.indexOf(entity);
    if (i >= 0) this.entities.splice(i, 1);
  }

  // ---- time ---------------------------------------------------------------
  wait(sec) {
    return new Promise((resolve, reject) => {
      this.timers.push({ t: sec, resolve, reject });
    });
  }

  // Animate numeric fields of obj toward `to` over `dur` seconds.
  tween(obj, to, dur, fn = ease.inOut) {
    return new Promise((resolve, reject) => {
      const from = {};
      for (const k of Object.keys(to)) from[k] = obj[k];
      this.tweens.push({ obj, from, to, dur: Math.max(0.0001, dur), t: 0, fn, resolve, reject });
    });
  }

  // Reject every pending wait and tween. Sticks cancel themselves separately.
  abortAll() {
    const err = new Aborted();
    const timers = this.timers;
    const tweens = this.tweens;
    this.timers = [];
    this.tweens = [];
    for (const t of timers) t.reject(err);
    for (const t of tweens) t.reject(err);
  }

  // ---- effects ------------------------------------------------------------
  shake(mag = 8, dur = 0.3) {
    this._shakeMag = mag;
    this._shakeDur = dur;
    this._shakeT = dur;
  }

  // opts: count, color (string or array), speed, spread (radians), angle,
  // life, gravity, size, shape ('circle' | 'rect' | 'spark' | 'text'), text
  burst(x, y, opts = {}) {
    const {
      count = 12,
      color = '#ffd23f',
      speed = 260,
      spread = Math.PI * 2,
      angle = -Math.PI / 2,
      life = 0.6,
      gravity = 900,
      size = 4,
      shape = 'circle',
      text = '',
    } = opts;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * (0.6 + Math.random() * 0.4),
        max: life,
        gravity,
        size: size * (0.6 + Math.random() * 0.8),
        color: Array.isArray(color) ? pick(color) : color,
        shape,
        text,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  // ---- input --------------------------------------------------------------
  // region: { bbox: () => ({x,y,w,h}) | null, onClick: ({x,y}) => void }
  // While the cursor is over any region the overlay stops being
  // click-through, so the click reaches us instead of the app underneath.
  addHit(region) {
    this.hits.push(region);
    return () => {
      const i = this.hits.indexOf(region);
      if (i >= 0) this.hits.splice(i, 1);
      this._updateHover();
    };
  }

  onShake(cb) {
    this.shakeListeners.push(cb);
    return () => {
      const i = this.shakeListeners.indexOf(cb);
      if (i >= 0) this.shakeListeners.splice(i, 1);
    };
  }

  setCursor(x, y, down) {
    const c = this.cursor;
    const now = performance.now() / 1000;
    const dt = Math.max(0.001, now - (c.t || now - 0.016));
    const vx = (x - c.x) / dt;
    const vy = (y - c.y) / dt;
    c.vx = lerp(c.vx, vx, 0.5);
    c.vy = lerp(c.vy, vy, 0.5);
    c.speed = Math.hypot(c.vx, c.vy);
    c.x = x;
    c.y = y;
    c.t = now;
    c.down = !!down;
    // Shake = several fast left/right reversals inside a short window.
    const dir = Math.abs(vx) > 500 ? Math.sign(vx) : 0;
    if (dir !== 0 && dir !== this._lastDir) {
      if (this._lastDir !== 0) this._reversals.push(now);
      this._lastDir = dir;
    }
    this._reversals = this._reversals.filter((t) => now - t < 0.7);
    if (this._reversals.length >= 4 && now - this._lastShakeAt > 1.0) {
      this._lastShakeAt = now;
      this._reversals = [];
      for (const cb of [...this.shakeListeners]) cb({ x, y });
    }
    this._updateHover();
  }

  _hitAt(x, y) {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const b = this.hits[i].bbox && this.hits[i].bbox();
      if (b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return this.hits[i];
    }
    return null;
  }

  _updateHover() {
    const hovering = !!this._hitAt(this.cursor.x, this.cursor.y);
    if (hovering !== this._hovering) {
      this._hovering = hovering;
      if (this.onCapture) this.onCapture(hovering);
    }
  }

  _click(x, y) {
    const hit = this._hitAt(x, y);
    if (hit && hit.onClick) hit.onClick({ x, y });
  }

  // ---- frame --------------------------------------------------------------
  _tick(dt) {
    this.time += dt;

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const t = this.timers[i];
      t.t -= dt;
      if (t.t <= 0) {
        this.timers.splice(i, 1);
        t.resolve();
      }
    }
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = tw.fn(k);
      for (const key of Object.keys(tw.to)) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (k >= 1) {
        this.tweens.splice(i, 1);
        tw.resolve();
      }
    }

    for (const e of [...this.entities]) {
      if (e.dead) {
        this.remove(e);
        continue;
      }
      if (e.update) e.update(dt);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    if (this._shakeT > 0) {
      this._shakeT -= dt;
      const m = this._shakeMag * Math.max(0, this._shakeT / this._shakeDur);
      ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
    }
    const sorted = [...this.entities].sort((a, b) => (a.z || 0) - (b.z || 0));
    let particlesDrawn = false;
    for (const e of sorted) {
      if (!particlesDrawn && (e.z || 0) >= Z.HUD) {
        this._drawParticles(ctx);
        particlesDrawn = true;
      }
      if (e.visible === false || !e.draw) continue;
      ctx.save();
      e.draw(ctx);
      ctx.restore();
    }
    if (!particlesDrawn) this._drawParticles(ctx);
    ctx.restore();
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const a = Math.max(0, Math.min(1, p.life / (p.max * 0.5)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === 'rect') {
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
      } else if (p.shape === 'spark') {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.lineWidth = Math.max(1, p.size * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-p.size * 2, 0);
        ctx.lineTo(p.size * 2, 0);
        ctx.stroke();
      } else if (p.shape === 'text') {
        ctx.rotate(p.rot * 0.2);
        ctx.font = `700 ${Math.round(p.size * 4)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(p.text, 0, 0);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export const stage = new Stage();
