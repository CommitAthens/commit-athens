// The person walking down the life timeline. One SVG, re-proportioned for every age:
// newborn → kid → teen → groom in a bow tie → grey hair, glasses, cane and a sun hat.
(() => {
  const { U } = PC;

  // [age, legH, torsoH, headR, bodyW]
  const BODY = [[0, 12, 30, 23, 30], [1, 20, 34, 22, 32], [6, 44, 44, 21, 34], [14, 66, 56, 20, 38], [22, 80, 62, 20, 40], [60, 80, 62, 20, 42], [80, 74, 60, 20, 42], [90, 68, 58, 20, 42]];
  // [age, shirt, hair, trousers]
  const LOOK = [
    [0, "#9fd4ff", "#caa27a", "#9fd4ff"], [1, "#8fd0ff", "#b78d63", "#8fd0ff"],
    [6, "#ffd166", "#8a5f3c", "#5b8bd9"], [14, "#7bd389", "#6b4a32", "#3f5f9a"],
    [22, "#ff8fb1", "#5a3b2e", "#3c4a78"], [30, "#2f3b68", "#5a3b2e", "#2f3b68"],
    [50, "#5d6a9a", "#4f3a30", "#3d4670"], [65, "#8a86b8", "#9c9c9c", "#4f557e"],
    [80, "#c9b6f2", "#efefef", "#6d6a9a"], [90, "#d4c4f7", "#fafafa", "#6d6a9a"],
  ];

  const SKIN = "#ffd9bf";
  const SVG = `<svg viewBox="-50 -210 100 210">
    <ellipse cx="0" cy="0" rx="26" ry="4.5" fill="rgba(0,0,0,.22)"/>
    <g id="pBob">
      <g id="pCane" opacity="0"><path d="M0 -2V-62" stroke="#8a5a3b" stroke-width="4" stroke-linecap="round"/><path d="M0 -62q0 -9 -9 -6" stroke="#8a5a3b" stroke-width="4" fill="none" stroke-linecap="round"/></g>
      <g class="leg legL"><rect id="pLegL" rx="5"/><rect id="pShoeL" rx="3" fill="#4a3d5c"/></g>
      <g class="leg legR"><rect id="pLegR" rx="5"/><rect id="pShoeR" rx="3" fill="#4a3d5c"/></g>
      <g id="pTorso">
        <rect id="pBody"/>
        <path id="pCollar" fill="#fff" opacity="0"/>
        <g id="pTie" opacity="0"><path d="M0 0L-9 -5V5zM0 0L9 -5V5z" fill="#e0245e"/><circle r="2.6" fill="#b3123f"/></g>
        <g class="arm armL"><rect id="pArmL" rx="5"/><circle id="pHandL" fill="${SKIN}"/></g>
        <g class="arm armR"><rect id="pArmR" rx="5"/><circle id="pHandR" fill="${SKIN}"/></g>
        <g id="pHead">
          <circle cx="-20" cy="3" r="4.2" fill="${SKIN}"/><circle cx="20" cy="3" r="4.2" fill="${SKIN}"/>
          <circle r="20" fill="${SKIN}"/>
          <path id="pHair" d="M-21 -2A21 21 0 0 1 21 -2Q15 -12 0 -8Q-15 -12 -21 -2Z"/>
          <path id="pTuft" d="M-1 -19q-3 -11 6 -11q-5 3 -2 10" fill="none" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="-11" cy="8" r="3.6" fill="#ff9ec4" opacity=".45"/><circle cx="11" cy="8" r="3.6" fill="#ff9ec4" opacity=".45"/>
          <g class="eyes"><circle id="pEyeL" cx="-7" cy="2" r="2.6" fill="#2b3a55"/><circle id="pEyeR" cx="7" cy="2" r="2.6" fill="#2b3a55"/><circle cx="-6.2" cy="1" r=".9" fill="#fff"/><circle cx="7.8" cy="1" r=".9" fill="#fff"/></g>
          <g class="eyes-closed" stroke="#2b3a55" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M-10 2q3 2.5 6 0M4 2q3 2.5 6 0"/></g>
          <path d="M-6 10Q0 16 6 10" stroke="#b5453b" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <g id="pWrinkles" opacity="0" stroke="rgba(60,40,40,.35)" stroke-width="1.2" fill="none" stroke-linecap="round"><path d="M-10 -9q10 -3 20 0"/><path d="M-17 5l-3 2M-17 8h-3M17 5l3 2M17 8h3"/></g>
          <g id="pGlasses" opacity="0" stroke="#5a4a6a" stroke-width="1.8" fill="rgba(255,255,255,.15)"><circle cx="-7" cy="2" r="6.2"/><circle cx="7" cy="2" r="6.2"/><path d="M-1 2h2"/></g>
          <g id="pHat" opacity="0"><path d="M-15 -13Q-14 -33 0 -33Q14 -33 15 -13Z" fill="#f3e1b0"/><rect x="-15" y="-18" width="30" height="5" fill="#b49cff"/><ellipse cx="0" cy="-13" rx="30" ry="5.5" fill="#ead59a"/></g>
        </g>
      </g>
    </g>
  </svg>`;

  let el, quip, ageEl, idleSince = 0, scalePx = 0.76;
  const A = (id, o) => { const e = document.getElementById(id); for (const k in o) e.setAttribute(k, o[k]); };
  const f = (v) => (+v).toFixed(2);

  function init() {
    el = U.$("#walker");
    el.insertAdjacentHTML("afterbegin", SVG);
    quip = U.$("#quip");
    ageEl = U.$("#agetxt");
  }

  function layout() { scalePx = el.getBoundingClientRect().height / 210; }

  function update(age, walking, now, respect) {
    const [legH, torsoH, headR, bw] = U.table(BODY, age);
    const [shirt, hair, pants] = U.table(LOOK, age);
    const lw = bw * 0.4, aw = bw * 0.22, ah = torsoH * 0.82;

    A("pLegL", { x: f(-bw * 0.46), y: f(-legH), width: f(lw), height: f(legH), fill: pants });
    A("pShoeL", { x: f(-bw * 0.46 - 2), y: -6, width: f(lw + 5), height: 6 });
    A("pLegR", { x: f(bw * 0.06), y: f(-legH), width: f(lw), height: f(legH), fill: pants });
    A("pShoeR", { x: f(bw * 0.06 - 1), y: -6, width: f(lw + 5), height: 6 });

    const hunch = U.smooth(58, 90, age) * 12;
    A("pTorso", { transform: `translate(0,${f(-legH + 5)}) rotate(${f(hunch)})` });
    A("pBody", { x: f(-bw / 2), y: f(-torsoH), width: f(bw), height: f(torsoH), rx: f(bw * 0.32), fill: shirt });

    const wed = U.smooth(20, 26, age) * (1 - U.smooth(40, 48, age));
    A("pCollar", { d: `M${f(-bw * 0.22)} ${f(-torsoH + 1)} L0 ${f(-torsoH * 0.58)} L${f(bw * 0.22)} ${f(-torsoH + 1)}Z`, opacity: f(wed) });
    A("pTie", { transform: `translate(0,${f(-torsoH + 8)})`, opacity: f(wed) });

    A("pArmL", { x: f(-bw / 2 - aw + 3), y: f(-torsoH + 7), width: f(aw), height: f(ah), fill: shirt });
    A("pHandL", { cx: f(-bw / 2 - aw / 2 + 3), cy: f(-torsoH + 7 + ah), r: f(aw * 0.62) });
    A("pArmR", { x: f(bw / 2 - 3), y: f(-torsoH + 7), width: f(aw), height: f(ah), fill: shirt });
    A("pHandR", { cx: f(bw / 2 - 3 + aw / 2), cy: f(-torsoH + 7 + ah), r: f(aw * 0.62) });

    A("pHead", { transform: `translate(0,${f(-torsoH - headR * 0.72)}) scale(${(headR / 20).toFixed(3)})` });
    A("pHair", { fill: hair, opacity: f(age < 2 ? 0.5 : 1 - U.smooth(62, 92, age) * 0.5) });
    A("pTuft", { stroke: hair, opacity: f(1 - U.smooth(2, 5, age)) });
    const er = f(2.6 + (1 - U.smooth(0, 8, age)) * 1.3);
    A("pEyeL", { r: er }); A("pEyeR", { r: er });
    A("pWrinkles", { opacity: f(U.smooth(42, 82, age)) });
    A("pGlasses", { opacity: f(U.smooth(48, 60, age)) });
    A("pHat", { opacity: f(U.smooth(70, 78, age)) });

    const handH = legH - 5 + torsoH - 7 - ah + aw * 0.4;
    A("pCane", { opacity: f(U.smooth(66, 78, age)), transform: `translate(${f(bw / 2 + aw / 2)},0) scale(1,${(Math.max(20, handH) / 62).toFixed(3)})` });

    el.classList.toggle("walking", walking);
    ageEl.textContent = age < 0.9 ? "newborn" : age < 1.5 ? "1 year old" : `${Math.round(age)} years`;

    const Q = PC.QUIPS.find((q) => age < q[0]);
    const txt = respect ? Q[2] : Q[1];
    if (walking) { idleSince = now; quip.classList.remove("show"); }
    else if (now - idleSince > 450) { if (quip.textContent !== txt) quip.textContent = txt; quip.classList.add("show"); }
    const figH = legH - 5 + torsoH + headR * 0.72 + headR * (1 + 0.65 * U.smooth(70, 78, age));
    quip.style.bottom = `${(figH * scalePx + 12).toFixed(0)}px`;
  }

  PC.person = { init, layout, update };
})();
