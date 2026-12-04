// The interactive product demos, one per hero moment. All fake, all in the browser.
(() => {
  const { U } = PC, $ = U.$, $$ = U.$$;
  const R = () => PC.state.respect;
  const say = (fun, calm, o) => PC.voice.speak(R() ? calm : fun, o);

  /* ================= Face-to-Voice ================= */
  function facePoints() {
    const P = [];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; P.push([100 + Math.cos(a) * 60, 118 + Math.sin(a) * 76]); }
    for (const [cx, cy] of [[78, 110], [122, 110]]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P.push([cx + Math.cos(a) * 11, cy + Math.sin(a) * 5.5]); }
    P.push([64, 96], [72, 92], [82, 91], [90, 94], [110, 94], [118, 91], [128, 92], [136, 96]);
    P.push([100, 112], [100, 124], [100, 136], [91, 140], [109, 140]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; P.push([100 + Math.cos(a) * 20, 162 + Math.sin(a) * 8]); }
    return P;
  }

  function initScan() {
    const card = $("#scan"); if (!card) return;
    const P = facePoints(), seen = new Set();
    let lines = "", dots = "";
    P.forEach((a, i) => {
      P.map((b, j) => [j, Math.hypot(a[0] - b[0], a[1] - b[1])]).filter(([j]) => j !== i).sort((x, y) => x[1] - y[1]).slice(0, 3).forEach(([j]) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) return; seen.add(key);
        lines += `<line x1="${a[0]}" y1="${a[1]}" x2="${P[j][0]}" y2="${P[j][1]}"/>`;
      });
      dots += `<circle cx="${a[0]}" cy="${a[1]}" r="2.4" style="transition-delay:${i * 18}ms"/>`;
    });
    $("#mesh").innerHTML = lines + dots;

    const persona = [["Smile", 0.82], ["Elegance", 0.64], ["Drama", 0.91], ["Energy", 0.58]];
    $("#persona").innerHTML = persona.map(([n, v]) => `<div class="persona-row" data-v="${v}"><span>${n}</span><div class="meter"><i></i></div><b>0</b></div>`).join("");
    $("#scanWave").innerHTML = "<i></i>".repeat(28);

    let busy = false;
    const label = (t) => ($("#scanLabel").textContent = t);
    $("#scanBtn").addEventListener("click", async () => {
      if (busy) return; busy = true;
      card.classList.remove("meshed", "done");
      $$("#persona .persona-row").forEach((r) => { r.querySelector("i").style.width = "0"; r.querySelector("b").textContent = "0"; });
      label("Scanning… on your device only");
      card.classList.add("running");
      await U.wait(250); card.classList.add("meshed");
      await U.wait(1700); card.classList.remove("running");
      label("Persona ready");
      $$("#persona .persona-row").forEach((r) => { const v = +r.dataset.v; r.querySelector("i").style.width = `${v * 100}%`; U.countTo(r.querySelector("b"), v * 100, 1100); });
      await U.wait(1300); label("Designing your voice…");
      await U.wait(700); label("Your voice: velvet baritone, dramatic vibrato");
      card.classList.add("done");
      say("[gasps] Darling! This is your face, as a voice. Warm, elegant, and a little bit dramatic.",
          "Hello. This is your voice, designed from your face.",
          { wave: $("#scanWave"), pitch: 0.85, onend: () => (busy = false) });
      setTimeout(() => (busy = false), 6000);
    });
  }

  /* ================= Grandpa Resemblance + Name Roulette ================= */
  function initGrandpa() {
    const card = $("#grandpa"); if (!card) return;
    const names = ["Stavros", "Giorgos", "Kostas", "Stavros", "Dimitris", "Giorgos", "Stavros", "Kostas", "Nikos"];
    const track = $("#reel");
    track.innerHTML = names.map((n) => `<div>${n}</div>`).join("");
    let busy = false;
    $("#gpBtn").addEventListener("click", async () => {
      if (busy) return; busy = true;
      card.classList.remove("compared", "winner");
      track.style.transition = "none"; track.style.transform = "translateY(0)"; void track.offsetWidth; track.style.transition = "";
      $$(".score", card).forEach((s) => (s.textContent = "0%"));
      $("#gpVerdict").textContent = "Measuring noses…";
      card.classList.add("scanning");
      await U.wait(1000);
      card.classList.remove("scanning"); card.classList.add("compared");
      $$(".score", card).forEach((s) => U.countTo(s, +s.dataset.to, 1400, (v) => `${Math.round(v)}%`));
      await U.wait(1500);
      card.classList.add("winner");
      $("#gpVerdict").textContent = R() ? "A lovely family resemblance to Nikos." : "Verdict: the nose is 100% Nikos.";
      await U.wait(400);
      track.style.transform = `translateY(${-(names.length - 1) * 46}px)`;
      await U.wait(2400);
      say("[clears throat] The science is final. The nose is Nikos. The name is Nikos.", "The baby will be named Nikos, after his grandfather.", { pitch: 0.9 });
      busy = false;
    });
  }

  /* ================= Aunt Detector ================= */
  const GUESTS = [
    { skin: "#f2c9a8", outfit: "#7a8fb8", hair: "short", col: "#4a3426" },
    { skin: "#f0c4a0", outfit: "#c0396b", hair: "bun", col: "#3b2a20", aunt: 94, pearls: true },
    { skin: "#e8b48f", outfit: "#e8c26a", hair: "short", col: "#5a3b2e", kid: true },
    { skin: "#f4d0b0", outfit: "#7d5bd1", hair: "curly", col: "#b9b9c9", aunt: 88, pearls: true },
    { skin: "#d9a47e", outfit: "#3e7a5e", hair: "bald", col: "#2b2b2b", stache: true },
    { skin: "#f2c9a8", outfit: "#e07a3c", hair: "helmet", col: "#8a3b2e", aunt: 97, hat: true },
  ];

  function guestSVG(o) {
    const hair = {
      short: `<path d="M13 50 Q14 32 30 32 Q46 32 47 50 Q40 40 30 41 Q20 40 13 50Z" fill="${o.col}"/>`,
      bun: `<circle cx="30" cy="24" r="12" fill="${o.col}"/><path d="M12 52 Q12 32 30 32 Q48 32 48 52 Q42 40 30 40 Q18 40 12 52Z" fill="${o.col}"/>`,
      curly: [[16, 44], [20, 36], [28, 32], [36, 32], [43, 37], [46, 45], [14, 52], [47, 53]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${o.col}"/>`).join(""),
      bald: `<path d="M13 52 Q12 44 16 42 M47 52 Q48 44 44 42" stroke="${o.col}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
      helmet: `<path d="M9 58 Q6 26 30 24 Q54 26 51 58 Q47 42 30 40 Q13 42 9 58Z" fill="${o.col}"/>`,
    }[o.hair];
    const brows = o.aunt ? `<path d="M21 46 l7 3 M39 46 l-7 3" stroke="#3a2a2a" stroke-width="2" stroke-linecap="round"/>` : `<path d="M21 47 h6 M33 47 h6" stroke="#3a2a2a" stroke-width="1.8" stroke-linecap="round"/>`;
    const pearls = o.pearls ? Array.from({ length: 7 }, (_, k) => `<circle cx="${21 + k * 3}" cy="${76 + Math.sin((k / 6) * Math.PI) * 4}" r="1.8" fill="#fff"/>`).join("") : "";
    const hat = o.hat ? `<circle cx="44" cy="30" r="5" fill="#7d5bd1"/><path d="M46 28 q10 -14 4 -22" stroke="#7d5bd1" stroke-width="2" fill="none"/>` : "";
    const stache = o.stache ? `<path d="M22 60 q8 -5 16 0 q-8 4 -16 0z" fill="#3a3a3a"/>` : "";
    return `<svg viewBox="0 0 60 120"><path d="M8 120 C10 84 20 74 30 74 S50 84 52 120Z" fill="${o.outfit}"/>${pearls}
      <circle cx="30" cy="52" r="17" fill="${o.skin}"/>${hair}${hat}${brows}
      <circle cx="24" cy="52" r="2" fill="#2b2b40"/><circle cx="36" cy="52" r="2" fill="#2b2b40"/>${stache}
      <path d="M25 62 q5 ${o.aunt ? 2 : 4} 10 0" stroke="#a04545" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
  }

  function initAunt() {
    const room = $("#room"); if (!room) return;
    room.insertAdjacentHTML("beforeend", GUESTS.map((o, i) =>
      `<div class="guest${o.kid ? " kid" : ""}" data-i="${i}">${o.aunt ? `<div class="abox"><b>AUNT · ${o.aunt}%</b></div>` : ""}${o.aunt === 97 ? `<div class="say">And when is <u>YOUR</u> turn?</div>` : ""}${guestSVG(o)}</div>`).join(""));
    let busy = false;
    $("#auntBtn").addEventListener("click", async () => {
      if (busy) return; busy = true;
      $$(".guest", room).forEach((g) => g.classList.remove("flagged"));
      $(".say", room).classList.remove("show");
      $("#auntCount").textContent = "0";
      room.classList.add("running");
      const order = [1, 3, 5];
      order.forEach((i, k) => setTimeout(() => {
        $(`.guest[data-i="${i}"]`, room).classList.add("flagged");
        $("#auntCount").textContent = String(k + 1);
      }, 600 + k * 800));
      const t0 = performance.now();
      await new Promise((res) => {
        const step = (now) => {
          const k = U.clamp((now - t0) / 3400), s = Math.round(180 * (1 - k));
          $("#auntClock").textContent = `0${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
          if (k < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
      room.classList.remove("running");
      $(".say", room).classList.add("show");
      say("[mischievously] And when is YOUR turn, darling?", "So lovely to see you. Congratulations to the couple.", { pitch: 1.5, rate: 1.05 });
      busy = false;
    });
  }

  /* ================= Best man speech, heckled (Text to Dialogue) ================= */
  const HECKLE = [
    ["Best man", "Nikos and Eleni met in 2019…", "l", 1],
    ["Uncle Takis", "At a nightclub!", "r", 0.6],
    ["Best man", "…at a library.", "l", 1],
    ["Aunt Voula", "Same thing, for Nikos.", "r", 1.6],
    ["Best man", "Please, raise your glasses!", "l", 1],
    ["Everyone", "Na zísete! 🥂", "r", 1.2],
  ];
  function initHeckle() {
    const chat = $("#chat"); if (!chat) return;
    let run = 0;
    $("#heckleBtn").addEventListener("click", async () => {
      const my = ++run;
      chat.innerHTML = "";
      for (const [who, line, side, pitch] of HECKLE) {
        if (my !== run) return;
        const typing = document.createElement("div");
        typing.className = `msg ${side} typing`; typing.innerHTML = "<i></i><i></i><i></i>";
        chat.appendChild(typing);
        await U.wait(650);
        if (my !== run) return;
        typing.className = `msg ${side}`; typing.innerHTML = `<b>${who}</b>${line}`;
        await new Promise((res) => PC.voice.speak(line.replace("🥂", ""), { pitch, rate: 1.08, show: false, onend: res }));
      }
    });
  }

  /* ================= Coffin Match (swipe deck) ================= */
  const COFFINS = [
    { name: "Woven Willow", line: "Eco-certified. Quietly iconic.", calm: "Woven willow, eco-certified.", wood: "repeating-linear-gradient(45deg,#c9a66b 0 6px,#a98447 6px 12px)", trim: "#7a5a2e", m: 81 },
    { name: "Unfinished Pine", line: "Strong student energy.", calm: "Simple, light pine.", wood: "linear-gradient(160deg,#f3dcaa,#d2b178)", trim: "#a77d43", m: 74 },
    { name: "Lavender Lacquer", line: "Main character energy.", calm: "A soft lavender finish.", wood: "linear-gradient(160deg,#cdbaf5,#8c74d6)", trim: "#ffffff", m: 88 },
    { name: "Olive Wood", line: "Very Greek. Very you.", calm: "Warm, natural olive wood.", wood: "linear-gradient(160deg,#c9a46a,#8f7040)", trim: "#f1e4c3", m: 90 },
    { name: "Mahogany & Gold", line: "Strong CEO energy.", calm: "Classic and dignified.", wood: "linear-gradient(160deg,#8a4b2f,#4f2616)", trim: "#e8c26a", m: 96 },
  ];
  function initDeck() {
    const deck = $("#deck"); if (!deck) return;
    const pop = $("#matchPop");
    const card = (c) => `<div class="sw" data-name="${c.name}">
      <div class="stamp yes">LOVE</div><div class="stamp no">NEXT</div>
      <div class="coffin-art" style="--wood:${c.wood};--trim:${c.trim}"><i></i><i></i><i></i><span>💐</span></div>
      <h4>${c.name}</h4><p data-calm="${c.calm}">${c.line}</p>
      <div class="meta">★ 4.9 · <em>${c.m}% persona match</em></div></div>`;
    const fill = () => { deck.innerHTML = COFFINS.map(card).join(""); restack(); applyRespect(); };
    const top = () => deck.querySelector(".sw:last-child");
    function restack() {
      const cards = $$(".sw", deck).reverse();
      cards.forEach((c, k) => { c.style.transform = `translateY(${k * 10}px) scale(${1 - k * 0.05})`; c.style.opacity = k > 2 ? 0 : 1; c.style.zIndex = 10 - k; });
    }
    function fling(dir) {
      const c = top(); if (!c) return;
      c.style.transition = "transform .45s ease, opacity .45s";
      c.style.transform = `translateX(${dir * 520}px) rotate(${dir * 35}deg)`; c.style.opacity = 0;
      if (dir > 0) setTimeout(() => {
        $("#popName").textContent = c.dataset.name;
        $("#popLine").textContent = R() ? "Saved to your plan." : "Together forever. Literally.";
        pop.classList.add("show");
        if (!R()) PC.voice.speak("[sighs happily] Together forever. Literally.", { pitch: 0.9, show: false });
      }, 250);
      setTimeout(() => { c.remove(); if (!deck.children.length) fill(); else restack(); }, 420);
    }
    let drag = null;
    deck.addEventListener("pointerdown", (e) => {
      const c = top(); if (!c || !c.contains(e.target)) return;
      drag = { c, x: e.clientX, dx: 0 }; c.classList.add("drag"); c.setPointerCapture(e.pointerId);
    });
    deck.addEventListener("pointermove", (e) => {
      if (!drag) return;
      drag.dx = e.clientX - drag.x;
      drag.c.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 14}deg)`;
      drag.c.querySelector(".yes").style.opacity = U.clamp(drag.dx / 100);
      drag.c.querySelector(".no").style.opacity = U.clamp(-drag.dx / 100);
    });
    const end = () => {
      if (!drag) return;
      const { c, dx } = drag; drag = null; c.classList.remove("drag");
      if (Math.abs(dx) > 100) fling(Math.sign(dx));
      else { restack(); c.querySelectorAll(".stamp").forEach((s) => (s.style.opacity = 0)); }
    };
    deck.addEventListener("pointerup", end); deck.addEventListener("pointercancel", end);
    $("#swNo").addEventListener("click", () => fling(-1));
    $("#swYes").addEventListener("click", () => fling(1));
    $("#popClose").addEventListener("click", () => pop.classList.remove("show"));
    function applyRespect() { $$("[data-calm]", deck).forEach((e) => { e._joke ??= e.innerHTML; e.innerHTML = R() ? e.dataset.calm : e._joke; }); }
    PC.demos.onRespect.push(applyRespect);
    fill();
  }

  /* ================= Soil Sommelier ================= */
  const SOILS = [
    { name: "Cretan red clay", origin: "Crete, south-facing slope", notes: "Oregano, sun-baked stone, a hint of stubbornness.", pair: "Long lunches and loud cousins.", terroir: 92, sun: 5, layers: ["#c0553a", "#9c3a26", "#7d2e1f"] },
    { name: "Santorini volcanic ash", origin: "Santorini caldera", notes: "Sea salt, sunsets, a gentle volcanic drama.", pair: "Ocean views (included).", terroir: 96, sun: 5, layers: ["#7d7a86", "#57535f", "#34313c"] },
    { name: "Arcadian forest loam", origin: "Arcadia, mountain shade", notes: "Pine needles, moss, deep comfortable silence.", pair: "Long silences.", terroir: 88, sun: 3, layers: ["#7a5534", "#5a3f24", "#3f2b18"] },
  ];
  function jarSVG(s) {
    return `<svg viewBox="0 0 64 84"><rect x="14" y="4" width="36" height="9" rx="3" fill="#c9b37a"/>
      <path d="M12 16 h40 v56 a8 8 0 0 1 -8 8 h-24 a8 8 0 0 1 -8 -8z" fill="rgba(255,255,255,.18)" stroke="rgba(255,255,255,.7)" stroke-width="2"/>
      <path d="M14 46 h36 v26 a6 6 0 0 1 -6 6 h-24 a6 6 0 0 1 -6 -6z" fill="${s.layers[2]}"/>
      <rect x="14" y="40" width="36" height="12" fill="${s.layers[1]}"/><path d="M14 36 q9 -4 18 0 t18 0 v6 h-36z" fill="${s.layers[0]}"/>
      <rect x="18" y="20" width="5" height="44" rx="2.5" fill="#fff" opacity=".35"/></svg>`;
  }
  function initSoil() {
    const jars = $("#jars"); if (!jars) return;
    jars.innerHTML = SOILS.map((s, i) => `<button class="jar" data-i="${i}" aria-label="${s.name}">${jarSVG(s)}<span>${s.name.split(" ")[0]}</span></button>`).join("");
    let cur = 0;
    const show = (i) => {
      cur = i; const s = SOILS[i];
      $$(".jar", jars).forEach((j) => j.classList.toggle("on", +j.dataset.i === i));
      $("#tasting").innerHTML = `<h4 class="serif">${s.name}</h4>
        <dl><dt>Origin</dt><dd>${s.origin}</dd><dt>Notes</dt><dd>${s.notes}</dd><dt>Pairs with</dt><dd>${s.pair}</dd>
        <dt>Terroir</dt><dd><div class="meter"><i style="width:${s.terroir}%"></i></div></dd>
        <dt>Sunlight</dt><dd class="suns">${"☀".repeat(s.sun)}<span>${"☀".repeat(5 - s.sun)}</span></dd></dl>`;
      $("#tasting").classList.remove("pour"); void $("#tasting").offsetWidth; $("#tasting").classList.add("pour");
    };
    jars.addEventListener("click", (e) => { const j = e.target.closest(".jar"); if (j) show(+j.dataset.i); });
    $("#soilBtn").addEventListener("click", () => {
      const s = SOILS[cur];
      PC.voice.speak(`[savouring] ${s.name}. ${s.notes} Pairs beautifully with ${s.pair.toLowerCase()}`, { pitch: 0.8, rate: 0.92, wave: $("#soilWave") });
    });
    $("#soilWave").innerHTML = "<i></i>".repeat(28);
    show(0);
  }

  /* ================= Eulogy in your cloned voice + Eleven Music ================= */
  function initEulogy() {
    const btn = $("#recBtn"); if (!btn) return;
    const ring = $("#recRing"), status = $("#recStatus");
    $("#eulWave").innerHTML = "<i></i>".repeat(28);
    let cloned = false, busy = false;
    btn.addEventListener("click", async () => {
      if (busy) return; busy = true;
      status.textContent = "Recording your 30-second sample…";
      PC.voice.waveStart($("#eulWave"));
      const t0 = performance.now();
      await new Promise((res) => {
        const step = (now) => { const k = U.clamp((now - t0) / 3000); ring.style.setProperty("--pct", (k * 100).toFixed(1)); ring.querySelector("b").textContent = `${Math.round(k * 30)}s`; if (k < 1) requestAnimationFrame(step); else res(); };
        requestAnimationFrame(step);
      });
      PC.voice.waveStop($("#eulWave"));
      cloned = true; busy = false;
      status.innerHTML = "Voice cloned ✓ <small>opt-in, only your own voice</small>";
      $("#eulBtn").disabled = false;
    });
    $("#eulBtn").addEventListener("click", () => {
      if (!cloned) return;
      $("#vinyl").classList.add("play");
      say("Thank you all for coming. I planned this myself, so everything is exactly on time. [laughs softly] Please, enjoy the brandy.",
          "Thank you all for being here. I was lucky to share my life with you.",
          { wave: $("#eulWave"), pitch: 1, rate: 0.95, onend: () => $("#vinyl").classList.remove("play") });
    });
  }

  /* ================= Epilogue ================= */
  function initFinale() {
    const btn = $("#lanternBtn"); if (!btn) return;
    btn.addEventListener("click", () => PC.fx.burst(16));
    $("#finale").addEventListener("click", (e) => { if (!e.target.closest("button,a,.pass")) PC.fx.burst(4, e.clientX); });
  }

  PC.demos = {
    onRespect: [],
    init() { initScan(); initGrandpa(); initAunt(); initHeckle(); initDeck(); initSoil(); initEulogy(); initFinale(); },
  };
})();
