// Wires everything together: one scroll position drives the palette, the person,
// the scenery, the sky, the particles and the parallax.
(() => {
  const { U } = PC, $ = U.$, $$ = U.$$;
  const S = (PC.state = {
    p: 0, t: 0, vel: 0, chapter: -1, respect: false,
    stops: [0, 0.25, 0.5, 0.75, 1],
    w: { day: 1, dusk: 0, love: 0, night: 0, fin: 0 },
  });

  const secs = $$(".chapter");
  const stations = $$(".station");
  const drifts = $$("[data-drift]");
  const decos = $$("[data-speed]");
  const contents = $$(".content");
  const ribbon = $("#ribbon");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let H = 1, lastY = scrollY, walkT = 0, ribX = 0;

  const ages = () => PC.CHAPTERS.map((c) => c.age);
  const railY = (p) => 13 + 79 * p; // vh, matches .rail in CSS
  const railPx = (p) => (railY(p) / 100) * innerHeight;
  const walker = $("#walker");
  let wsvg = null;

  function ageAt(p) {
    const st = S.stops, A = ages();
    let i = 0; while (i < st.length - 2 && p > st[i + 1]) i++;
    return A[i] + (A[i + 1] - A[i]) * U.clamp((p - st[i]) / ((st[i + 1] - st[i]) || 1));
  }
  function pAtAge(a) {
    const st = S.stops, A = ages();
    for (let i = 0; i < A.length - 1; i++) if (a <= A[i + 1]) return st[i] + (st[i + 1] - st[i]) * U.clamp((a - A[i]) / ((A[i + 1] - A[i]) || 1));
    return 1;
  }

  function layout() {
    H = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    S.stops = secs.map((s) => U.clamp((s.offsetTop + s.offsetHeight / 2 - innerHeight / 2) / H));
    S.stops[0] = 0; S.stops[S.stops.length - 1] = 1;
    stations.forEach((st) => { const i = secs.findIndex((s) => s.id === st.dataset.for); st._p = S.stops[i]; st.style.top = `${railY(S.stops[i])}vh`; });
    $("#ticks").innerHTML = [10, 20, 30, 40, 50, 60, 70, 80].map((a) => `<div class="tick" style="top:${railY(pAtAge(a))}vh"><b>${a}</b></div>`).join("");
    // size the props (and the walker) so the bride and coffin fit between stations
    const ys = stations.map((st) => railPx(st._p)).sort((a, b) => a - b);
    const gap = Math.min(...ys.slice(1).map((y, k) => y - ys[k]));
    S.s = U.clamp(Math.min(innerHeight / 900, (gap - 52) / 160), 0.5, 1);
    document.documentElement.style.setProperty("--s", S.s.toFixed(3));
    const rr = $(".rail").getBoundingClientRect();
    S.railX = rr.left + rr.width / 2;
    PC.sky.resize(); PC.fx.resize(); PC.scenery.layout(); PC.person.layout();
  }

  function onChapter(i) {
    const ch = PC.CHAPTERS[i];
    $("#hudNum").textContent = ch.num;
    $("#hudName").textContent = ch.name;
    document.body.dataset.ch = ch.id;
    PC.voice.setLine(S.respect ? ch.calm : ch.say);
  }

  function frame(now) {
    S.t = now;
    const y = scrollY, p = U.clamp(y / H);
    S.p = p;
    S.vel += (y - lastY - S.vel) * 0.25; lastY = y;

    // how much of each world is showing
    const st = S.stops;
    S.w.dusk = U.smooth(st[1], st[2], p);
    S.w.night = U.smooth(st[2], st[3], p);
    S.w.fin = U.smooth(st[3], st[4], p);
    S.w.day = 1 - S.w.dusk;
    S.w.love = Math.max(0, S.w.dusk - S.w.night);

    // palette
    let i = 0; while (i < st.length - 2 && p > st[i + 1]) i++;
    const t = U.clamp((p - st[i]) / ((st[i + 1] - st[i]) || 1));
    const A = PC.CHAPTERS[i].pal, B = PC.CHAPTERS[i + 1].pal, R = document.documentElement.style;
    const m = (k, tt = t) => U.rgb(U.mix(A[k], B[k], tt));
    R.setProperty("--bg1", m("b1")); R.setProperty("--bg2", m("b2"));
    R.setProperty("--fg", m("fg", U.smooth(0.35, 0.6, t))); R.setProperty("--ac", m("ac"));
    R.setProperty("--card-a", U.lerp(A.card, B.card, t).toFixed(3));
    R.setProperty("--line-a", U.lerp(A.line, B.line, t).toFixed(3));

    // chapter + HUD
    let ch = 0, best = 9;
    st.forEach((s, k) => { const d = Math.abs(p - s); if (d < best) { best = d; ch = k; } });
    if (ch !== S.chapter) { S.chapter = ch; onChapter(ch); }
    $("#hudFill").style.width = `${p * 100}%`;

    // the person on the timeline
    if (Math.abs(S.vel) > 0.5) walkT = now;
    $("#railFill").style.height = `${p * 100}%`;
    PC.person.update(ageAt(p), now - walkT < 220, now, S.respect);

    // the rites (baptism splash, wedding kiss, into the coffin) move the walker around
    const o = PC.rites.update(p, railPx, S.railX, S.s);
    walker.style.top = `${o.y.toFixed(1)}px`;
    walker.style.transform = `translate(calc(-50% + ${o.dx.toFixed(1)}px), -100%)`;
    wsvg.style.transform = o.lean ? `rotate(${o.lean.toFixed(2)}deg)` : "";
    wsvg.style.clipPath = o.clip > 0.5 ? `inset(0 0 ${o.clip.toFixed(1)}px 0)` : "";
    walker.classList.toggle("gone", o.hide);
    walker.classList.toggle("busy", o.busy);
    walker.classList.toggle("kissing", o.kiss);
    stations.forEach((s) => s.classList.toggle("on", Math.abs(p - s._p) < 0.08));

    // world
    PC.scenery.update(S);
    PC.sky.draw(S);
    PC.fx.draw(S);

    // parallax inside the sections
    for (const d of drifts) {
      const rc = d.parentElement.getBoundingClientRect();
      const k = (rc.top + rc.height / 2 - innerHeight / 2) / innerHeight;
      d.style.transform = `translate3d(${(k * +d.dataset.drift * 18).toFixed(2)}vw,0,0)`;
    }
    for (const d of decos) {
      const rc = d.parentElement.getBoundingClientRect();
      d.style.transform = `translate3d(0,${((rc.top + rc.height / 2 - innerHeight / 2) * +d.dataset.speed).toFixed(1)}px,0)`;
    }

    // ElevenLabs ribbon speeds up when you scroll
    ribX -= 1.1 + Math.abs(S.vel) * 0.6;
    const rw = ribbon.scrollWidth / 2;
    if (rw > 0 && -ribX > rw) ribX += rw;
    ribbon.style.transform = `translate3d(${ribX.toFixed(1)}px,0,0)`;

    // content leans with scroll speed
    if (!reduced) {
      const sk = U.clamp(S.vel * 0.04, -2.5, 2.5).toFixed(2);
      for (const c of contents) c.style.transform = `skewY(${sk}deg)`;
    }

    requestAnimationFrame(frame);
  }

  /* ---------- respect mode ---------- */
  function applyRespect() {
    document.body.classList.toggle("respect", S.respect);
    $("#respect").setAttribute("aria-checked", String(S.respect));
    $$("[data-calm]").forEach((e) => { e._joke ??= e.innerHTML; e.innerHTML = S.respect ? e.dataset.calm : e._joke; });
    PC.demos.onRespect.forEach((fn) => fn());
    if (S.chapter >= 0) PC.voice.setLine(PC.voice.chapterLine());
  }

  /* ---------- small interactions ---------- */
  function wire() {
    $("#respect").addEventListener("click", () => { S.respect = !S.respect; applyRespect(); });

    $$("[data-say]").forEach((b) => b.addEventListener("click", () => {
      const text = S.respect && b.dataset.sayCalm ? b.dataset.sayCalm : b.dataset.say;
      PC.voice.speak(text, { pitch: +b.dataset.pitch || 1, rate: +b.dataset.rate || 1, wave: b.dataset.wave ? $(b.dataset.wave) : null });
    }));

    // 3D tilt + glare on cards
    $$(".tilt").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        c.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
        c.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
        c.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        c.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      });
      c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
    });

    // cursor trail: sparkles → hearts → fireflies
    let lastTrail = 0;
    addEventListener("pointermove", (e) => {
      const now = performance.now();
      if (reduced || now - lastTrail < 28 || e.pointerType === "touch") return;
      lastTrail = now; PC.fx.trail(e.clientX, e.clientY, S.w);
    });

    // reveal on scroll
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    $$(".rv").forEach((e, k) => { e.style.transitionDelay = `${(k % 4) * 90}ms`; io.observe(e); });

    // waveform rows start as flat lines
    $$(".wave").forEach((w) => { if (!w.children.length) w.innerHTML = "<i></i>".repeat(28); });

    // the Greek name writes itself
    const gr = $("#greekName");
    if (gr) gr.innerHTML = [...gr.textContent].map((ch, k) => `<span class="l" style="animation-delay:${0.4 + k * 0.07}s">${ch}</span>`).join("");
  }

  /* ---------- boot ---------- */
  PC.sky.init($("#sky"));
  PC.fx.init($("#fx"));
  PC.scenery.init();
  PC.person.init();
  wsvg = walker.querySelector("svg");
  PC.rites.init();
  PC.voice.init();
  PC.demos.init();
  wire();
  layout();
  addEventListener("resize", layout);
  addEventListener("load", layout);
  if (document.fonts) document.fonts.ready.then(layout);
  // ?at=0.5 jumps straight to that point of the life (handy for demos and screenshots)
  const at = parseFloat(new URLSearchParams(location.search).get("at"));
  if (!Number.isNaN(at)) {
    document.documentElement.style.scrollBehavior = "auto";
    scrollTo(0, U.clamp(at) * H);
    U.$$(".rv").forEach((e) => e.classList.add("in"));
  }
  requestAnimationFrame(frame);
})();
