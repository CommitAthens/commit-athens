// The sky canvas, drawn behind the scenery: sun → sunset → moon, clouds, birds,
// stars, shooting stars, the night sea with moon glitter, and an aurora at the end.
(() => {
  const { U } = PC;
  let cv, g, W = 1, H = 1, dpr = 1;
  const SEA_Y = 1 - 0.46 * (1 - 170 / 300); // horizon line of the far scenery layer

  const clouds = Array.from({ length: 11 }, () => ({ x: Math.random() * 2400, y: 0.05 + Math.random() * 0.36, s: 0.6 + Math.random() * 1.1, d: 0.2 + Math.random() * 0.8 }));
  const birds = Array.from({ length: 7 }, () => ({ off: Math.random() * 3000, y: 0.12 + Math.random() * 0.3, s: 0.6 + Math.random() * 0.6, ph: Math.random() * 6 }));
  const stars = Array.from({ length: 200 }, () => ({ x: Math.random(), y: Math.random() * 0.8, r: 0.3 + Math.random() * 1.5, ph: Math.random() * 6.28 }));
  let shooting = [];

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }

  function cloud(x, y, s, col, a) {
    g.globalAlpha = a; g.fillStyle = col; g.beginPath();
    for (const [dx, dy, r] of [[0, 0, 26], [24, -12, 30], [52, -4, 26], [74, 4, 18], [-22, 6, 18], [30, 8, 24]]) {
      g.moveTo(x + dx * s + r * s, y + dy * s);
      g.arc(x + dx * s, y + dy * s, r * s, 0, 6.283);
    }
    g.fill();
  }

  function draw(S) {
    const { p, t, w } = S;
    const night = w.night, dusk = w.dusk, fin = w.fin;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    // aurora ribbons in the epilogue
    if (fin > 0.01) {
      g.globalCompositeOperation = "lighter";
      [["110,240,200", 0], ["180,156,255", 1], ["255,201,107", 2]].forEach(([c, k]) => {
        const base = H * (0.12 + 0.07 * k);
        const grd = g.createLinearGradient(0, base - 60, 0, base + 160);
        grd.addColorStop(0, `rgba(${c},0)`);
        grd.addColorStop(0.35, `rgba(${c},${0.24 * fin})`);
        grd.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = grd; g.beginPath(); g.moveTo(0, base + 160);
        for (let x = 0; x <= W; x += 24) g.lineTo(x, base + Math.sin(x * 0.004 + t * 0.00035 * (k + 1) + k) * 46 + Math.sin(x * 0.011 + t * 0.0006) * 14);
        g.lineTo(W, base + 160); g.closePath(); g.fill();
      });
      g.globalCompositeOperation = "source-over";
    }

    // stars
    if (night > 0.01) {
      g.fillStyle = "#fff";
      for (const s of stars) {
        g.globalAlpha = night * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.0018 + s.ph)));
        g.beginPath(); g.arc(s.x * W, s.y * H - p * 40 * s.r, s.r, 0, 6.283); g.fill();
      }
    }

    // shooting stars
    if (night > 0.5 && Math.random() < 0.01) shooting.push({ x: W * (0.2 + Math.random() * 0.8), y: H * Math.random() * 0.35, vx: -(7 + Math.random() * 6), vy: 3 + Math.random() * 2, l: 1 });
    shooting = shooting.filter((s) => s.l > 0);
    for (const s of shooting) {
      s.x += s.vx; s.y += s.vy; s.l -= 0.02;
      const grd = g.createLinearGradient(s.x, s.y, s.x - s.vx * 12, s.y - s.vy * 12);
      grd.addColorStop(0, `rgba(255,255,255,${s.l * night})`); grd.addColorStop(1, "rgba(255,255,255,0)");
      g.globalAlpha = 1; g.strokeStyle = grd; g.lineWidth = 2;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 12, s.y - s.vy * 12); g.stroke();
    }

    // sun → sunset → moon, travelling on an arc
    const ox = W * (0.12 + 0.72 * p), oy = H * (0.58 - 0.44 * Math.sin(Math.PI * p));
    const col = U.mix(U.mix("#ffd34e", "#ff8a3d", dusk), "#f4f0ff", night);
    const R = (46 + 22 * dusk) * (1 - night) + 40 * night;
    const glow = g.createRadialGradient(ox, oy, R * 0.6, ox, oy, R * 4.2);
    glow.addColorStop(0, U.rgb(col, 0.55 - 0.2 * night)); glow.addColorStop(1, U.rgb(col, 0));
    g.globalAlpha = 1; g.fillStyle = glow; g.beginPath(); g.arc(ox, oy, R * 4.2, 0, 6.283); g.fill();
    const rays = (1 - night) * (1 - dusk * 0.6);
    if (rays > 0.02) {
      g.save(); g.translate(ox, oy); g.rotate(t * 0.0002); g.fillStyle = U.rgb(col, 0.35 * rays);
      for (let k = 0; k < 14; k++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(R * 1.2, -4); g.lineTo(R * 1.85, 0); g.lineTo(R * 1.2, 4); g.fill(); }
      g.restore();
    }
    g.fillStyle = U.rgb(col); g.beginPath(); g.arc(ox, oy, R, 0, 6.283); g.fill();
    if (night > 0.05) {
      g.fillStyle = `rgba(120,110,170,${0.28 * night})`;
      for (const [dx, dy, r] of [[-0.3, -0.25, 0.2], [0.25, 0.2, 0.26], [0.1, -0.45, 0.12], [-0.35, 0.35, 0.1]]) { g.beginPath(); g.arc(ox + dx * R, oy + dy * R, r * R, 0, 6.283); g.fill(); }
    }

    // clouds (in front of the sun, gone at night)
    const ca = (1 - night) * 0.92;
    if (ca > 0.02) {
      const ccol = U.rgb(U.mix("#ffffff", "#ffd2c2", dusk));
      const span = W + 500;
      for (const c of clouds) {
        const x = ((((c.x - p * 900 * c.d + t * 0.012 * c.d) % span) + span) % span) - 250;
        cloud(x, c.y * H, c.s, ccol, ca * (0.55 + 0.45 * c.d));
      }
    }

    // birds in the daytime
    const ba = w.day * (1 - night) * 0.75;
    if (ba > 0.02) {
      g.globalAlpha = ba; g.strokeStyle = "#3a4a6a"; g.lineWidth = 2; g.lineCap = "round";
      for (const b of birds) {
        const x = ((t * 0.05 * b.s + b.off) % (W + 300)) - 150, y = b.y * H + Math.sin(t * 0.001 + b.ph) * 12;
        const flap = Math.sin(t * 0.012 / b.s + b.ph) * 6 * b.s;
        g.beginPath(); g.moveTo(x - 10 * b.s, y - flap); g.quadraticCurveTo(x - 4 * b.s, y - 2, x, y); g.quadraticCurveTo(x + 4 * b.s, y - 2, x + 10 * b.s, y - flap); g.stroke();
      }
    }

    // the night sea, with a glittering path under the moon
    if (night > 0.01) {
      const sy = H * SEA_Y;
      const sea = g.createLinearGradient(0, sy, 0, H);
      sea.addColorStop(0, "#36307a"); sea.addColorStop(1, "#0b0a20");
      g.globalAlpha = night; g.fillStyle = sea; g.fillRect(0, sy, W, H - sy);
      g.fillStyle = "#fff4d6";
      for (let k = 0; k < 46; k++) {
        const f = k / 46, yy = sy + 2 + Math.pow(f, 1.2) * H * 0.12, spread = 6 + (yy - sy) * 1.6;
        const xx = ox + Math.sin(k * 12.9898 + t * 0.0015) * spread;
        g.globalAlpha = night * (0.25 + 0.55 * Math.abs(Math.sin(t * 0.003 + k)));
        g.fillRect(xx, yy, 8 + spread * 0.35, 1.6);
      }
    }
    g.globalAlpha = 1;
  }

  PC.sky = { init(c) { cv = c; g = c.getContext("2d"); resize(); }, resize, draw };
})();
