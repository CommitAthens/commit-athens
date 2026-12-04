/**
 * Coffin: a six-sided coffin, narrow at the head, widest at the shoulders, tapering to the feet,
 * with a quilted lining, a pillow and two brass handle bars. At rest the lid sits a little lifted
 * at the head and the handle holds the bright stroke. Bring the pointer toward the head end and
 * the lid swings up on its foot hinge, wider the closer you come; the bright moves to the lid.
 * The slider is how far the lid may open, in degrees.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, run, seg, unproj,
  spring, stepS, disposer, mk, pointer, reflect, register,
} = HL;

const L = 120, D = 46, H = 26, WT = 2.2, LT = 3.2, REST = 7, REACH = 80;
// the classic outline: head (x = 0), shoulders (x = 32), feet (x = L)
const OUT = [[0, 11], [32, 0], [L, 8], [L, D - 8], [32, D], [0, D - 11]];

/** A filleted polygon as a ring of samples with outward normals, the shape the kernel expects. */
function polyRing(pts, r) {
  const f = fillet(pts, pts.map(() => r), 4);
  let a = 0;
  for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length]; a += p[0] * q[1] - q[0] * p[1]; }
  const s = a > 0 ? 1 : -1;
  return f.map((p, i) => {
    const prev = f[(i - 1 + f.length) % f.length], next = f[(i + 1) % f.length];
    const tx = next[0] - prev[0], ty = next[1] - prev[1], n = Math.hypot(tx, ty) || 1;
    return { u: p[0], v: p[1], nu: (s * ty) / n, nv: (-s * tx) / n };
  });
}
/** The outline moved inward by b along each vertex's bisector. */
function inset(pts, b) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => { const dx = cx - x, dy = cy - y, n = Math.hypot(dx, dy); return [x + (dx / n) * b * 1.6, y + (dy / n) * b * 1.6]; });
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let max = value;

  const C = Cam(45, 0.5, 1.84);
  const tipZ = (th) => H + L * Math.sin(rad(th)) + LT;
  fit(C, [[0, 0, -8], [L, D, -8], [L, 0, 0], [0, D, 0], [0, 0, tipZ(0)], [L - L * Math.cos(rad(80)), D / 2, tipZ(80)]], 200, 166);
  const P = proj(C), front = facing(C);
  const outer = polyRing(OUT, 3), inner = polyRing(inset(OUT, WT), 2);
  const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, outer, 0, 12);
  // the body, far half: silhouette, the rim's inner edge, the floor seam
  mk("path", { d: poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, H)))), class: "sil" }, g);
  mk("path", { d: poly(ringAt(P, inner, H)), class: "nf" }, g);
  mk("path", { d: open(ringAt(P, run(inner, (q) => !front(q)), 2)), class: "nf lo" }, g);
  // quilted lining and the pillow at the head
  const quilt = [];
  for (let k = 0; k < 6; k++) { const u = 30 + k * 14; quilt.push(seg(P(u - 7, 8, 2), P(u + 7, D - 8, 2)), seg(P(u + 7, 8, 2), P(u - 7, D - 8, 2))); }
  mk("path", { d: quilt.join(""), class: "nf lo" }, g);
  const pf = polyRing([[6, 13], [24, 9], [24, D - 9], [6, D - 13]], 4), pt = polyRing([[8, 14.5], [22, 11], [22, D - 11], [8, D - 14.5]], 3);
  mk("path", { d: poly(hull(ringAt(P, pf, 2).concat(ringAt(P, pt, 8)))), class: "sil" }, g);

  // the near half, painted after the lining: one opaque piece, its edges, the handles, the plinth line
  const nearG = mk("g", {}, g);
  const iF = LR(ringAt(P, run(inner, front), H)), oT = LR(ringAt(P, run(outer, front), H)), oB = LR(ringAt(P, run(outer, front), 0));
  mk("path", { d: poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), class: "fo" }, nearG);
  mk("path", { d: open(oT), class: "nf lo" }, nearG);
  mk("path", { d: open(iF), class: "nf" }, nearG);
  mk("path", { d: open([oT[0], ...oB, oT[oT.length - 1]]), class: "nf sil" }, nearG);
  mk("path", { d: open(LR(ringAt(P, run(outer, front), 5))), class: "nf lo" }, nearG);
  // two handle bars along the long near side, from the shoulders to the feet
  const along = (t, z, out) => { const x = 32 + (L - 32) * t, y = D - 8 * t + out; return P(x, y, z); };
  const handles = [[0.18, 0.42], [0.58, 0.82]].map(([a, b]) => seg(along(a, H * 0.55, 1.6), along(b, H * 0.55, 1.6))).join("");
  const handle = mk("path", { d: handles, class: "nf hi" }, nearG);

  // the lid, hinged across the feet (x = L): it lifts at the head
  const lidG = mk("g", {}, g);
  const lSil = mk("path", { class: "sil" }, lidG), lCr = mk("path", { class: "nf lo" }, lidG), lPanel = mk("path", { class: "nf lo" }, lidG);
  const lidPts = fillet(OUT.map(([x, y], i) => [x + (i === 0 || i === 5 ? -1 : i === 2 || i === 3 ? 1 : 0), y + (y < D / 2 ? -1 : 1)]), [3, 3, 3, 3, 3, 3], 4);
  const panelPts = fillet(inset(OUT, 5), [3, 3, 3, 3, 3, 3], 4);
  const at = (th, x, y, dz) => { const c = Math.cos(rad(th)), s = Math.sin(rad(th)), r = L - x; return P(L - r * c - dz * s, y, H + r * s + dz * c); };

  const ang = spring(REST);
  let drawn = NaN, behind = null;
  function draw(th) {
    if (Math.abs(th - drawn) < 0.05) return;
    drawn = th;
    const under = lidPts.map(([x, y]) => at(th, x, y, 0)), over = lidPts.map(([x, y]) => at(th, x, y, LT));
    lSil.setAttribute("d", poly(hull(under.concat(over))));
    lCr.setAttribute("d", poly(th < 75 ? over : under));
    lPanel.setAttribute("d", poly(panelPts.map(([x, y]) => at(th, x, y, LT + 0.01))));
    const nowBehind = th > 20;
    if (nowBehind !== behind) { behind = nowBehind; if (behind) nearG.after(lidG); else lidG.after(nearG); }
  }
  draw(REST);

  const B = register(stage, (dt) => { const moving = stepS(ang, dt); draw(ang.x); return moving; });
  bag.add(B.unregister);

  // the pointer is read on the fixed plane at rim height: rule 01
  const HEAD = [6, D / 2];
  let on = false;
  function aim(p) {
    const [x, y] = p ? unproj(C, p[0], p[1], H) : [Infinity, Infinity];
    const dist = Math.hypot(x - HEAD[0], (y - HEAD[1]) * 1.4);
    const t = dist > REACH ? 0 : Math.pow(1 - dist / REACH, 0.75);
    const target = t < 0.04 ? REST : REST + (max - REST) * clamp(0.2 + 0.8 * t, 0, 1);
    ang.t = target;
    const act = target !== REST;
    if (act !== on) { on = act; lSil.classList.toggle("hi", on); handle.classList.toggle("hi", !on); }
    read.textContent = act ? "lid " + Math.round(target) + "°" : "rest";
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => aim(p), leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { max = v; if (on) { ang.t = clamp(ang.t, REST, max); B.wake(); } },
    destroy: bag.dispose,
  };
}

hairline({
  name: "coffin",
  means: "A six-sided coffin: come near the head and the lid swings up on its foot hinge, wider the closer you are.",
  rules: [1, 3, 5, 6, 8],
  range: [40, 62, 80],
  tour: [[120, 150], [170, 190], [290, 200], null],
  mount,
});
