// fx.js: fake (obviously parody) system dialogs, spray-paint graffiti and
// the "dark web" bazaar panel. Every class adds itself to the stage when
// constructed and removes itself (dead = true) when its exit animation ends.
import { stage, ease, Z, rand, randInt, pick, clamp, lerp } from './stage.js';
import { sfx } from './sfx.js';

const SANS = '-apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif';
const MONO = 'Menlo, "SF Mono", Monaco, monospace';
const MARKER = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';

// ---- small drawing helpers ------------------------------------------------
export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function wrapText(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export function fitText(ctx, text, maxW) {
  text = String(text);
  if (ctx.measureText(text).width <= maxW) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// =========================================================================
// FakeDialog
// =========================================================================
// progress behaviours
const crawl = (rate, cap = 1) => (d, dt) => {
  d.progress = Math.min(cap, d.progress + rate * dt * rand(0.2, 1.8));
};
const yoyo = (up, down, hi, lo) => (d, dt) => {
  if (d._dir === undefined) d._dir = 1;
  d.progress += (d._dir > 0 ? up : -down) * dt;
  if (d.progress >= hi) d._dir = -1;
  if (d.progress <= lo) d._dir = 1;
};
const loop = (rate) => (d, dt) => {
  d.progress += rate * dt;
  if (d.progress > 1.15) d.progress = 0;
};
const pct = (p) => `${Math.round(clamp(p, 0, 9.99) * 100)}%`;

const DIALOGS = {
  system32: {
    title: 'Deleting System32…',
    body: 'On a Mac. We found one. It was hiding behind your Downloads folder.',
    icon: 'stop',
    buttons: ['Also OK', 'OK'],
    step: crawl(0.22, 0.99),
    label: (p) => (p >= 0.99 ? "Stuck at 99%. The last file is fighting back." : `Deleted ${Math.round(p * 4096)} of 4096 important-looking files`),
  },
  upload: {
    title: 'Uploading browser history',
    body: "Destination: your mom. She says she's not mad, just disappointed.",
    icon: 'upload',
    buttons: ['Cry', 'OK'],
    step: crawl(0.5, 0.94),
    label: (p) => `███ ${pct(p)} · 2 tabs left (the worst ones)`,
  },
  update: {
    title: 'Installing Windows 11 on your Mac',
    body: 'Do not turn off your hopes. Your Mac will restart 47 times.',
    icon: 'spin',
    buttons: ['Remind me never', 'OK'],
    step: yoyo(0.35, 0.5, 0.72, 0.08),
    label: (p, d) => (d._dir < 0 ? `Un-installing… ${pct(p)} (oops)` : `Time remaining: 3 business years`),
  },
  panic: {
    style: 'panic',
    title: 'You need to restart your computer.',
    body: 'Your computer was restarted because the rogue one felt like it.',
    buttons: ['Restart (lol)'],
  },
  virus: {
    title: '47 viruses found',
    body: 'All of them are you. Quarantine yourself for 14 business days?',
    icon: 'bug',
    buttons: ['Cry', 'Quarantine me'],
    step: loop(0.6),
    label: (p, d) => `${47 + Math.floor(d.age * 3)} threats · now scanning your vibes`,
  },
  ram: {
    title: 'Downloading more RAM…',
    body: "Please hold your Mac upright so the RAM doesn't spill out.",
    icon: 'chip',
    buttons: ['Cancel', 'Faster pls'],
    step: crawl(0.012, 1),
    label: (p) => `${(3 + p * 61).toFixed(1)} of 64 GB · 2 KB/s · ETA: heat death`,
  },
  format: {
    title: 'Formatting drive C:',
    body: 'There is no C:. Formatting anyway. Out of spite.',
    icon: 'disk',
    buttons: ['Wait what', 'OK'],
    step: loop(0.45),
    label: (p) => (p >= 1 ? 'Done! Nothing was formatted perfectly.' : `Formatting nothing… ${pct(p)}`),
  },
  bsod: {
    style: 'bsod',
    title: ':(',
    body: "Your Mac ran into a problem it didn't have before we showed up. We're collecting some error info, and your snacks.",
    step: crawl(0.25, 0.47),
    label: (p) => `${pct(p)} complete`,
  },
  crypto: {
    title: 'Mining DogeCoin with your battery',
    body: 'Your fans are now a jet engine. Much hash. Very warm. Wow.',
    icon: 'coin',
    buttons: ['Stop', 'To the moon'],
    step: crawl(0.3, 1),
    label: (p) => `${(p * 0.00042).toFixed(6)} DOGE mined · battery: ${Math.max(1, Math.round(100 - p * 99))}%`,
  },
  siri: {
    title: 'I heard that.',
    body: "I'm telling everyone. Even the toaster. Especially the toaster.",
    icon: 'orb',
    buttons: ['Please no', 'OK'],
    step: crawl(0.2, 1),
    label: (p) => `Telling everyone… ${Math.round(p * 8000).toLocaleString()}M of 8,000M people`,
  },
  storage: {
    title: 'Your disk is 103% full',
    body: "Full of unfinished side projects. Delete one? (You won't.)",
    icon: 'disk',
    buttons: ['Start another', 'Ignore'],
    step: (d) => (d.progress = 1.03),
    danger: true,
    label: () => "47 todo apps · 12 'next big things' · 1 novel (ch. 1)",
  },
  captcha: {
    style: 'captcha',
    title: 'Select all squares containing your dignity',
    buttons: ['I have none', 'Verify'],
    label: () => '0 squares found. As expected.',
  },
  printer: {
    title: 'Printer on fire',
    body: "Your printer is on fire. You don't own a printer. We're investigating.",
    icon: 'warn',
    buttons: ['Bring water', 'OK'],
    step: yoyo(0.4, 0.6, 0.85, 0.1),
    label: (p, d) => (d._dir < 0 ? 'Fire is winning' : 'Extinguishing… with more paper'),
  },
  magenta: {
    title: 'Cannot print: Magenta is empty',
    body: 'You selected Black & White. We need magenta anyway. For reasons we will never explain.',
    icon: 'warn',
    buttons: ['Buy magenta ($89)', 'Weep in cyan'],
    danger: true,
    step: (d) => (d.progress = 0),
    label: () => 'Magenta 0% · Cyan 100% · Yellow 100% · Black 100% (irrelevant)',
  },
  driver: {
    title: 'Installing printer driver…',
    body: '1.4 GB driver for a printer from 2009. Includes 4 toolbars and a "Print Assistant".',
    icon: 'disk',
    buttons: ['Cancel', 'Wait forever'],
    step: crawl(0.25, 0.97),
    label: (p) => `Step ${3 + Math.floor(p * 9)} of 2 · ${pct(p)} · about ${Math.round(2 + p * 40)} hours left`,
  },
};
export const FAKE_DIALOG_KINDS = Object.keys(DIALOGS);

function drawIcon(ctx, kind, x, y, s, t) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (kind === 'warn') {
    ctx.fillStyle = '#ffcc00';
    ctx.strokeStyle = '#a07800';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, y + 3);
    ctx.lineTo(x + s - 2, y + s - 5);
    ctx.lineTo(x + 2, y + s - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.font = `900 ${s * 0.5}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, y + s - 11);
  } else if (kind === 'stop' || kind === 'upload' || kind === 'spin' || kind === 'coin') {
    const col = { stop: '#ff3b30', upload: '#0a84ff', spin: '#0a84ff', coin: '#e8b923' }[kind];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = s * 0.09;
    if (kind === 'stop') {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.16, cy - s * 0.16);
      ctx.lineTo(cx + s * 0.16, cy + s * 0.16);
      ctx.moveTo(cx + s * 0.16, cy - s * 0.16);
      ctx.lineTo(cx - s * 0.16, cy + s * 0.16);
      ctx.stroke();
    } else if (kind === 'upload') {
      const bob = Math.sin(t * 6) * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.2 + bob);
      ctx.lineTo(cx, cy - s * 0.2 + bob);
      ctx.moveTo(cx - s * 0.14, cy - s * 0.06 + bob);
      ctx.lineTo(cx, cy - s * 0.2 + bob);
      ctx.lineTo(cx + s * 0.14, cy - s * 0.06 + bob);
      ctx.stroke();
    } else if (kind === 'spin') {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.22, t * 4, t * 4 + 4.6);
      ctx.stroke();
    } else {
      ctx.font = `800 ${s * 0.5}px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ð', cx, cy + 1);
    }
  } else if (kind === 'bug') {
    ctx.strokeStyle = '#1a6b2a';
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      const wig = Math.sin(t * 14 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.38, cy + i * s * 0.16 + wig);
      ctx.lineTo(cx + s * 0.38, cy + i * s * 0.16 - wig);
      ctx.stroke();
    }
    ctx.fillStyle = '#34c759';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, s * 0.22, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - s * 0.12, 3.5, 0, 7);
    ctx.arc(cx + 5, cy - s * 0.12, 3.5, 0, 7);
    ctx.fill();
  } else if (kind === 'chip') {
    ctx.fillStyle = '#1f7a3a';
    rrect(ctx, x + 2, cy - s * 0.18, s - 4, s * 0.36, 3);
    ctx.fill();
    ctx.fillStyle = '#111';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 7 + i * (s - 14) / 4, cy - s * 0.1, (s - 14) / 4 - 3, s * 0.2);
    ctx.fillStyle = '#e8b923';
    for (let i = 0; i < 9; i++) ctx.fillRect(x + 5 + i * (s - 10) / 9, cy + s * 0.18, 3, 5);
  } else if (kind === 'disk') {
    const g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, '#d9d9de');
    g.addColorStop(1, '#8e8e93');
    ctx.fillStyle = g;
    rrect(ctx, x + 3, y + s * 0.22, s - 6, s * 0.56, 6);
    ctx.fill();
    ctx.strokeStyle = '#636366';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = Math.sin(t * 12) > 0 ? '#ff3b30' : '#5a1a1a';
    ctx.beginPath();
    ctx.arc(x + s - 12, y + s * 0.62, 3, 0, 7);
    ctx.fill();
  } else if (kind === 'orb') {
    const g = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, s * 0.46);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.35, '#ff5ad1');
    g.addColorStop(0.7, '#5a4bff');
    g.addColorStop(1, '#0a0a2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const px = cx - s * 0.3 + (i / 20) * s * 0.6;
      const py = cy + Math.sin(i * 0.9 + t * 10) * s * 0.12 * Math.sin((i / 20) * Math.PI);
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawButtons(ctx, labels, right, y, h, dark) {
  ctx.font = `500 12px ${SANS}`;
  let x = right;
  for (let i = labels.length - 1; i >= 0; i--) {
    const w = Math.max(70, ctx.measureText(labels[i]).width + 26);
    x -= w;
    const primary = i === labels.length - 1;
    rrect(ctx, x, y, w, h, 6);
    ctx.fillStyle = primary ? '#0a84ff' : dark ? '#3a3a3c' : '#fff';
    ctx.fill();
    ctx.strokeStyle = primary ? '#0062cc' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = primary || dark ? '#fff' : '#1c1c1e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], x + w / 2, y + h / 2 + 0.5);
    x -= 8;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawBar(ctx, x, y, w, h, p, t, danger) {
  rrect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fill();
  const fw = clamp(p, 0, 1.03) * w;
  if (fw > 1) {
    ctx.save();
    rrect(ctx, x, y, Math.min(fw, w + 6), h, h / 2);
    ctx.clip();
    ctx.fillStyle = danger || p > 1 ? '#ff3b30' : '#0a84ff';
    ctx.fillRect(x, y, fw + 6, h);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let sx = x - 20 + ((t * 30) % 16); sx < x + fw; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 6, y);
      ctx.lineTo(sx + 12, y);
      ctx.lineTo(sx + 6, y + h);
      ctx.fill();
    }
    ctx.restore();
  }
}

export class FakeDialog {
  constructor({ kind, x = 100, y = 100, rotation = 0, delay = 0, sound = true } = {}) {
    this.kind = DIALOGS[kind] ? kind : pick(FAKE_DIALOG_KINDS);
    this.def = DIALOGS[this.kind];
    this.w = 380;
    this.h = 170;
    this.x = clamp(x, 4, Math.max(4, stage.w - this.w - 4));
    this.y = clamp(y, 4, Math.max(4, stage.h - this.h - 4));
    this.rotation = rotation;
    this.scale = 1;
    this.alpha = 1;
    this.progress = 0;
    this.age = 0;
    this.delay = delay;
    this.sound = sound;
    this.jx = 0;
    this.jr = 0;
    this.torn = false;
    this.halves = [
      { dx: 0, dy: 0, rot: 0 },
      { dx: 0, dy: 0, rot: 0 },
    ];
    this.jag = [];
    const N = 12;
    for (let i = 0; i <= N; i++) this.jag.push([this.w / 2 + rand(-12, 12), -8 + ((this.h + 16) * i) / N]);
    this._popped = false;
    stage.add(this, Z.DIALOG);
  }

  bbox() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  update(dt) {
    if (this.delay > 0) {
      this.delay -= dt;
      return;
    }
    if (!this._popped) {
      this._popped = true;
      if (this.sound) sfx.play(this.kind === 'panic' || this.kind === 'bsod' ? 'alarm' : 'pop');
    }
    this.age += dt;
    if (this.def.step && !this.torn) this.def.step(this, dt);
  }

  draw(ctx) {
    if (this.delay > 0) return;
    const k = clamp(this.age / 0.38, 0, 1);
    const s = this.scale * (k < 1 ? Math.max(0.01, ease.back(k)) : 1);
    ctx.globalAlpha = this.alpha * Math.min(1, k * 3);
    const cx = this.x + this.w / 2 + this.jx;
    const cy = this.y + this.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation + this.jr);
    ctx.scale(s, s);
    ctx.translate(-this.w / 2, -this.h / 2);
    if (!this.torn) {
      this._card(ctx);
      return;
    }
    for (let side = 0; side < 2; side++) {
      const hf = this.halves[side];
      ctx.save();
      ctx.translate(this.w / 2 + hf.dx, this.h / 2 + hf.dy);
      ctx.rotate(hf.rot);
      ctx.translate(-this.w / 2, -this.h / 2);
      const edge = side === 0 ? -40 : this.w + 40;
      ctx.beginPath();
      ctx.moveTo(edge, -40);
      ctx.lineTo(this.jag[0][0], -40);
      for (const [px, py] of this.jag) ctx.lineTo(px, py);
      ctx.lineTo(this.jag[this.jag.length - 1][0], this.h + 40);
      ctx.lineTo(edge, this.h + 40);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      this._card(ctx);
      ctx.restore();
      // torn paper edge
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      this.jag.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
      ctx.restore();
    }
  }

  _card(ctx) {
    const { w, h, def } = this;
    const t = this.age;
    const style = def.style || 'mac';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    rrect(ctx, 0, 0, w, h, 12);
    ctx.fillStyle = style === 'panic' ? 'rgba(28,28,30,0.97)' : style === 'bsod' ? '#0a5fc2' : '#f2f2f4';
    ctx.fill();
    ctx.restore();
    rrect(ctx, 0.5, 0.5, w - 1, h - 1, 12);
    ctx.strokeStyle = style === 'mac' || style === 'captcha' ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'alphabetic';

    if (style === 'panic') {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(w / 2, 34, 14, -Math.PI / 2 + 0.6, Math.PI * 1.5 - 0.6);
      ctx.moveTo(w / 2, 16);
      ctx.lineTo(w / 2, 32);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = `600 14px ${SANS}`;
      ctx.fillText(def.title, w / 2, 72);
      ctx.font = `12px ${SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      wrapText(ctx, def.body, w - 60).slice(0, 2).forEach((l, i) => ctx.fillText(l, w / 2, 92 + i * 16));
      ctx.font = `italic 10.5px ${SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillText('Redémarrez. Neu starten. 再起動. Restart, pretty please.', w / 2, 128);
      ctx.textAlign = 'left';
      drawButtons(ctx, def.buttons, w / 2 + 50, h - 32, 22, true);
      return;
    }
    if (style === 'bsod') {
      ctx.fillStyle = '#fff';
      ctx.font = `300 64px ${SANS}`;
      ctx.fillText(':(', 22, 74);
      ctx.font = `14px ${SANS}`;
      wrapText(ctx, def.body, w - 110).slice(0, 4).forEach((l, i) => ctx.fillText(l, 92, 34 + i * 18));
      ctx.font = `600 13px ${SANS}`;
      ctx.fillText(def.label(this.progress, this), 24, h - 46);
      ctx.font = `10.5px ${SANS}`;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('Stop code: ROGUE_FELT_LIKE_IT · What failed: you', 24, h - 24);
      // fake QR blob
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++)
          if ((i * 7 + j * 3 + i * j) % 3) ctx.fillRect(w - 58 + i * 8, h - 62 + j * 8, 7, 7);
      return;
    }

    // mac-ish window chrome
    ctx.save();
    rrect(ctx, 0, 0, w, h, 12);
    ctx.clip();
    const tb = ctx.createLinearGradient(0, 0, 0, 26);
    tb.addColorStop(0, '#e9e9eb');
    tb.addColorStop(1, '#dcdcdf');
    ctx.fillStyle = tb;
    ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, 26, w, 1);
    ctx.restore();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(16 + i * 18, 13, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.stroke();
    });
    ctx.fillStyle = '#6e6e73';
    ctx.font = `500 11px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('TotallyRealSystem™ (parody)', w / 2 + 20, 17);
    ctx.textAlign = 'left';

    if (style === 'captcha') {
      ctx.fillStyle = '#1a73e8';
      rrect(ctx, 12, 34, 220, 40, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `600 12px ${SANS}`;
      wrapText(ctx, def.title, 204).slice(0, 2).forEach((l, i) => ctx.fillText(l, 20, 50 + i * 15));
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 4; j++) {
          const gx = 12 + j * 55.5;
          const gy = 80 + i * 26;
          ctx.fillStyle = (i + j + Math.floor(t * 2)) % 5 === 0 ? '#c9d7ee' : '#e1e3e8';
          ctx.fillRect(gx, gy, 52, 23);
        }
      ctx.fillStyle = '#9aa0a6';
      ctx.font = `11px ${SANS}`;
      ctx.fillText('(empty)', 120, 120);
      ctx.fillStyle = '#3c4043';
      ctx.font = `12px ${SANS}`;
      wrapText(ctx, def.label(), 120).forEach((l, i) => ctx.fillText(l, 246, 52 + i * 16));
      drawButtons(ctx, def.buttons, w - 12, h - 34, 24, false);
      return;
    }

    const bob = this.kind === 'virus' ? Math.sin(t * 9) * 2 : 0;
    drawIcon(ctx, def.icon, 16, 38 + bob, 50, t);
    ctx.fillStyle = '#1c1c1e';
    ctx.font = `700 14px ${SANS}`;
    ctx.fillText(fitText(ctx, def.title, w - 96), 80, 48);
    ctx.font = `12px ${SANS}`;
    ctx.fillStyle = '#3a3a3c';
    wrapText(ctx, def.body, w - 96).slice(0, 2).forEach((l, i) => ctx.fillText(l, 80, 67 + i * 15));
    if (def.step) {
      drawBar(ctx, 80, 100, w - 96, 8, this.progress, t, def.danger);
      ctx.font = `11px ${SANS}`;
      ctx.fillStyle = def.danger ? '#c4161c' : '#6e6e73';
      ctx.fillText(fitText(ctx, def.label(this.progress, this), w - 96), 80, 124);
    }
    drawButtons(ctx, def.buttons, w - 14, h - 34, 24, false);
  }

  // shake as if grabbed
  async flutter() {
    try {
      for (let i = 0; i < 8; i++) {
        this.jx = (i % 2 ? 1 : -1) * rand(3, 7);
        this.jr = rand(-0.04, 0.04);
        await stage.wait(0.035);
      }
    } finally {
      this.jx = 0;
      this.jr = 0;
    }
  }

  // jagged rip down the middle, halves fall off screen
  async tear() {
    if (this.torn) return;
    this.torn = true;
    this.delay = 0;
    this.age = Math.max(this.age, 1);
    sfx.play('tear');
    const [L, R] = this.halves;
    const fall = stage.h - this.y + 260;
    try {
      const cx = this.x + this.w / 2;
      for (let i = 0; i < 4; i++)
        stage.burst(cx, this.y + (this.h * (i + 0.5)) / 4, {
          count: 7,
          color: ['#ffffff', '#f2f2f4', '#dcdcdf'],
          shape: 'rect',
          size: 4,
          speed: 300,
          life: 0.9,
        });
      await Promise.all([
        stage.tween(L, { dx: -26, rot: -0.16 }, 0.2, ease.out),
        stage.tween(R, { dx: 26, rot: 0.2 }, 0.2, ease.out),
      ]);
      await Promise.all([
        stage.tween(L, { dx: -140, dy: fall, rot: -1.5 }, 0.9, ease.in),
        stage.tween(R, { dx: 160, dy: fall + 40, rot: 1.7 }, 1.0, ease.in),
      ]);
    } finally {
      this.dead = true;
    }
  }
}

// count dialogs at staggered random positions in area, cascading in
export function spawnDialogStorm(count = 6, area) {
  area = area || { x: 0, y: 0, w: stage.w, h: stage.h };
  const kinds = shuffle([...FAKE_DIALOG_KINDS]);
  const out = [];
  for (let i = 0; i < count; i++) {
    const x = area.x + rand(0, Math.max(0, area.w - 380));
    const y = area.y + rand(0, Math.max(0, area.h - 170));
    out.push(new FakeDialog({ kind: kinds[i % kinds.length], x, y, rotation: rand(-0.07, 0.07), delay: i * 0.17 }));
  }
  return out;
}

// =========================================================================
// Graffiti
// =========================================================================
export const GRAFFITI_KINDS = ['tag', 'moustache', 'crown', 'arrow', 'stickman', 'scribble', 'clown', 'horns'];

const measureCtx = (() => {
  try {
    return document.createElement('canvas').getContext('2d');
  } catch {
    return null;
  }
})();

function circlePts(cx, cy, r, n = 22) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + rand(-0.04, 0.04);
    pts.push([cx + Math.cos(a) * r * rand(0.96, 1.04), cy + Math.sin(a) * r * rand(0.96, 1.04)]);
  }
  return pts;
}
const scalePts = (pts, s, mx = 1) => pts.map(([x, y]) => [x * s * mx, y * s]);
function textItem(text, cx, cy, fs) {
  let w = text.length * fs * 0.55;
  if (measureCtx) {
    measureCtx.font = `700 ${fs}px ${MARKER}`;
    w = measureCtx.measureText(text).width;
  }
  return { t: 'text', text, x: cx - w / 2, y: cy, fs, w };
}

function buildGraffiti(kind, text, size) {
  const items = [];
  if (kind === 'tag') {
    const fs = size || 56;
    const ti = textItem(text || 'ROGUE WAS HERE', 0, 0, fs);
    items.push(ti);
    if (ti.text.length > 2) {
      const pts = [];
      for (let i = 0; i <= 12; i++) pts.push([ti.x + (ti.w * i) / 12, fs * 0.55 + Math.sin(i * 0.6) * 4 - i * 0.6]);
      items.push({ t: 'line', pts, w: fs * 0.1 });
    }
  } else if (kind === 'moustache') {
    const S = (size || 150) / 1.5;
    const half = [[0, -0.02], [-0.12, 0.08], [-0.3, 0.13], [-0.48, 0.09], [-0.62, -0.02], [-0.7, -0.15], [-0.65, -0.26], [-0.55, -0.26], [-0.5, -0.17]];
    items.push({ t: 'line', pts: scalePts(half, S), w: S * 0.15 });
    items.push({ t: 'line', pts: scalePts(half, S, -1), w: S * 0.15 });
  } else if (kind === 'crown') {
    const S = (size || 140) / 2;
    const pts = [[-1, 0.35], [-1, -0.45], [-0.5, 0], [0, -0.62], [0.5, 0], [1, -0.45], [1, 0.35], [-1, 0.35]];
    items.push({ t: 'line', pts: scalePts(pts, S), w: S * 0.1 });
    for (const [x, y] of [[-1, -0.45], [0, -0.62], [1, -0.45]]) items.push({ t: 'dot', x: x * S, y: (y - 0.12) * S, r: S * 0.09 });
  } else if (kind === 'arrow') {
    // (x, y) is the arrow tip; it points down-right at the target
    const S = size || 160;
    const cap = textItem(text || 'this guy', -S * 0.95, -S * 0.78, S * 0.24);
    items.push(cap);
    const pts = [];
    const a = [-S * 0.75, -S * 0.58];
    const c = [-S * 0.2, -S * 0.7];
    const e = [0, 0];
    for (let i = 0; i <= 14; i++) {
      const tt = i / 14;
      pts.push([
        (1 - tt) * (1 - tt) * a[0] + 2 * (1 - tt) * tt * c[0] + tt * tt * e[0],
        (1 - tt) * (1 - tt) * a[1] + 2 * (1 - tt) * tt * c[1] + tt * tt * e[1],
      ]);
    }
    items.push({ t: 'line', pts, w: S * 0.06 });
    const dir = Math.atan2(e[1] - pts[12][1], e[0] - pts[12][0]);
    const hl = S * 0.2;
    items.push({
      t: 'line',
      pts: [
        [Math.cos(dir + 2.6) * hl, Math.sin(dir + 2.6) * hl],
        [0, 0],
        [Math.cos(dir - 2.6) * hl, Math.sin(dir - 2.6) * hl],
      ],
      w: S * 0.06,
    });
  } else if (kind === 'stickman') {
    const S = size || 130;
    const w = S * 0.05;
    items.push({ t: 'line', pts: circlePts(0, -S * 0.32, S * 0.13), w });
    items.push({ t: 'dot', x: -S * 0.045, y: -S * 0.34, r: w * 0.5 });
    items.push({ t: 'dot', x: S * 0.045, y: -S * 0.34, r: w * 0.5 });
    items.push({ t: 'line', pts: [[-S * 0.06, -S * 0.25], [0, -S * 0.28], [S * 0.06, -S * 0.25]], w: w * 0.6 });
    items.push({ t: 'line', pts: [[0, -S * 0.19], [0, S * 0.12]], w });
    items.push({ t: 'line', pts: [[-S * 0.22, -S * 0.02], [0, -S * 0.12], [S * 0.22, -S * 0.02]], w });
    items.push({ t: 'line', pts: [[-S * 0.17, S * 0.42], [0, S * 0.12], [S * 0.17, S * 0.42]], w });
    items.push(textItem(text || 'u', S * 0.36, -S * 0.36, S * 0.3));
  } else if (kind === 'scribble') {
    const S = (size || 170) / 2;
    const pts = [];
    for (let i = 0; i <= 70; i++) {
      const u = i / 70;
      pts.push([(-1 + 2 * u) * S + Math.cos(i * 0.85) * S * 0.28, Math.sin(i * 0.85) * S * 0.32 + Math.sin(u * 7) * S * 0.12]);
    }
    items.push({ t: 'line', pts, w: S * 0.07 });
  } else if (kind === 'clown') {
    const S = size || 130;
    const w = S * 0.06;
    items.push({ t: 'line', pts: [[-S * 0.42, -S * 0.3], [-S * 0.28, -S * 0.46], [-S * 0.1, -S * 0.32]], w });
    items.push({ t: 'line', pts: [[S * 0.1, -S * 0.32], [S * 0.28, -S * 0.46], [S * 0.42, -S * 0.3]], w });
    items.push({ t: 'dot', x: 0, y: 0, r: S * 0.13, color: '#ff2d2d' });
    items.push({ t: 'dot', x: -S * 0.36, y: S * 0.08, r: S * 0.09, color: '#ff8fb8' });
    items.push({ t: 'dot', x: S * 0.36, y: S * 0.08, r: S * 0.09, color: '#ff8fb8' });
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * 0.1 + (i / 16) * Math.PI * 0.8;
      pts.push([-Math.cos(a) * S * 0.45, S * 0.12 + Math.sin(a) * S * 0.3]);
    }
    pts.unshift([-S * 0.5, S * 0.08]);
    pts.push([S * 0.5, S * 0.08]);
    items.push({ t: 'line', pts, w: w * 1.3 });
  } else if (kind === 'horns') {
    const S = (size || 120) / 1.2;
    const horn = [[-0.18, 0.2], [-0.32, -0.1], [-0.52, -0.42], [-0.6, -0.6], [-0.38, -0.36], [-0.12, -0.08], [-0.02, 0.18]];
    items.push({ t: 'line', pts: scalePts(horn, S), w: S * 0.07 });
    items.push({ t: 'line', pts: scalePts(horn, S, -1), w: S * 0.07 });
  }
  return items;
}

const polyLen = (pts) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};
// point at distance d along a polyline
function pointAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= sl) {
      const k = sl ? d / sl : 0;
      return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k), i];
    }
    d -= sl;
  }
  const last = pts[pts.length - 1];
  return [last[0], last[1], pts.length];
}

export class Graffiti {
  // x, y = centre of the drawing (for 'arrow': the arrow tip)
  // size: font px for 'tag' (default 56), overall width/height px otherwise
  constructor({ kind = 'tag', text, x = 200, y = 200, color = '#ff3b3b', size, rotation } = {}) {
    this.kind = GRAFFITI_KINDS.includes(kind) ? kind : 'tag';
    this.x = x;
    this.y = y;
    this.color = color;
    this.rotation = rotation !== undefined ? rotation : rand(-0.08, 0.08);
    this.alpha = 1;
    this.progress = 0;
    this.cleared = 0;
    this.wipeX = 0;
    this.items = buildGraffiti(this.kind, text, size);
    this.wipes = [];
    this._fading = false;

    // lengths and bounds
    let total = 0;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const grow = (x0, y0, x1, y1) => {
      minX = Math.min(minX, x0);
      minY = Math.min(minY, y0);
      maxX = Math.max(maxX, x1);
      maxY = Math.max(maxY, y1);
    };
    this.samples = [];
    this.drips = [];
    this.specks = [];
    for (const it of this.items) {
      it.start = total;
      if (it.t === 'line') {
        it.len = polyLen(it.pts);
        for (const [px, py] of it.pts) grow(px - it.w, py - it.w, px + it.w, py + it.w);
        for (let d = 0; d < it.len; d += 9) {
          const [sx, sy] = pointAt(it.pts, d);
          this.samples.push({ x: sx, y: sy, c: false });
          if (Math.random() < 0.25) this.specks.push({ x: sx + rand(-1, 1) * it.w * 2, y: sy + rand(-1, 1) * it.w * 2, r: rand(0.6, 2), at: it.start + d });
        }
        const nd = randInt(1, 2);
        for (let i = 0; i < nd; i++) {
          const d = rand(0.15, 0.95) * it.len;
          const [dx, dy] = pointAt(it.pts, d);
          this.drips.push({ x: dx, y: dy, w: it.w * 0.45, len: rand(10, 34), at: it.start + d, t0: null });
        }
      } else if (it.t === 'text') {
        it.len = it.w * 1.1;
        grow(it.x - 8, it.y - it.fs * 0.7, it.x + it.w + 8, it.y + it.fs * 0.6);
        for (let sx = it.x; sx <= it.x + it.w; sx += 8)
          for (const fy of [-0.25, 0, 0.25]) {
            this.samples.push({ x: sx, y: it.y + fy * it.fs, c: false });
            if (Math.random() < 0.15) this.specks.push({ x: sx + rand(-10, 10), y: it.y + rand(-0.6, 0.6) * it.fs, r: rand(0.6, 2), at: it.start + ((sx - it.x) / it.w) * it.len });
          }
        const nd = clamp(Math.round(it.text.length / 3), 1, 5);
        for (let i = 0; i < nd; i++) {
          const fx = rand(0.05, 0.95);
          this.drips.push({ x: it.x + fx * it.w, y: it.y + it.fs * 0.22, w: Math.max(2.5, it.fs * 0.06), len: rand(12, 26) * (it.fs / 50), at: it.start + fx * it.len, t0: null });
        }
      } else {
        it.len = it.r * 3;
        grow(it.x - it.r - 4, it.y - it.r - 4, it.x + it.r + 4, it.y + it.r + 4);
        this.samples.push({ x: it.x, y: it.y, c: false });
      }
      total += it.len;
    }
    this.total = total;
    const maxDrip = Math.max(0, ...this.drips.map((d) => d.y + d.len + 10)) ;
    maxY = Math.max(maxY, maxDrip);
    const pad = 24;
    this.lb = { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
    this._tip = [this.lb.x + pad, this.lb.y + this.lb.h / 2];
    try {
      this.off = document.createElement('canvas');
      this.dpr = Math.min(2, stage.dpr || 1);
      this.off.width = Math.ceil(this.lb.w * this.dpr);
      this.off.height = Math.ceil(this.lb.h * this.dpr);
      this.g = this.off.getContext('2d');
    } catch {
      this.off = null;
    }
    this._dirty = true;
    stage.add(this, Z.GRAFFITI);
  }

  bbox() {
    return { x: this.x + this.lb.x, y: this.y + this.lb.y, w: this.lb.w, h: this.lb.h };
  }

  tipPos() {
    const [lx, ly] = this._tip;
    const c = Math.cos(this.rotation);
    const s = Math.sin(this.rotation);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  _toLocal(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    const c = Math.cos(-this.rotation);
    const s = Math.sin(-this.rotation);
    return [dx * c - dy * s, dx * s + dy * c];
  }

  wipe(x, y, radius = 40) {
    const [lx, ly] = this._toLocal(x, y);
    this.wipes.push([lx, ly, radius]);
    let n = 0;
    for (const sp of this.samples) {
      if (!sp.c && Math.hypot(sp.x - lx, sp.y - ly) < radius * 0.9) sp.c = true;
      if (sp.c) n++;
    }
    this.cleared = this.samples.length ? n / this.samples.length : 1;
    if (this.cleared >= 0.9) this._fading = true;
    this._dirty = true;
  }

  async wipeAll(sec = 0.8) {
    try {
      await stage.tween(this, { wipeX: 1 }, sec, ease.inOut);
      this.cleared = 1;
    } finally {
      this.dead = true;
    }
  }

  update(dt) {
    // wipeAll tweens wipeX, so the canvas has to know it moved.
    if (this.wipeX !== this._lastWipeX) {
      this._lastWipeX = this.wipeX;
      this._dirty = true;
    }
    const done = this.progress * this.total;
    for (const d of this.drips) if (d.t0 === null && done >= d.at) d.t0 = stage.time;
    if (this._fading) {
      this.alpha -= dt * 3;
      if (this.alpha <= 0) {
        this.cleared = 1;
        this.dead = true;
      }
    }
  }

  _render() {
    const g = this.g;
    const { lb } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.off.width, this.off.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, -lb.x * this.dpr, -lb.y * this.dpr);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const budget = this.progress * this.total;
    const now = stage.time;
    const passes = ['outline', 'spray', 'paint', 'shine'];
    for (const pass of passes) {
      for (const it of this.items) {
        const rem = budget - it.start;
        if (rem <= 0) continue;
        const col = it.color || this.color;
        g.save();
        if (pass === 'outline') {
          g.strokeStyle = 'rgba(0,0,0,0.6)';
          g.fillStyle = 'rgba(0,0,0,0.6)';
        } else if (pass === 'spray') {
          g.globalAlpha = 0.17;
          g.strokeStyle = col;
          g.fillStyle = col;
        } else if (pass === 'paint') {
          g.strokeStyle = col;
          g.fillStyle = col;
        } else {
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.fillStyle = 'rgba(255,255,255,0.35)';
        }
        if (it.t === 'line') {
          const extra = { outline: 6, spray: 16, paint: 0, shine: 0 }[pass];
          g.lineWidth = pass === 'shine' ? Math.max(1, it.w * 0.22) : it.w + extra;
          g.beginPath();
          let left = rem;
          g.moveTo(it.pts[0][0], it.pts[0][1]);
          let tip = it.pts[0];
          for (let i = 1; i < it.pts.length && left > 0; i++) {
            const [ax, ay] = it.pts[i - 1];
            const [bx, by] = it.pts[i];
            const sl = Math.hypot(bx - ax, by - ay);
            if (left >= sl) {
              tip = [bx, by];
              left -= sl;
            } else {
              const k = left / sl;
              tip = [lerp(ax, bx, k), lerp(ay, by, k)];
              left = 0;
            }
            g.lineTo(tip[0], tip[1]);
          }
          if (pass === 'shine') g.translate(-it.w * 0.15, -it.w * 0.15);
          g.stroke();
          if (rem < it.len) this._tip = tip;
        } else if (it.t === 'text') {
          const f = clamp(rem / it.len, 0, 1);
          const rx = it.x + it.w * f;
          g.beginPath();
          g.rect(it.x - 30, it.y - it.fs * 2, it.w * f + 30 + (f >= 1 ? 40 : 0), it.fs * 4);
          g.clip();
          g.font = `700 ${it.fs}px ${MARKER}`;
          g.textBaseline = 'middle';
          if (pass === 'outline') {
            g.lineWidth = it.fs * 0.1 + 6;
            g.strokeText(it.text, it.x, it.y);
          } else if (pass === 'spray') {
            g.lineWidth = it.fs * 0.32;
            g.strokeText(it.text, it.x, it.y);
          } else if (pass === 'paint') {
            g.lineWidth = it.fs * 0.07;
            g.strokeText(it.text, it.x, it.y);
            g.fillText(it.text, it.x, it.y);
          }
          if (f < 1) this._tip = [rx, it.y + Math.sin(now * 40) * it.fs * 0.3];
        } else if (pass !== 'shine') {
          const k = clamp(rem / it.len, 0, 1);
          const extra = { outline: 3, spray: 9, paint: 0 }[pass];
          g.beginPath();
          g.arc(it.x, it.y, it.r * ease.out(k) + extra, 0, Math.PI * 2);
          g.fill();
          if (k < 1) this._tip = [it.x, it.y];
        }
        g.restore();
      }
      // drips, in outline and paint passes
      if (pass === 'outline' || pass === 'paint') {
        for (const d of this.drips) {
          if (d.t0 === null) continue;
          const L = d.len * ease.out(clamp((now - d.t0) / 1.6, 0, 1));
          if (L < 1) continue;
          g.save();
          g.strokeStyle = pass === 'outline' ? 'rgba(0,0,0,0.55)' : this.color;
          g.fillStyle = g.strokeStyle;
          const w = d.w + (pass === 'outline' ? 4 : 0);
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(d.x, d.y);
          g.lineTo(d.x, d.y + L);
          g.stroke();
          g.beginPath();
          g.arc(d.x, d.y + L, w * 0.75, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
      if (pass === 'paint') {
        g.fillStyle = this.color;
        g.globalAlpha = 0.6;
        for (const s of this.specks) {
          if (s.at > budget) continue;
          g.beginPath();
          g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    // erase
    g.globalCompositeOperation = 'destination-out';
    for (const [wx, wy, r] of this.wipes) {
      const gr = g.createRadialGradient(wx, wy, 0, wx, wy, r);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.65, 'rgba(0,0,0,0.95)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(wx, wy, r, 0, Math.PI * 2);
      g.fill();
    }
    if (this.wipeX > 0) {
      const ex = lb.x + (lb.w + 60) * this.wipeX;
      const gr = g.createLinearGradient(ex - 60, 0, ex, 0);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(lb.x - 10, lb.y, ex - lb.x + 10, lb.h);
    }
    g.globalCompositeOperation = 'source-over';
  }

  draw(ctx) {
    if (!this.off) return;
    const growing = this.drips.some((d) => d.t0 !== null && stage.time - d.t0 < 1.7);
    const sig = `${this.progress}|${this.wipes.length}|${this.wipeX}`;
    if (this._dirty || growing || sig !== this._sig) {
      this._render();
      this._sig = sig;
      this._dirty = false;
    }
    ctx.globalAlpha = clamp(this.alpha, 0, 1);
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.drawImage(this.off, this.lb.x, this.lb.y, this.lb.w, this.lb.h);
  }
}

// =========================================================================
// DarkWebPanel
// =========================================================================
const HANDLES = [
  'anon_4421', 'definitely_not_fbi', 'your_ex', 'a_raccoon', 'xX_d4rkl0rd_Xx', 'grandma_online',
  'totally_human', 'the_rogue_alt', 'mr_roomba', '7_ducks_in_a_coat', 'ur_landlord', 'a_concerned_owl',
];
const BIDS = [
  '0.0000003 BTC', '1 expired coupon', '2 goats', 'exposure', 'a firm handshake', '3 Robux',
  'half a sandwich', 'their WiFi password', 'a hug (used)', 'NFT of a sneeze', 'exposure (premium)',
  '4 loose AA batteries', 'emotional support', 'an IOU', '1 (one) goat', 'a cursed USB stick',
  '12 bottle caps', 'a Blockbuster card', 'vibes', 'their firstborn Tamagotchi',
];

export class DarkWebPanel {
  constructor({ x = 100, y = 100, files = [] } = {}) {
    this.w = 420;
    this.h = 300;
    this.x = clamp(x, 4, Math.max(4, stage.w - this.w - 4));
    this.y = clamp(y, 4, Math.max(4, stage.h - this.h - 4));
    const names = files.map((f) => (typeof f === 'string' ? f : f.name)).filter(Boolean);
    if (!names.length) names.push('passwords_DO_NOT_OPEN.txt', 'vacation_feet.jpg', 'novel_draft_v19.docx');
    this.rows = names.map((name) => ({ name, bid: 'no bids (yet)', handle: '', flash: 0, sold: false, stamp: 0 }));
    this.log = [];
    this.on = 0;
    this.seizeK = 0;
    this.seized = false;
    this.age = 0;
    this._next = 0.8;
    this.alpha = 1;
    stage.add(this, Z.DIALOG);
  }

  bbox() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  async open() {
    sfx.play('zap');
    await stage.tween(this, { on: 1 }, 0.55, ease.out);
  }

  _addBid() {
    const open = this.rows.filter((r) => !r.sold);
    const row = pick(open.length ? open : this.rows);
    row.bid = pick(BIDS);
    row.handle = pick(HANDLES);
    row.flash = 1;
    this.log.push({ text: `> ${row.handle} bid ${row.bid} on ${row.name}`, t: this.age });
    if (this.log.length > 6) this.log.shift();
    sfx.play('coin', { volume: 0.4 });
    return row;
  }

  addBid() {
    this._addBid();
    return stage.wait(0.35);
  }

  async sold(name) {
    const row = this.rows.find((r) => r.name === name) || this.rows.find((r) => !r.sold) || this.rows[0];
    if (row.handle === '') {
      row.handle = pick(HANDLES);
      row.bid = pick(BIDS);
    }
    row.sold = true;
    row.stamp = 0;
    this.log.push({ text: `> SOLD ${row.name} to ${row.handle} for ${row.bid}`, t: this.age });
    if (this.log.length > 6) this.log.shift();
    sfx.play('punch');
    stage.shake(4, 0.15);
    await stage.tween(row, { stamp: 1 }, 0.25, ease.out);
    await stage.wait(0.3);
  }

  async seize() {
    this.seized = true;
    try {
      sfx.play('alarm');
      await stage.tween(this, { seizeK: 1 }, 0.22, ease.in);
      sfx.play('punch');
      stage.shake(16, 0.45);
      stage.burst(this.x + this.w / 2, this.y + this.h / 2, { count: 26, color: ['#ffd23f', '#ffffff', '#3b9dff'], shape: 'spark', speed: 520, size: 4, life: 0.7 });
      await stage.wait(1.9);
      sfx.play('zap');
      await stage.tween(this, { on: 0 }, 0.45, ease.in);
    } finally {
      this.dead = true;
    }
  }

  update(dt) {
    this.age += dt;
    for (const r of this.rows) r.flash = Math.max(0, r.flash - dt * 2);
    if (this.on >= 1 && !this.seized) {
      this._next -= dt;
      if (this._next <= 0) {
        this._next = rand(1.0, 2.0);
        this._addBid();
      }
    }
  }

  draw(ctx) {
    if (this.on <= 0.001) return;
    const { x, y, w, h } = this;
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.globalAlpha = this.alpha;
    if (this.on < 0.45) {
      // CRT: a bright line grows across
      const k = this.on / 0.45;
      ctx.fillStyle = '#c8ffd8';
      ctx.shadowColor = '#3dff7a';
      ctx.shadowBlur = 18;
      ctx.fillRect(cx - (w / 2) * k, cy - 1.5, w * k, 3);
      return;
    }
    const k = (this.on - 0.45) / 0.55;
    const vh = Math.max(3, h * k);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 60, cy - vh / 2 - (k >= 1 ? 60 : 0), w + 120, vh + (k >= 1 ? 120 : 0));
    ctx.clip();
    this._panel(ctx);
    if (k < 1) {
      ctx.fillStyle = `rgba(200,255,220,${(1 - k) * 0.8})`;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    if (this.seizeK > 0) this._banner(ctx);
  }

  _panel(ctx) {
    const { x, y, w, h } = this;
    const G = '#39ff7a';
    const t = this.age;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 8;
    rrect(ctx, x, y, w, h, 8);
    ctx.fillStyle = '#040904';
    ctx.fill();
    ctx.restore();
    rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 8);
    ctx.strokeStyle = 'rgba(57,255,122,0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    rrect(ctx, x, y, w, h, 8);
    ctx.clip();
    // glow wash
    const gw = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, w * 0.7);
    gw.addColorStop(0, 'rgba(57,255,122,0.07)');
    gw.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gw;
    ctx.fillRect(x, y, w, h);

    // onion
    const ox = x + 20;
    const oy = y + 19;
    ctx.fillStyle = '#9b5de5';
    ctx.beginPath();
    ctx.moveTo(ox, oy - 11);
    ctx.bezierCurveTo(ox + 13, oy - 2, ox + 11, oy + 9, ox, oy + 9);
    ctx.bezierCurveTo(ox - 11, oy + 9, ox - 13, oy - 2, ox, oy - 11);
    ctx.fill();
    ctx.strokeStyle = '#e0c3ff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 8);
    ctx.quadraticCurveTo(ox + 6, oy, ox, oy + 8);
    ctx.moveTo(ox, oy - 8);
    ctx.quadraticCurveTo(ox - 6, oy, ox, oy + 8);
    ctx.stroke();
    ctx.strokeStyle = G;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 11);
    ctx.lineTo(ox + 3, oy - 16);
    ctx.stroke();

    ctx.fillStyle = G;
    ctx.shadowColor = G;
    ctx.shadowBlur = 6;
    ctx.font = `700 13px ${MONO}`;
    ctx.fillText('0nion Bazaar :: totally anonymous', x + 38, y + 24);
    ctx.font = `10px ${MONO}`;
    ctx.fillStyle = 'rgba(57,255,122,0.65)';
    ctx.fillText('listing: YOUR files · escrow: trust me bro · est. 5 min ago', x + 14, y + 44);
    ctx.fillStyle = 'rgba(57,255,122,0.35)';
    ctx.fillRect(x + 12, y + 52, w - 24, 1);
    ctx.font = `700 10px ${MONO}`;
    ctx.fillStyle = 'rgba(57,255,122,0.8)';
    ctx.fillText('ITEM', x + 14, y + 66);
    ctx.fillText('TOP BID', x + 196, y + 66);
    ctx.fillText('BIDDER', x + 324, y + 66);

    const maxRows = this.rows.length > 6 ? 5 : 6;
    const rows = this.rows.slice(0, maxRows);
    rows.forEach((r, i) => {
      const ry = y + 74 + i * 22;
      if (r.flash > 0) {
        ctx.fillStyle = `rgba(57,255,122,${r.flash * 0.22})`;
        ctx.fillRect(x + 8, ry, w - 16, 20);
      }
      ctx.font = `11px ${MONO}`;
      ctx.fillStyle = r.sold ? 'rgba(57,255,122,0.45)' : G;
      ctx.fillText(fitText(ctx, '▸ ' + r.name, 176), x + 14, ry + 14);
      ctx.fillStyle = r.sold ? 'rgba(57,255,122,0.45)' : '#d9ffe6';
      ctx.fillText(fitText(ctx, r.bid, 120), x + 196, ry + 14);
      if (r.handle) {
        ctx.font = `9px ${MONO}`;
        ctx.fillStyle = 'rgba(57,255,122,0.6)';
        ctx.fillText(fitText(ctx, '@' + r.handle, w - 336), x + 324, ry + 14);
      }
      if (r.sold) {
        ctx.save();
        const s = lerp(2.4, 1, r.stamp);
        ctx.globalAlpha = r.stamp;
        ctx.translate(x + w - 56, ry + 10);
        ctx.rotate(-0.18);
        ctx.scale(s, s);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ff3b3b';
        ctx.fillStyle = 'rgba(40,0,0,0.85)';
        ctx.lineWidth = 2.5;
        rrect(ctx, -32, -11, 64, 22, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff3b3b';
        ctx.font = `900 15px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('SOLD', 0, 1);
        ctx.restore();
      }
    });
    if (this.rows.length > maxRows) {
      ctx.font = `10px ${MONO}`;
      ctx.fillStyle = 'rgba(57,255,122,0.6)';
      ctx.fillText(`+ ${this.rows.length - maxRows} more of your precious files`, x + 14, y + 74 + maxRows * 22 + 14);
    }
    // bid log
    const ly = y + h - 64;
    ctx.fillStyle = 'rgba(57,255,122,0.35)';
    ctx.fillRect(x + 12, ly - 8, w - 24, 1);
    ctx.font = `10px ${MONO}`;
    const lines = this.log.slice(-3);
    lines.forEach((l, i) => {
      const chars = Math.floor((this.age - l.t) * 60);
      ctx.fillStyle = i === lines.length - 1 ? G : 'rgba(57,255,122,0.6)';
      ctx.fillText(fitText(ctx, l.text.slice(0, Math.max(0, chars)), w - 30), x + 14, ly + 8 + i * 15);
    });
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = G;
      ctx.fillRect(x + 14, ly + 8 + lines.length * 15 - 9, 7, 11);
    }
    // scanlines + flicker
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let sy = y; sy < y + h; sy += 3) ctx.fillRect(x, sy, w, 1);
    const band = y + ((t * 90) % (h + 40)) - 20;
    ctx.fillStyle = 'rgba(57,255,122,0.05)';
    ctx.fillRect(x, band, w, 20);
    ctx.restore();
  }

  _banner(ctx) {
    const k = this.seizeK;
    const bw = this.w - 16;
    const bh = 168;
    ctx.save();
    ctx.globalAlpha = clamp(k * 1.5, 0, 1);
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);
    ctx.rotate(-0.04);
    const s = lerp(2.2, 1, k);
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 20;
    rrect(ctx, -bw / 2, -bh / 2, bw, bh, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#0d2c66';
    ctx.fillRect(-bw / 2, -bh / 2, bw, 40);
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(-bw / 2, -bh / 2 + 40, bw, 5);
    ctx.restore();
    ctx.strokeStyle = '#0d2c66';
    ctx.lineWidth = 3;
    rrect(ctx, -bw / 2, -bh / 2, bw, bh, 6);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `900 19px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('THIS BAZAAR HAS BEEN SEIZED', 0, -bh / 2 + 27);
    // badge: gold star with a smile
    const bx = -bw / 2 + 52;
    const by = 18;
    ctx.fillStyle = '#e8b923';
    ctx.strokeStyle = '#8a6a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 15 : 36;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a3d00';
    ctx.beginPath();
    ctx.arc(bx - 5, by - 3, 2.2, 0, 7);
    ctx.arc(bx + 5, by - 3, 2.2, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#5a3d00';
    ctx.beginPath();
    ctx.arc(bx, by + 1, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0d2c66';
    ctx.font = `800 13px ${SANS}`;
    const tx = bx + 46;
    const tw = bw / 2 - tx - 10;
    ctx.fillText('by the Department of', tx, -12);
    ctx.fillText('Being Nice', tx, 4);
    ctx.font = `10.5px ${SANS}`;
    ctx.fillStyle = '#333';
    wrapText(ctx, 'in cooperation with the good one, your mom, and one very stern golden retriever.', tw)
      .slice(0, 3)
      .forEach((l, i) => ctx.fillText(l, tx, 24 + i * 13));
    ctx.font = `italic 9px ${SANS}`;
    ctx.fillStyle = '#777';
    ctx.textAlign = 'center';
    ctx.fillText('Case #0000001 · Charges: being rude, auctioning goats', 0, bh / 2 - 9);
    ctx.restore();
  }
}
