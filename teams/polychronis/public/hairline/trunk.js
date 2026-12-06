/**
 * Trunk: the Forever Trunk, a steamer trunk with a quilted lining and a pillow.
 * At rest the lid sits a little ajar and the clasp holds the bright stroke.
 * Bring the pointer toward the clasp and the lid swings up on its back hinge,
 * further the closer you come; the bright stroke moves to the lid. Leave, and
 * it settles back ajar. The slider is how far the lid may open, in degrees.
 *
 * The pattern: one continuous value. The pointer is read on a fixed plane
 * (rule 01), the reach falls off to a floor (rule 03), a spring carries the
 * angle (rule 08), and the lid is moved behind or in front of the near wall
 * when its depth order changes (rule 06).
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run, seg, unproj,
  spring, stepS, disposer, mk, pointer, reflect, register,
} = HL;

const W = 112, D = 58, H = 40, WT = 2.4, WR = 6, LT = 4, OV = 1.6, REST = 9, REACH = 74;

/** The body, which never moves: `far` before the lid, `near` after it; entries are [d, class]. */
function body(P, front, outer, inner) {
  const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, H)))), "sil"],
    [poly(ringAt(P, inner, H)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 2.5)), "nf lo"],
  ];
  // quilting on the floor of the lining, and the pillow at the head end
  const quilt = [];
  for (let k = 1; k < 7; k++) {
    const u = 6 + k * 14;
    quilt.push(seg(P(u - 10, 5, 2.5), P(u + 10, D - 5, 2.5)), seg(P(u + 10, 5, 2.5), P(u - 10, D - 5, 2.5)));
  }
  far.push([quilt.join(""), "nf lo"]);
  const pf = rrect(8, 10, 30, D - 10, 7, 6), pt = rrect(9.5, 11.5, 28.5, D - 11.5, 6, 6);
  far.push([poly(hull(ringAt(P, pf, 2.5).concat(ringAt(P, pt, 11)))), "sil"]);
  far.push([open(ringAt(P, run(rrect(11, 13, 27, D - 13, 5, 6), front), 11)), "nf lo"]);

  const iF = LR(ringAt(P, run(inner, front), H)), oT = LR(ringAt(P, run(outer, front), H)), oB = LR(ringAt(P, run(outer, front), 0));
  const onFront = (ring) => ring.map((q) => P(q.u, D, q.v));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
    // two straps down the front, and a band of trim along the foot
    [[22, W - 22].map((u) => seg(P(u, D, 3), P(u, D, H - 3))).join(""), "nf lo"],
    [open(LR(ringAt(P, run(rrect(0.6, 0.6, W - 0.6, D - 0.6, WR - 0.6, 6), front), 6))), "nf lo"],
  ];
  const clasp = poly(onFront(rrect(W / 2 - 7, H - 13, W / 2 + 7, H - 3, 2.4, 5)));
  const pin = poly(onFront(rrect(W / 2 - 2.5, H - 10, W / 2 + 2.5, H - 6, 1, 4)));
  return { far, near, clasp, pin };
}

/** The lid at th degrees, hinged on the back top edge (y = 0, z = H): its silhouette and the crease of the face toward us. */
function lid(P, outline, th) {
  const s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const under = outline.map(([u, v]) => P(u, v * c, H + v * s));
  const over = outline.map(([u, v]) => P(u, v * c - LT * s, H + v * s + LT * c));
  const inset = outline.map(([u, v]) => [clamp(u, 2, W - 2), clamp(v, 2, D - 2)]);
  const face = th < 70
    ? inset.map(([u, v]) => P(u, v * c - LT * s, H + v * s + LT * c))
    : inset.map(([u, v]) => P(u, v * c, H + v * s));
  const strap = [22, W - 22].map((u) => seg(P(u, D * c - LT * s, H + D * s + LT * c), P(u, 6 * c - LT * s, H + 6 * s + LT * c))).join("");
  return { sil: poly(hull(under.concat(over))), crease: poly(face), strap };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let max = value;

  const C = Cam(45, 0.5, 1.7);
  const tip = (th) => [[-OV, D * Math.cos(rad(th)), H + D * Math.sin(rad(th)) + LT], [W + OV, D * Math.cos(rad(th)), H + D * Math.sin(rad(th)) + LT]];
  fit(C, [[0, 0, 0], [W, D, -10], [W, 0, 0], [0, D, 0], [0, 0, H], ...tip(0), ...tip(105)], 200, 158);
  const P = proj(C), front = facing(C);
  const outer = rrect(0, 0, W, D, WR, 6), inner = rrect(WT, WT, W - WT, D - WT, WR - WT, 6);
  const outline = fillet([[-OV, -OV], [W + OV, -OV], [W + OV, D + OV], [-OV, D + OV]], [5, 5, 5, 5], 4);
  const parts = body(P, front, outer, inner);

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, outer, 0, 14);
  for (const [d, cls] of parts.far) mk("path", { d, class: cls }, g);
  const nearG = mk("g", {}, g);
  for (const [d, cls] of parts.near) mk("path", { d, class: cls }, nearG);
  const clasp = mk("path", { d: parts.clasp, class: "nf hi" }, nearG);
  mk("path", { d: parts.pin, class: "nf lo" }, nearG);

  const lidG = mk("g", {}, g);
  const lSil = mk("path", { class: "sil" }, lidG), lCr = mk("path", { class: "nf lo" }, lidG), lStrap = mk("path", { class: "nf lo" }, lidG);

  const ang = spring(REST);
  let drawn = NaN, behind = null;
  function draw(th) {
    if (Math.abs(th - drawn) < 0.05) return;
    drawn = th;
    const q = lid(P, outline, th);
    lSil.setAttribute("d", q.sil); lCr.setAttribute("d", q.crease); lStrap.setAttribute("d", q.strap);
    // a lid lying shut sits over the near wall; once raised it stands behind it
    const nowBehind = th > 24;
    if (nowBehind !== behind) { behind = nowBehind; if (behind) nearG.after(lidG); else lidG.after(nearG); }
  }
  draw(REST);

  const B = register(stage, (dt) => { const moving = stepS(ang, dt); draw(ang.x); return moving; });
  bag.add(B.unregister);

  // the clasp's place on the fixed plane at the clasp's height: rule 01
  const CL = [W / 2, D];
  let on = false;
  function aim(p) {
    const [x, y] = p ? unproj(C, p[0], p[1], H - 8) : [Infinity, Infinity];
    const dist = Math.hypot(x - CL[0], y - CL[1]);
    const t = dist > REACH ? 0 : Math.pow(1 - dist / REACH, 0.8);
    const target = t < 0.04 ? REST : REST + (max - REST) * clamp(0.18 + 0.82 * t, 0, 1);
    ang.t = target;
    const act = target !== REST;
    if (act !== on) { on = act; lSil.classList.toggle("hi", on); clasp.classList.toggle("hi", !on); }
    read.textContent = act ? "lid " + Math.round(target) + "\u00b0" : "rest";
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
  name: "trunk",
  means: "The Forever Trunk: come near the clasp and the lid swings up on its hinge, wider the closer you are.",
  rules: [1, 3, 5, 6, 8],
  range: [48, 76, 104],
  tour: [[214, 214], [150, 196], [280, 150], null],
  mount,
});
