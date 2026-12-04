// Shared helpers. Everything hangs off one global namespace: window.PC
window.PC = window.PC || {};

(() => {
  const U = {
    $: (s, r = document) => r.querySelector(s),
    $$: (s, r = document) => [...r.querySelectorAll(s)],
    clamp: (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  };

  // smoothstep between a and b
  U.smooth = (a, b, v) => {
    const t = U.clamp((v - a) / ((b - a) || 1));
    return t * t * (3 - 2 * t);
  };

  U.hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  U.mix = (a, b, t) => {
    const A = typeof a === "string" ? U.hex(a) : a;
    const B = typeof b === "string" ? U.hex(b) : b;
    return A.map((v, i) => Math.round(v + (B[i] - v) * t));
  };
  U.rgb = (c, a) => (a == null ? `rgb(${c.join(",")})` : `rgba(${c.join(",")},${a})`);

  // Piecewise interpolation over rows [key, v1, v2, ...]. Hex strings blend as colours.
  U.table = (rows, x) => {
    let i = 0;
    while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
    const a = rows[i], b = rows[i + 1];
    const t = U.clamp((x - a[0]) / ((b[0] - a[0]) || 1));
    return a.slice(1).map((v, k) =>
      typeof v === "string" ? U.rgb(U.mix(v, b[k + 1], t)) : v + (b[k + 1] - v) * t
    );
  };

  // Deterministic random (mulberry32), so the scenery is the same on every load.
  U.seeded = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  U.countTo = (el, to, ms = 1200, fmt = (v) => Math.round(v)) => {
    const t0 = performance.now();
    const step = (now) => {
      const k = U.clamp((now - t0) / ms);
      el.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  PC.U = U;
})();
