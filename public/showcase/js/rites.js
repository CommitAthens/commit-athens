// The three rites on the timeline, scrubbed by scroll (scroll back up and they rewind):
//  · Baptism  – the baby hops into the font, splashes, hops back out
//  · Wedding  – the groom walks over to the waiting bride and they kiss
//  · Dispatch – the coffin door opens, they step inside, it closes and the
//               coffin glides back onto the rail for the "final vacation"
(() => {
  const { U } = PC, $ = U.$;
  const W = 0.035;                 // half-width of each rite, in scroll progress
  const D = 80;                    // rail → prop distance in px (matches .station left)
  const seg = (e, a, b) => U.clamp((e - a) / (b - a));
  const io = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  let tl, font, bride, brideBody, coffin, door, heart;
  const fired = {};
  // true once when cond becomes true; re-arms when cond goes false
  const once = (k, cond) => { if (cond && !fired[k]) return (fired[k] = true); if (!cond) fired[k] = false; return false; };

  function init() {
    tl = $(".timeline");
    font = $('.station[data-for="hatch"]');
    bride = $('.station[data-for="match"]');
    brideBody = $(".bride-body");
    coffin = $('.station[data-for="dispatch"]');
    door = $("#coffinDoor");
    heart = $("#kissHeart");
  }

  function burst(cls, x, y, n, mk) {
    for (let i = 0; i < n; i++) {
      const d = document.createElement("i");
      d.className = cls; d.style.left = `${x}px`; d.style.top = `${y}px`;
      mk(d, i); tl.appendChild(d);
      setTimeout(() => d.remove(), 1400);
    }
  }
  function splash(x, y) {
    burst("drop", x, y, 16, (d) => { d.style.setProperty("--dx", `${U.rand(-42, 42).toFixed(0)}px`); d.style.setProperty("--dy", `${U.rand(-64, -20).toFixed(0)}px`); });
    burst("ripple", x, y, 1, () => {});
    font.classList.remove("splash"); void font.offsetWidth; font.classList.add("splash");
  }
  function hearts(x, y) {
    burst("kheart", x, y, 10, (d) => {
      d.textContent = "♥";
      d.style.setProperty("--dx", `${U.rand(-46, 46).toFixed(0)}px`);
      d.style.setProperty("--dy", `${U.rand(-80, -30).toFixed(0)}px`);
      d.style.fontSize = `${U.rand(10, 22).toFixed(0)}px`;
    });
  }

  // Returns how the walker should be placed this frame.
  function update(p, railPx, rail, s) {
    const out = { dx: 0, y: railPx(p), clip: 0, lean: 0, hide: false, busy: false, kiss: false };
    if (!font || font.offsetParent === null) return out; // props are hidden on phones

    const ev = (st) => (p - (st._p - W)) / (2 * W);
    const pin = (st, e) => {
      const a = U.smooth(0, 0.12, e) * (1 - U.smooth(0.88, 1, e));
      out.y = U.lerp(railPx(p), railPx(st._p), a);
    };

    /* ---------- baptism ---------- */
    const e1 = ev(font), water = 47 * s;
    const in1 = e1 > 0 && e1 < 1;
    font.classList.toggle("acting", in1);
    if (in1) {
      out.busy = true; pin(font, e1);
      let dy = 0;
      if (e1 < 0.18) out.dx = 36 * io(seg(e1, 0, 0.18));
      else if (e1 < 0.42) { const k = seg(e1, 0.18, 0.42); out.dx = 36 + (D - 36) * io(k); dy = -(water * io(k) + 42 * s * Math.sin(Math.PI * k)); }
      else if (e1 < 0.58) { const k = seg(e1, 0.42, 0.58), sink = Math.sin(Math.PI * k) * 32 * s; out.dx = D; dy = -water + sink; out.clip = sink; }
      else if (e1 < 0.82) { const k = seg(e1, 0.58, 0.82); out.dx = D - (D - 36) * io(k); dy = -(water * (1 - io(k)) + 42 * s * Math.sin(Math.PI * k)); }
      else out.dx = 36 * (1 - io(seg(e1, 0.82, 1)));
      out.y += dy;
    }
    const wy = railPx(font._p) - water;
    if (once("dunk", e1 >= 0.43 && e1 < 0.57)) splash(rail + D, wy);
    if (once("rise", e1 >= 0.58 && e1 < 0.7)) splash(rail + D, wy);

    /* ---------- wedding kiss ---------- */
    const e2 = ev(bride), in2 = e2 > 0 && e2 < 1;
    let k2 = 0;
    bride.classList.toggle("acting", in2);
    if (in2) {
      out.busy = true; pin(bride, e2);
      const near = D - 38 * s;
      if (e2 < 0.3) out.dx = near * io(seg(e2, 0, 0.3));
      else if (e2 < 0.7) { out.dx = near; k2 = Math.sin(Math.PI * seg(e2, 0.3, 0.7)); out.lean = 6 * k2; }
      else out.dx = near * (1 - io(seg(e2, 0.7, 1)));
    }
    brideBody.style.transform = `rotate(${(-6 * k2).toFixed(2)}deg)`;
    out.kiss = k2 > 0.45;
    bride.classList.toggle("kissing", out.kiss);
    const hx = rail + D - 19 * s, hy = railPx(bride._p) - 118 * s;
    heart.style.left = `${hx}px`; heart.style.top = `${hy - 30 * s}px`;
    heart.style.opacity = k2.toFixed(2);
    heart.style.transform = `translate(-50%,-50%) scale(${(0.3 + k2).toFixed(2)})`;
    if (once("kiss", e2 >= 0.47 && e2 < 0.56)) hearts(hx, hy - 10 * s);

    /* ---------- dispatch: into the coffin ---------- */
    const e3 = ev(coffin), Y3 = railPx(coffin._p);
    let open = 0, glide = 0, cy = Y3;
    if (e3 > 0) {
      if (e3 < 1) { out.busy = true; pin(coffin, e3); out.dx = e3 < 0.12 ? 0 : D * io(seg(e3, 0.12, 0.5)); }
      open = e3 < 0.55 ? seg(e3, 0, 0.16) : 1 - seg(e3, 0.55, 0.74);
      glide = seg(e3, 0.8, 1);
      if (e3 >= 0.5) { out.dx = D * (1 - io(glide)); cy = out.y; }
      out.hide = e3 >= 0.74;
    }
    const cx = rail + D * (1 - io(glide));
    for (const el of [coffin, door]) { el.style.left = `${cx.toFixed(1)}px`; el.style.top = `${cy.toFixed(1)}px`; }
    door.style.setProperty("--open", open.toFixed(3));
    coffin.classList.toggle("acting", e3 > 0 && e3 < 1);
    coffin.classList.toggle("traveling", glide >= 1);
    door.classList.toggle("traveling", glide >= 1);

    return out;
  }

  PC.rites = { init, update };
})();
