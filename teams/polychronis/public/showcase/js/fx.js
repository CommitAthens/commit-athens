// The particle canvas, drawn in front of the scenery and behind the content:
// bubbles and confetti → hearts, petals and rice → fireflies → sky lanterns.
// Also the cursor trail.
(() => {
  const { U } = PC;
  let cv, g, W = 1, H = 1, dpr = 1, parts = [];
  const PASTEL = ["#ffd1e8", "#bfe3ff", "#fff1a8", "#c9f2d6", "#e5d4ff"];

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }

  function heart(s) {
    g.beginPath(); g.moveTo(0, s * 0.35);
    g.bezierCurveTo(-s * 1.1, -s * 0.45, -s * 0.55, -s * 1.25, 0, -s * 0.5);
    g.bezierCurveTo(s * 0.55, -s * 1.25, s * 1.1, -s * 0.45, 0, s * 0.35);
    g.fill();
  }
  function star4(s) {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.32 : s, a = (i * Math.PI) / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  }

  function spawn(k, o = {}) {
    const z = o.z ?? U.rand(0.4, 1.3);
    const q = { k, z, x: o.x ?? U.rand(0, W), y: o.y, a: U.rand(0, 6.28), rot: U.rand(0, 6.28), vr: U.rand(-0.04, 0.04), life: 0, max: o.max || Infinity, trail: !!o.trail };
    switch (k) {
      case "bubble": q.y ??= H + 30; q.vy = -U.rand(0.3, 0.9) * z; q.s = U.rand(6, 20) * z; q.c = U.pick(PASTEL); break;
      case "confetti": q.y ??= -20; q.vy = U.rand(0.6, 1.6) * z; q.s = U.rand(5, 10); q.c = U.pick(["#ff8fb8", "#6cb8ff", "#ffd166", "#7bd389", "#b49cff"]); break;
      case "heart": q.y ??= H + 30; q.vy = -U.rand(0.4, 1) * z; q.s = U.rand(7, 15) * z; q.c = U.pick(["#ff3d7f", "#ff8fb1", "#ffb3c7"]); break;
      case "petal": q.y ??= -20; q.vy = U.rand(0.5, 1.2) * z; q.s = U.rand(5, 11) * z; q.c = U.pick(["#ffe1ea", "#ffd0dc", "#ffffff"]); break;
      case "rice": q.y ??= -20; q.vy = U.rand(1, 2.2) * z; q.s = U.rand(2, 3.5); q.c = "#fffdf5"; break;
      case "fly": q.y ??= U.rand(H * 0.35, H); q.vy = -U.rand(0.02, 0.2); q.s = U.rand(1.4, 3); q.c = "#ffe9a3"; break;
      case "lantern": q.y ??= H + 40; q.vy = -U.rand(0.3, 0.75) * z; q.s = U.rand(10, 20) * z; break;
      case "spark": q.vx = U.rand(-1, 1); q.vy = U.rand(-0.8, 0.6); q.s = U.rand(3, 7); q.c = o.c; q.sub = o.sub; break;
    }
    parts.push(q);
    return q;
  }

  function burst(n, x) {
    for (let i = 0; i < n; i++) spawn("lantern", { x: x != null ? x + U.rand(-140, 140) : U.rand(0, W), y: H + U.rand(20, 220), z: U.rand(0.7, 1.4) });
  }

  function trail(x, y, w) {
    const sub = w.night > 0.5 ? "fly" : w.dusk > 0.5 ? "heart" : "star";
    const c = sub === "heart" ? U.pick(["#ff3d7f", "#ff8fb1"]) : sub === "fly" ? "#ffe9a3" : U.pick([...PASTEL, "#ffffff"]);
    spawn("spark", { x, y, trail: true, max: 45, sub, c });
  }

  function drawOne(q) {
    const fade = q.max < Infinity ? 1 - q.life / q.max : 1;
    switch (q.k) {
      case "bubble":
        g.fillStyle = q.c; g.globalAlpha = 0.25; g.beginPath(); g.arc(0, 0, q.s, 0, 6.283); g.fill();
        g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.globalAlpha = 0.8; g.stroke();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(-q.s * 0.3, -q.s * 0.3, q.s * 0.18, 0, 6.283); g.fill(); break;
      case "confetti": g.rotate(q.rot); g.globalAlpha = 0.9; g.fillStyle = q.c; g.fillRect(-q.s / 2, -q.s / 4, q.s, (q.s / 2) * Math.abs(Math.sin(q.a * 3))); break;
      case "heart": g.rotate(Math.sin(q.a) * 0.3); g.globalAlpha = 0.85; g.fillStyle = q.c; heart(q.s); break;
      case "petal": g.rotate(q.rot); g.globalAlpha = 0.85; g.fillStyle = q.c; g.beginPath(); g.ellipse(0, 0, q.s, q.s * 0.45, 0, 0, 6.283); g.fill(); break;
      case "rice": g.rotate(q.rot); g.globalAlpha = 0.9; g.fillStyle = q.c; g.beginPath(); g.ellipse(0, 0, q.s, q.s * 0.45, 0, 0, 6.283); g.fill(); break;
      case "fly": {
        const tw = 0.5 + 0.5 * Math.sin(q.life * 0.05 + q.a);
        g.globalAlpha = 0.3 + 0.7 * tw; g.shadowColor = "#ffe9a3"; g.shadowBlur = 14; g.fillStyle = q.c;
        g.beginPath(); g.arc(0, 0, q.s, 0, 6.283); g.fill(); break;
      }
      case "lantern": {
        const s = q.s, fl = 0.85 + 0.15 * Math.sin(q.life * 0.15 + q.a);
        g.globalCompositeOperation = "lighter";
        const gr = g.createRadialGradient(0, s * 0.2, 0, 0, s * 0.2, s * 3.4);
        gr.addColorStop(0, `rgba(255,190,100,${0.5 * fl})`); gr.addColorStop(1, "rgba(255,150,60,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(0, s * 0.2, s * 3.4, 0, 6.283); g.fill();
        g.globalCompositeOperation = "source-over";
        g.rotate(Math.sin(q.a) * 0.08);
        const body = g.createLinearGradient(0, -s, 0, s);
        body.addColorStop(0, "#ffe9b0"); body.addColorStop(1, "#ff9a4a");
        g.fillStyle = body; g.globalAlpha = 0.96;
        g.beginPath(); g.moveTo(-s * 0.55, -s * 0.8); g.lineTo(s * 0.55, -s * 0.8); g.lineTo(s * 0.42, s * 0.7); g.lineTo(-s * 0.42, s * 0.7); g.closePath(); g.fill();
        g.fillStyle = `rgba(255,250,220,${fl})`; g.beginPath(); g.ellipse(0, s * 0.55, s * 0.14, s * 0.22, 0, 0, 6.283); g.fill();
        break;
      }
      case "spark":
        g.globalAlpha = fade; g.fillStyle = q.c;
        if (q.sub === "heart") { g.rotate(q.vx * 0.3); heart(q.s * 0.9); }
        else if (q.sub === "fly") { g.shadowColor = q.c; g.shadowBlur = 12; g.beginPath(); g.arc(0, 0, q.s * 0.45, 0, 6.283); g.fill(); }
        else { g.rotate(q.life * 0.08); star4(q.s); }
        break;
    }
  }

  function draw(S) {
    const { w, vel, respect } = S;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);

    let ambient = 0;
    for (const q of parts) if (!q.trail) ambient++;
    const target = respect ? 24 : 62;
    if (ambient < target && Math.random() < 0.45) {
      const sum = w.day + w.love + w.night + w.fin * 1.6, r = Math.random() * sum;
      let k;
      if (r < w.day) k = Math.random() < 0.6 ? "bubble" : "confetti";
      else if (r < w.day + w.love) k = U.pick(["heart", "heart", "petal", "rice"]);
      else if (r < w.day + w.love + w.night) k = "fly";
      else k = "lantern";
      if (!(respect && (k === "confetti" || k === "rice"))) spawn(k);
    }

    for (const q of parts) {
      q.life++; q.a += 0.012; q.rot += q.vr;
      if (q.k === "spark") { q.x += q.vx; q.y += q.vy; q.vy += 0.02; }
      else { q.y += q.vy * 1.4 - vel * q.z * 0.45; q.x += Math.sin(q.a) * 0.5 * q.z; }
      g.save(); g.translate(q.x, q.y); drawOne(q); g.restore();
    }
    parts = parts.filter((q) => q.life < q.max && q.y > -90 && q.y < H + 260 && q.x > -60 && q.x < W + 60);
    g.globalAlpha = 1;
  }

  PC.fx = { init(c) { cv = c; g = c.getContext("2d"); resize(); }, resize, draw, burst, trail };
})();
