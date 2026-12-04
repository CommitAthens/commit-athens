// Parallax landscapes: a Cycladic island (Hatch), a golden-hour wedding (Match),
// and a moonlit coast with cypresses (Dispatch). Each set has three depth layers.
(() => {
  const { U } = PC;
  let sets = [], layers = [], lights;

  const waveFn = (base, amp, f, ph) => (x) =>
    base + amp * Math.sin(x * f + ph) + amp * 0.4 * Math.sin(x * f * 2.7 + ph * 1.3);

  function ground(W, H, fy, fill) {
    let d = `M0 ${H} L0 ${fy(0).toFixed(1)}`;
    for (let x = 0; x <= W; x += 20) d += ` L${x} ${fy(x).toFixed(1)}`;
    return `<path d="${d} L${W} ${H} Z" fill="${fill}"/>`;
  }

  const layer = (W, H, vh, depth, inner) =>
    `<svg class="layer" data-depth="${depth}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMax meet" style="height:${vh}vh;aspect-ratio:${W}/${H}">${inner}</svg>`;

  /* ---------- props ---------- */
  function house(x, y, w, h, r) {
    const blue = ["#2f6fd6", "#3b8be8", "#1f5bb5"][Math.floor(r() * 3)];
    let s = `<rect x="${x}" y="${y - h}" width="${w}" height="${h + 8}" fill="#fff"/>`;
    s += `<rect x="${x + w * 0.72}" y="${y - h}" width="${w * 0.28}" height="${h + 8}" fill="#e3eaf4"/>`;
    if (r() < 0.75) s += `<rect x="${x + w * 0.18}" y="${y - h * 0.55}" width="${w * 0.2}" height="${h * 0.55}" rx="${w * 0.1}" fill="${blue}"/>`;
    s += `<rect x="${x + w * 0.48}" y="${y - h * 0.8}" width="${w * 0.15}" height="${w * 0.15}" fill="${blue}"/>`;
    if (r() < 0.35) s += `<rect x="${x - 2}" y="${y - h - 4}" width="${w + 4}" height="5" fill="#f4f7fb"/>`;
    if (r() < 0.2) s += `<circle cx="${x + w * 0.85}" cy="${y - h - 2}" r="${w * 0.18}" fill="#e85d9a" opacity=".9"/>`;
    return s;
  }

  function chapel(x, y, s, night) {
    const wall = night ? "#d8d2f0" : "#fff", dome = night ? "#3b3f8f" : "#2f6fd6", win = night ? "#ffcf7a" : "#2f6fd6";
    return `<g>
      <rect x="${x}" y="${y - s}" width="${s * 1.2}" height="${s + 8}" fill="${wall}"/>
      <path d="M${x + s * 0.1} ${y - s} A${s * 0.5} ${s * 0.5} 0 0 1 ${x + s * 1.1} ${y - s}Z" fill="${dome}"/>
      <path d="M${x + s * 0.6} ${y - s * 1.5} v-${s * 0.32} M${x + s * 0.5} ${y - s * 1.72} h${s * 0.2}" stroke="${dome}" stroke-width="${s * 0.06}" stroke-linecap="round"/>
      <rect x="${x + s * 0.5}" y="${y - s * 0.5}" width="${s * 0.2}" height="${s * 0.5}" rx="${s * 0.1}" fill="${win}" ${night ? 'class="flicker"' : ""}/>
      <rect x="${x + s * 1.2}" y="${y - s * 1.35}" width="${s * 0.36}" height="${s * 1.35 + 8}" fill="${wall}"/>
      <path d="M${x + s * 1.26} ${y - s * 1.05} a${s * 0.12} ${s * 0.12} 0 0 1 ${s * 0.24} 0 v${s * 0.22} h-${s * 0.24}z" fill="${win}" ${night ? 'class="flicker"' : ""}/>
    </g>`;
  }

  function windmill(x, y, s, r) {
    const hx = x, hy = y - s * 1.05;
    const sails = [0, 60, 120, 180, 240, 300].map((a) =>
      `<g transform="rotate(${a} ${hx} ${hy})"><line x1="${hx}" y1="${hy}" x2="${hx}" y2="${hy - s * 0.8}" stroke="#7a5230" stroke-width="${s * 0.03}"/>
       <path d="M${hx} ${hy - s * 0.25} l${s * 0.2} ${-s * 0.05} l0 ${-s * 0.45} l${-s * 0.2} ${-s * 0.05}Z" fill="#fdfaf2" stroke="#d9cfbd"/></g>`
    ).join("");
    return `<g>
      <path d="M${x - s * 0.36} ${y + 6} L${x - s * 0.28} ${y - s} L${x + s * 0.28} ${y - s} L${x + s * 0.36} ${y + 6}Z" fill="#fff"/>
      <path d="M${x - s * 0.33} ${y - s} Q${x} ${y - s * 1.45} ${x + s * 0.33} ${y - s}Z" fill="#a0522d"/>
      <rect x="${x - s * 0.07}" y="${y - s * 0.36}" width="${s * 0.14}" height="${s * 0.36}" rx="${s * 0.07}" fill="#2f6fd6"/>
      <g class="spin" style="transform-origin:${hx}px ${hy}px;animation-duration:${7 + r() * 5}s">${sails}<circle cx="${hx}" cy="${hy}" r="${s * 0.06}" fill="#5a3b20"/></g>
    </g>`;
  }

  function olive(x, y, s) {
    const blobs = [[0, -0.85, 0.36], [-0.32, -0.72, 0.28], [0.32, -0.74, 0.3], [-0.12, -1.04, 0.27], [0.2, -1.0, 0.25], [0.05, -0.62, 0.24]];
    return `<g><path d="M${x} ${y + 6} C${x - s * 0.12} ${y - s * 0.3} ${x + s * 0.16} ${y - s * 0.45} ${x + s * 0.02} ${y - s * 0.72}" stroke="#7b5b3a" stroke-width="${s * 0.09}" fill="none" stroke-linecap="round"/>
      ${blobs.map(([dx, dy, rr], k) => `<circle cx="${x + dx * s}" cy="${y + dy * s}" r="${rr * s}" fill="${["#93b08e", "#7f9f7c", "#a4c19f"][k % 3]}"/>`).join("")}</g>`;
  }

  function cypress(x, y, h, col) {
    const w = h * 0.15;
    return `<path d="M${x} ${y + 6} C${x - w} ${y - h * 0.25} ${x - w * 0.8} ${y - h * 0.75} ${x} ${y - h} C${x + w * 0.8} ${y - h * 0.75} ${x + w} ${y - h * 0.25} ${x} ${y + 6}Z" fill="${col}"/>`;
  }

  function arch(x, y, s, r) {
    const cx = x + s * 0.5, cy = y - s * 0.8, rr = s * 0.5;
    let f = "";
    for (let k = 0; k < 15; k++) {
      const a = Math.PI * (k / 14);
      f += `<circle cx="${cx - Math.cos(a) * rr}" cy="${cy - Math.sin(a) * rr}" r="${s * 0.075}" fill="${k % 2 ? "#ff6f9c" : "#fff0f5"}"/>`;
    }
    for (const side of [0, 1]) for (let k = 0; k < 5; k++)
      f += `<circle cx="${x + side * s + (r() - 0.5) * 8}" cy="${y - s * 0.1 - k * s * 0.15}" r="${s * 0.06}" fill="${k % 2 ? "#ff9ec4" : "#ffe1ea"}"/>`;
    return `<g><path d="M${x} ${y + 6} V${cy} A${rr} ${rr} 0 0 1 ${x + s} ${cy} V${y + 6}" fill="none" stroke="#fff" stroke-width="${s * 0.08}" stroke-linecap="round"/>${f}</g>`;
  }

  function balloon(x, y, s, col, r) {
    return `<g class="balloon" style="animation-delay:${(-r() * 3).toFixed(2)}s">
      <path d="M${x} ${y} q${-s * 0.15} ${s * 0.6} ${s * 0.05} ${s * 1.3}" stroke="#fff" stroke-width="1.5" fill="none"/>
      <path transform="translate(${x} ${y}) scale(${s / 40})" d="M0 0 C-20 -14 -22 -34 -10 -38 C-4 -40 0 -34 0 -30 C0 -34 4 -40 10 -38 C22 -34 20 -14 0 0Z" fill="${col}"/>
      <ellipse cx="${x - s * 0.18}" cy="${y - s * 0.7}" rx="${s * 0.06}" ry="${s * 0.12}" fill="#fff" opacity=".6"/></g>`;
  }

  function tent(x, y, s) {
    return `<g><path d="M${x} ${y + 6} L${x} ${y - s * 0.45} L${x + s * 0.5} ${y - s * 0.85} L${x + s} ${y - s * 0.45} L${x + s} ${y + 6}Z" fill="#fff"/>
      <path d="M${x + s * 0.5} ${y - s * 0.85} L${x + s * 0.5} ${y + 6}" stroke="#f3d0dc" stroke-width="3"/>
      <path d="M${x} ${y - s * 0.45} Q${x + s * 0.25} ${y - s * 0.3} ${x + s * 0.5} ${y - s * 0.45} Q${x + s * 0.75} ${y - s * 0.3} ${x + s} ${y - s * 0.45}" stroke="#ffb3c7" stroke-width="4" fill="none"/></g>`;
  }

  function roseBush(x, y, s, r) {
    let g = "";
    for (let k = 0; k < 6; k++) g += `<circle cx="${x + (k - 2.5) * s * 0.22}" cy="${y - s * (0.25 + r() * 0.25)}" r="${s * 0.26}" fill="${k % 2 ? "#3f7d55" : "#4f9264"}"/>`;
    for (let k = 0; k < 7; k++) g += `<circle cx="${x + (r() - 0.5) * s * 1.2}" cy="${y - s * (0.3 + r() * 0.4)}" r="${s * 0.08}" fill="${r() < 0.5 ? "#ff4f86" : "#fff0f5"}"/>`;
    return g;
  }

  function lampPost(x, y, s) {
    return `<g><path d="M${x} ${y + 6} V${y - s}" stroke="#0e0c22" stroke-width="${s * 0.05}"/>
      <circle class="flicker" cx="${x}" cy="${y - s}" r="${s * 0.35}" fill="#ffcf7a" opacity=".25"/>
      <rect x="${x - s * 0.08}" y="${y - s * 1.1}" width="${s * 0.16}" height="${s * 0.2}" rx="${s * 0.04}" fill="#ffe4a8"/></g>`;
  }

  /* ---------- sets ---------- */
  function setDay() {
    const r = U.seeded(7), W = 3000;
    // far: island mountains and a strip of Aegean sea
    const f1 = waveFn(120, 34, 0.0042, 1.2), f1b = waveFn(140, 22, 0.007, 3.1);
    let far = ground(W, 300, f1, "#bfe0d0") + ground(W, 300, f1b, "#acd6c2");
    far += `<rect x="0" y="170" width="${W}" height="130" fill="#7cc3ee"/>`;
    for (let k = 0; k < 90; k++) far += `<rect class="glint" style="animation-delay:${(-r() * 3).toFixed(2)}s" x="${r() * W}" y="${176 + r() * 110}" width="${8 + r() * 22}" height="2" rx="1" fill="#fff" opacity=".7"/>`;
    for (let k = 0; k < 5; k++) { const x = 200 + r() * (W - 400), y = 190 + r() * 60; far += `<path d="M${x} ${y} h30 l-6 8 h-20z" fill="#fff"/><path d="M${x + 14} ${y} v-20 l12 18z" fill="#fff"/>`; }

    // mid: the village on the hill
    const f2 = waveFn(205, 16, 0.006, 0.4);
    let mid = ground(W, 300, f2, "#a8dcb4"), back = "", front = "";
    for (let x = 40; x < W - 80; x += 46 + r() * 60) {
      const roll = r();
      if (roll < 0.1) { front += chapel(x, f2(x), 48 + r() * 14, false); x += 60; continue; }
      if (roll < 0.15) { front += windmill(x + 30, f2(x + 30), 70 + r() * 20, r); x += 60; continue; }
      back += house(x + 10, f2(x) - 24, 36 + r() * 30, 26 + r() * 22, r);
      front += house(x, f2(x) + 2, 40 + r() * 34, 30 + r() * 26, r);
    }
    mid += back + front;

    // near: olive trees and wildflowers
    const f3 = waveFn(132, 10, 0.01, 2);
    let near = ground(W, 200, f3, "#8fd0a0");
    for (let k = 0; k < 220; k++) { const x = r() * W; near += `<circle cx="${x}" cy="${f3(x) + 6 + r() * 60}" r="${1.5 + r() * 3}" fill="${["#fff", "#ffd166", "#ff9ec4", "#c9b6ff"][k % 4]}"/>`; }
    for (let x = 120; x < W; x += 260 + r() * 260) near += olive(x, f3(x) + 4, 110 + r() * 70);

    return `<div class="set" data-set="day">${layer(W, 300, 46, 0.2, far)}${layer(W, 300, 36, 0.5, mid)}${layer(W, 200, 20, 1, near)}</div>`;
  }

  function setLove() {
    const r = U.seeded(21), W = 3000;
    const f1 = waveFn(130, 30, 0.004, 0.6), f1b = waveFn(165, 20, 0.008, 2.2);
    let far = ground(W, 300, f1, "#f9cdb6") + ground(W, 300, f1b, "#f7b9cc");
    for (let x = 60; x < W; x += 90 + r() * 140) far += cypress(x, f1b(x) + 4, 50 + r() * 40, "#d98aa6");

    const f2 = waveFn(205, 14, 0.006, 1.4);
    let mid = ground(W, 300, f2, "#f0a6bf");
    for (let x = 60; x < W - 120; x += 150 + r() * 160) {
      const roll = r();
      if (roll < 0.35) mid += arch(x, f2(x), 70 + r() * 20, r);
      else if (roll < 0.65) mid += tent(x, f2(x), 90 + r() * 40);
      else mid += roseBush(x + 30, f2(x + 30), 50 + r() * 20, r);
      if (r() < 0.55) mid += balloon(x + 40 + r() * 60, f2(x) - 90 - r() * 40, 22 + r() * 14, r() < 0.5 ? "#ff4f86" : "#ff9ec4", r);
    }

    const f3 = waveFn(132, 10, 0.011, 0.3);
    let near = ground(W, 200, f3, "#e58aab");
    for (let k = 0; k < 160; k++) { const x = r() * W; near += `<circle cx="${x}" cy="${f3(x) + 8 + r() * 56}" r="${2 + r() * 3}" fill="${["#fff", "#ffe1ea", "#ffd166"][k % 3]}"/>`; }
    for (let x = 80; x < W; x += 220 + r() * 220) near += roseBush(x, f3(x) + 6, 70 + r() * 40, r);

    return `<div class="set" data-set="love">${layer(W, 300, 46, 0.2, far)}${layer(W, 300, 36, 0.5, mid)}${layer(W, 200, 20, 1, near)}</div>`;
  }

  function setNight() {
    const r = U.seeded(42), W = 3000;
    // far: island silhouettes sitting on the horizon (the sea is drawn by the sky canvas)
    let far = "";
    for (let x = 0; x < W; x += 260 + r() * 300) {
      const w = 180 + r() * 320, h = 30 + r() * 60;
      far += `<path d="M${x} 170 Q${x + w * 0.35} ${170 - h} ${x + w * 0.55} ${170 - h * 0.8} T${x + w} 170Z" fill="#2c2862"/>`;
      if (r() < 0.4) far += `<circle class="flicker" cx="${x + w * 0.5}" cy="${170 - h * 0.6}" r="2.5" fill="#ffcf7a"/>`;
    }

    const f2 = waveFn(205, 16, 0.006, 2.4);
    let mid = ground(W, 300, f2, "#1f1c47");
    for (let x = 30; x < W; x += 40 + r() * 70) {
      const roll = r();
      if (roll < 0.06) { mid += chapel(x, f2(x), 46, true); x += 70; continue; }
      if (roll < 0.14) { mid += lampPost(x, f2(x), 60); continue; }
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) mid += cypress(x + k * 14, f2(x + k * 14) + 2, 90 + r() * 80, k % 2 ? "#141230" : "#18163a");
    }

    const f3 = waveFn(132, 9, 0.011, 1.1);
    let near = ground(W, 200, f3, "#100e27");
    for (let k = 0; k < 420; k++) { const x = r() * W, y = f3(x) + 4, h = 10 + r() * 26; near += `<path d="M${x} ${y} q${(r() - 0.5) * 10} ${-h * 0.6} ${(r() - 0.5) * 14} ${-h}" stroke="#2a2652" stroke-width="2" fill="none" stroke-linecap="round"/>`; }
    for (let k = 0; k < 90; k++) { const x = r() * W; near += `<circle cx="${x}" cy="${f3(x) - 10 - r() * 16}" r="${1.6 + r() * 2.2}" fill="${k % 3 ? "#b49cff" : "#e8dcff"}"/>`; }

    return `<div class="set" data-set="night">${layer(W, 300, 46, 0.2, far)}${layer(W, 300, 36, 0.5, mid)}${layer(W, 200, 20, 1, near)}</div>`;
  }

  /* ---------- wedding string lights (rebuilt on resize) ---------- */
  function buildLights() {
    const W = innerWidth;
    let s = `<defs><radialGradient id="bulbGlow"><stop offset="0" stop-color="#ffe7a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient></defs>`;
    [[-8, 70], [-14, 130]].forEach(([y0, sag], row) => {
      s += `<path d="M-30 ${y0} Q${W / 2} ${y0 + sag * 2} ${W + 30} ${y0}" stroke="#5e1736" stroke-opacity=".45" stroke-width="1.6" fill="none"/>`;
      for (let x = 20 + row * 26; x < W; x += 52) {
        const u = (x - W / 2) / (W / 2 + 30), y = y0 + sag * (1 - u * u);
        s += `<g class="bulb" style="animation-delay:${(-Math.random() * 3).toFixed(2)}s"><circle cx="${x}" cy="${y + 9}" r="16" fill="url(#bulbGlow)"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y + 5}" stroke="#5e1736" stroke-opacity=".5"/><circle cx="${x}" cy="${y + 9}" r="4.5" fill="#fff6d6"/></g>`;
      }
    });
    lights.setAttribute("viewBox", `0 0 ${W} 170`);
    lights.innerHTML = s;
  }

  function init() {
    const root = U.$("#scenery");
    root.innerHTML = setDay() + setLove() + setNight();
    sets = U.$$(".set", root);
    lights = U.$("#lights");
    buildLights();
  }

  function layout() {
    layers = U.$$(".layer").map((el) => ({ el, depth: +el.dataset.depth, w: el.getBoundingClientRect().width }));
    buildLights();
  }

  function update(S) {
    const { p, w } = S;
    sets[0].style.opacity = w.day.toFixed(3);
    sets[1].style.opacity = w.love.toFixed(3);
    sets[2].style.opacity = w.night.toFixed(3);
    lights.style.opacity = w.love.toFixed(3);
    for (const L of layers) {
      if (parseFloat(L.el.parentElement.style.opacity) < 0.001) continue;
      const room = Math.max(0, L.w - innerWidth);
      L.el.style.transform = `translate3d(${(-p * room * L.depth).toFixed(1)}px,0,0)`;
    }
  }

  PC.scenery = { init, layout, update };
})();
