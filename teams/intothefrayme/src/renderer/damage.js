// Drawn-on damage: fire, cracked glass and the tape that "fixes" it.
// All of it is paint on the overlay. Nothing underneath is touched.
import { stage, Z, rand } from './stage.js';

// A strip of flames along a horizontal line (a window edge, the Dock line).
export class Fire {
  constructor({ x, y, w }) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.intensity = 0; // tween 0..1 to light it, back to 0 to put it out
    this.z = Z.FX;
    this.t = Math.random() * 10;
    const n = Math.max(6, Math.round(w / 26));
    this.tongues = Array.from({ length: n }, (_, i) => ({ u: (i + 0.5) / n, h: rand(0.6, 1.2), ph: rand(0, 6.28), sp: rand(5, 9) }));
  }
  bbox() {
    return { x: this.x, y: this.y - 120 * this.intensity, w: this.w, h: 120 * this.intensity };
  }
  update(dt) {
    this.t += dt;
    if (this.intensity > 0.3 && Math.random() < dt * 14 * this.intensity) {
      stage.burst(this.x + Math.random() * this.w, this.y - 30, {
        count: 1, color: ['#ffd23f', '#ff8a00', '#ff3b3b'], speed: 120, spread: 0.8, life: 0.9, gravity: -260, size: 2.5,
      });
    }
  }
  draw(ctx) {
    const k = this.intensity;
    if (k <= 0.01) return;
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createLinearGradient(0, this.y - 150 * k, 0, this.y);
    glow.addColorStop(0, 'rgba(255,120,0,0)');
    glow.addColorStop(1, `rgba(255,120,0,${0.32 * k})`);
    ctx.fillStyle = glow;
    ctx.fillRect(this.x - 20, this.y - 150 * k, this.w + 40, 150 * k);
    for (const [color, scale] of [['rgba(255,70,20,0.85)', 1], ['rgba(255,160,20,0.9)', 0.72], ['rgba(255,236,140,0.95)', 0.42]]) {
      ctx.fillStyle = color;
      for (const f of this.tongues) {
        const cx = this.x + f.u * this.w + Math.sin(this.t * 2 + f.ph) * 5;
        const h = (70 + 50 * Math.sin(this.t * f.sp + f.ph)) * f.h * k * scale + 12 * k;
        const half = 17 * scale * (0.6 + 0.4 * k);
        ctx.beginPath();
        ctx.moveTo(cx - half, this.y);
        ctx.quadraticCurveTo(cx - half * 1.1, this.y - h * 0.5, cx + Math.sin(this.t * 6 + f.ph) * 7, this.y - h);
        ctx.quadraticCurveTo(cx + half * 1.1, this.y - h * 0.5, cx + half, this.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

// Cracked glass: an impact point with jagged rays and a few rings.
export class Crack {
  constructor({ x, y, size = 140 }) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.alpha = 1;
    this.grow = 0; // 0..1, tweened on impact
    this.taped = 0; // 0..1, the tape PATCH puts over it
    this.z = Z.GRAFFITI + 1;
    const rays = 9 + Math.floor(Math.random() * 5);
    this.rays = Array.from({ length: rays }, (_, i) => {
      const ang = (i / rays) * Math.PI * 2 + rand(-0.25, 0.25);
      const len = rand(0.45, 1);
      const pts = [];
      for (let s = 1; s <= 4; s++) pts.push({ r: (len * s) / 4, a: ang + rand(-0.16, 0.16) });
      return pts;
    });
  }
  bbox() {
    return { x: this.x - this.size, y: this.y - this.size, w: this.size * 2, h: this.size * 2 };
  }
  update() {}
  draw(ctx) {
    if (this.alpha <= 0.01) return;
    ctx.globalAlpha = this.alpha;
    ctx.translate(this.x, this.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const R = this.size * this.grow;
    for (const [color, width] of [['rgba(0,0,0,0.55)', 4.5], ['rgba(255,255,255,0.95)', 1.8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      for (const ray of this.rays) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (const p of ray) ctx.lineTo(Math.cos(p.a) * p.r * R, Math.sin(p.a) * p.r * R);
        ctx.stroke();
      }
      for (const ring of [0.28, 0.55]) {
        ctx.beginPath();
        this.rays.forEach((ray, i) => {
          const p = ray[1];
          const px = Math.cos(p.a) * ring * R;
          const py = Math.sin(p.a) * ring * R;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 7 * this.grow, 0, Math.PI * 2);
    ctx.fill();
    if (this.taped > 0.01) {
      const L = this.size * 0.75 * this.taped;
      for (const rot of [0.6, -0.6]) {
        ctx.save();
        ctx.rotate(rot);
        ctx.fillStyle = 'rgba(238,222,170,0.96)';
        ctx.strokeStyle = 'rgba(90,70,20,0.7)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-L, -11, L * 2, 22);
        ctx.strokeRect(-L, -11, L * 2, 22);
        ctx.restore();
      }
      if (this.taped > 0.9) {
        ctx.fillStyle = '#3a2a08';
        ctx.font = '800 13px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FIXED :)', 0, 5);
      }
    }
  }
}
