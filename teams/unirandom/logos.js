// Original parody crests, drawn on a 64x64 grid and keyed by university id.
const shield = (fill, art) =>
  `<path d="M6 4h52v30c0 14-11 22-26 27C17 56 6 48 6 34z" fill="${fill}" stroke="#d4af52" stroke-width="2.5"/>${art}`;
const seal = (fill, art) =>
  `<circle cx="32" cy="32" r="29" fill="${fill}" stroke="#d4af52" stroke-width="2.5"/>` +
  `<circle cx="32" cy="32" r="24.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-dasharray="1.5 3"/>${art}`;
const words = (x, y, size, fill, str) =>
  `<text x="${x}" y="${y}" font-family="Georgia, serif" font-weight="bold" font-size="${size}" text-anchor="middle" fill="${fill}">${str}</text>`;
const book = (x, y, str) =>
  `<rect x="${x}" y="${y}" width="20" height="13" rx="1.5" fill="#fff"/><path d="M${x + 10} ${y}v13" stroke="#b9a77c"/>` +
  words(x + 10, y + 9.5, 7.5, "#222", str);

const LOGOS = {
  // Three books, none of them studied.
  barvard: shield("#8c1425", book(10, 12, "BAR") + book(34, 12, "VA") + book(22, 33, "RD")),
  // An open book under a layer of dripping fudge.
  oxfudge: shield("#0b2750",
    `<path d="M13 28q10-5 19 2q9-7 19-2v19q-10-4-19 2q-9-6-19-2z" fill="#fff"/><path d="M32 30v19" stroke="#0b2750" stroke-width="1.5"/>` +
    `<path d="M7.5 5.5h49V17q-3 0-4 5t-5 0t-6-3t-5 11t-6-4t-5-6t-6 5t-6-3t-6-5z" fill="#7a4a24"/>`),
  // A bridge that is only mostly there.
  cambridge: shield("#a51c30",
    `<path d="M28 6h8v18h20v8H36v26h-8V32H8v-8h20z" fill="#f4ecd8"/>` +
    `<path d="M10 49V37h19l-3 4 3 3q-8-1-10 5zM54 49V37H37l3 4-4 4q7-1 9 4z" fill="#23324d"/>`),
  // A noble tree in an obviously fake moustache.
  stanfraud: seal("#8c1515",
    `<path d="M32 9l13 17h-6l11 15H14l11-15h-6z" fill="#2f7d4a"/><path d="M29 41h6v12h-6z" fill="#c89a6a"/>` +
    `<circle cx="27" cy="27" r="2" fill="#fff"/><circle cx="37" cy="27" r="2" fill="#fff"/>` +
    `<path d="M32 33q-5-5-9 0t-8-2q1 9 9 7q5-1 8-3q3 2 8 3q8 2 9-7q-3 7-8 2t-9 0z" fill="#1b100b"/>`),
  // A steaming cup of research.
  mitea: seal("#2b2b30",
    `<path d="M25 22q-5-5 0-9M33 22q-5-6 0-12M41 22q-5-5 0-9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M18 26h29v9q0 12-14.500 12T18 35z" fill="#a31f34"/><path d="M47 29q9 0 6 6t-8 4" fill="none" stroke="#a31f34" stroke-width="3"/>` +
    `<path d="M17 50h31" stroke="#a9adb3" stroke-width="3"/>` + words(32.5, 38, 9, "#fff", "TEA")),
  // A megaphone at full volume.
  yell: shield("#00356b",
    `<path d="M13 25h9l19-12v36L22 37h-9z" fill="#fff"/><path d="M19 37h8l3 13h-7z" fill="#d4af52"/>` +
    `<path d="M45 23q5 8 0 16M50 18q9 13 0 26" fill="none" stroke="#d4af52" stroke-width="2.5" stroke-linecap="round"/>`),
  // Crossed out, as the name suggests.
  princetont: shield("#e77500",
    `<path d="M7.5 38L32 22l24.500 16v9L32 31 7.500 47z" fill="#16110d"/>` + words(32, 19, 12, "#16110d", "NOPE") +
    `<path d="M26 40l12 12M38 40L26 52" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`),
  // A crowned bee.
  colum: seal("#75aadb",
    `<path d="M22 21l1-11 5 6 4-8 4 8 5-6 1 11z" fill="#fff"/>` +
    `<ellipse cx="22" cy="30" rx="10" ry="6" fill="#fff" transform="rotate(30 22 30)"/><ellipse cx="42" cy="30" rx="10" ry="6" fill="#fff" transform="rotate(-30 42 30)"/>` +
    `<ellipse cx="32" cy="39" rx="11" ry="15" fill="#f6c32c"/><path d="M22 35h20M21 42h22M25 49h14" stroke="#1d1d1d" stroke-width="3.500"/>` +
    `<circle cx="28" cy="29" r="2" fill="#1d1d1d"/><circle cx="36" cy="29" r="2" fill="#1d1d1d"/>`),
  // A bone that overdid it.
  sorebone: shield("#4b2a63",
    `<g transform="translate(32 26) rotate(-35) scale(.85) translate(-32 -30)" fill="#f7f0df"><path d="M18 26h28v8H18z"/><circle cx="17" cy="25" r="6"/><circle cx="17" cy="35" r="6"/><circle cx="47" cy="25" r="6"/><circle cx="47" cy="35" r="6"/>` +
    `<rect x="27" y="23" width="10" height="14" rx="2" fill="#e9a58c"/><path d="M30 28h0M34 28h0M30 32h0M34 32h0" stroke="#7a3f2c" stroke-width="1.500" stroke-linecap="round"/></g>` +
    words(32, 52, 8, "#d4af52", "OUCH")),
  // An ear of corn, yelling optional.
  cornyell: seal("#b31b1b",
    `<ellipse cx="32" cy="29" rx="10" ry="19" fill="#f7c936"/>` +
    `<path d="M27 14v30M32 11v36M37 14v30M23 22h18M22 29h20M23 36h18" stroke="#c98f12"/>` +
    `<path d="M32 55Q13 49 18 27q4 17 14 21q10-4 14-21q5 22-14 28z" fill="#4c8c3a"/>`),
  // A moth drawn to a very small lamp.
  dartmoth: seal("#00693e",
    `<circle cx="32" cy="13" r="5" fill="#ffe58a"/>` +
    `<path d="M31 30Q17 12 10 23q-3 11 17 14q-15 3-11 12q7 8 15-9zM33 30q14-18 21-7q3 11-17 14q15 3 11 12q-7 8-15-9z" fill="#e8e1cc"/>` +
    `<ellipse cx="32" cy="36" rx="3.500" ry="13" fill="#6b5a45"/><path d="M31 24l-6-6M33 24l6-6" stroke="#e8e1cc" stroke-width="1.500"/>` +
    `<circle cx="18" cy="26" r="3" fill="#00693e"/><circle cx="46" cy="26" r="3" fill="#00693e"/>`),
  // A moon that has already gone to sleep.
  berklazy: seal("#003262",
    `<path d="M31 12a20 20 0 1 0 19 28q-16 5-22-7t3-21z" fill="#fdb515"/>` +
    `<path d="M22 31q3 3 6 0" fill="none" stroke="#003262" stroke-width="2" stroke-linecap="round"/>` +
    words(39, 31, 9, "#fff", "z") + words(45, 24, 12, "#fff", "Z") + words(50, 36, 7, "#fff", "z")),
};

const logoSvg = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true">${LOGOS[id]}</svg>`;
