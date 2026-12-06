// Fake upload, acceptance window, student portal and the sock minigame.
// Nothing is uploaded or read: choosing a PDF is enough to get in.

const SOCK_COURSE = "Advanced Sock Disappearance Theory";

const COURSE_EXCUSES = [
  "Lecturer is still looking for the room",
  "Cancelled due to weather indoors",
  "Waiting for the syllabus to hatch",
  "Postponed until further nap",
  "Enrolment form eaten by a pigeon",
  "Starts as soon as someone remembers",
];

const SOCK_LEVELS = [
  { clutter: 28, size: 70, covered: false, decoys: 2, place: "The Dormitory Floor" },
  { clutter: 65, size: 56, covered: true, decoys: 7, place: "The Basement Laundry Lab" },
  { clutter: 115, size: 46, covered: true, decoys: 14, place: "The Dryer Dimension" },
];

const MISSES = [
  "That is not the sock. That is barely laundry.",
  "Dr. Otto Pair sighs deeply.",
  "Close! Emotionally, not physically.",
  "You have found something else. Please put it back.",
  "The sock is laughing at you.",
];

const passed = new Set();
let level = 0;
let found = false;

function showScreen(id) {
  for (const screen of ["finder", "campus", "accepted", "portal", "degree"]) $(screen).hidden = screen !== id;
  window.scrollTo(0, 0);
}

function showAcceptance(fileName) {
  $("accepted-file").textContent = fileName;
  showScreen("accepted");
  $("accepted-close").focus();
}

function showPortal() {
  $("portal-logo").innerHTML = logoSvg(openUniversity.id);
  showScreen("portal");
  showDashboard();
}

function showDashboard() {
  const { title, classes } = SEMESTERS[0];
  $("portal-semester").textContent = title;
  const earned = classes.filter((c) => passed.has(c.name)).reduce((sum, c) => sum + c.credits, 0);
  const total = classes.reduce((sum, c) => sum + c.credits, 0);
  $("portal-credits").textContent = `${earned} / ${total} ECTS`;
  $("portal-progress").max = total;
  $("portal-progress").value = earned;

  $("portal-courses").replaceChildren(...classes.map((course, i) => {
    const playable = course.name === SOCK_COURSE;
    const done = passed.has(course.name);
    const card = element(playable ? "button" : "div",
      `tile${playable ? " playable" : ""}${done ? " done" : ""}`);
    const status = done ? "✓ Class passed" : playable ? "Start class →" : COURSE_EXCUSES[i];
    card.append(
      element("span", "tile-code", `BRV ${101 + i} · ${course.credits} ECTS`),
      element("span", "tile-name", course.name),
      element("span", "tile-teacher", course.instructor),
      element("span", "tile-status", status));
    if (playable) {
      card.type = "button";
      card.addEventListener("click", startSockGame);
    }
    const li = document.createElement("li");
    li.append(card);
    return li;
  }));

  $("game").hidden = true;
  $("dashboard").hidden = false;
}

// Sock drawn on a 40x40 grid: leg at the top, foot pointing right.
const SOCK_PATH = "M9 2H24V21L35 28Q40 34 34 38Q30 40 25 37L12 28Q9 26 9 22Z";
const sockShape = (fill, stripe) =>
  `<path d="${SOCK_PATH}" fill="${fill}" stroke="#2b2b33" stroke-width="1.2"/>` +
  `<path d="M9 8H24M9 14H24" stroke="${stripe}" stroke-width="3"/>`;
// The one we want is red with two white stripes. No other sock uses that pairing.
const WANTED_SOCK = sockShape("#d7263d", "#ffffff");
const DECOY_SOCKS = [
  ["#2667c9", "#ffffff"], ["#2f9e58", "#f2d648"], ["#f2d648", "#7a3fb0"],
  ["#f4f1ea", "#2667c9"], ["#7a3fb0", "#f29ac0"], ["#e8822c", "#2b2b33"],
];

// Other laundry, drawn around the origin.
const LAUNDRY = [
  (c) => `<path d="M-18-26L-6-30Q0-22 6-30L18-26L32-12L23-3L17-9V28H-17V-9L-23-3L-32-12Z" fill="${c}"/>`,
  (c) => `<rect x="-30" y="-18" width="60" height="36" rx="5" fill="${c}"/><path d="M-30-8H30M-30 8H30" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>`,
  (c) => `<path d="M-18-30H18L23 30H5L0-6L-5 30H-23Z" fill="${c}"/>`,
  (c) => `<path d="M-26-14H26L22 0Q6 4 5 18H-5Q-6 4-22 0Z" fill="${c}"/>`,
  (c) => `<circle r="19" fill="${c}"/><path d="M-14-6Q0 8 14-8M-12 10Q2-4 12 12" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="3"/>`,
];
const LAUNDRY_COLOURS = [
  "#8fa8c8", "#c9a27e", "#9db89a", "#d99a9a", "#b7a6d1",
  "#e6d8a8", "#7f8c9d", "#f0ece2", "#5f7f8f", "#c46b5a",
];

const between = (min, max) => min + Math.random() * (max - min);

function sockScene({ clutter, size, covered, decoys }) {
  const WIDTH = 600, HEIGHT = 420;
  const target = { x: between(size, WIDTH - size), y: between(size, HEIGHT - size) };
  const under = [], over = [];
  // Anything that could bury the wanted sock goes underneath it.
  const layer = (x, y, reach, art) =>
    (Math.hypot(x - target.x, y - target.y) < reach + size / 2 || Math.random() < 0.5 ? under : over).push(art);

  for (let i = 0; i < clutter; i++) {
    // A loose grid keeps the floor evenly messy at every level.
    const columns = Math.ceil(Math.sqrt(clutter * WIDTH / HEIGHT));
    const rows = Math.ceil(clutter / columns);
    const x = ((i % columns) + between(0, 1)) * (WIDTH / columns);
    const y = (Math.floor(i / columns) + between(0, 1)) * (HEIGHT / rows);
    const scale = between(0.8, 1.3);
    layer(x, y, 38 * scale,
      `<g transform="translate(${x} ${y}) rotate(${between(0, 360)}) scale(${scale})">${pick(LAUNDRY)(pick(LAUNDRY_COLOURS))}</g>`);
  }
  for (let i = 0; i < decoys; i++) {
    const x = between(20, WIDTH - 20), y = between(20, HEIGHT - 20);
    layer(x, y, size / 2,
      `<g transform="translate(${x} ${y}) rotate(${between(0, 360)}) scale(${size / 40}) translate(-20 -20)">${sockShape(...pick(DECOY_SOCKS))}</g>`);
  }

  // The cover only ever hides the foot, so the striped leg stays in view.
  const cover = covered
    ? `<path d="M18 27L44 22L47 44L21 46Z" fill="${pick(LAUNDRY_COLOURS)}" pointer-events="none"/>` : "";
  const wanted =
    `<g transform="translate(${target.x} ${target.y}) rotate(${between(-50, 50)}) scale(${size / 40}) translate(-20 -20)">` +
    `<g id="wanted-sock"><circle cx="19" cy="17" r="15" fill="transparent"/>${WANTED_SOCK}</g>${cover}</g>`;

  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="A messy pile of laundry hiding one red striped sock">` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#6e5a48"/>${under.join("")}${wanted}${over.join("")}</svg>`;
}

function startSockGame() {
  level = 0;
  $("dashboard").hidden = true;
  $("game").hidden = false;
  $("game-passed").hidden = true;
  $("game-play").hidden = false;
  showLevel();
  window.scrollTo(0, 0);
}

function showLevel() {
  found = false;
  const settings = SOCK_LEVELS[level];
  $("game-level").textContent = `Level ${level + 1} of ${SOCK_LEVELS.length}: ${settings.place}`;
  $("game-message").textContent = "Find the red sock with two white stripes.";
  $("game-next").hidden = true;
  $("game-board").innerHTML = sockScene(settings);
}

function passClass() {
  passed.add(SOCK_COURSE);
  $("game-level").textContent = `All ${SOCK_LEVELS.length} socks recovered`;
  $("game-play").hidden = true;
  $("game-passed").hidden = false;
  $("game-done").focus();
}

$("wanted-picture").innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${WANTED_SOCK}</svg>`;

// The upload button runs away from the mouse three times, then gives up.
const DODGES = ["70px -110px", "-70px 100px", "0px 0px"];
let dodged = 0;
$("upload").addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "mouse" || dodged >= DODGES.length) return;
  $("upload").style.translate = DODGES[dodged++];
});

$("upload").addEventListener("click", () => $("upload-file").click());
$("upload-file").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  if (!/\.pdf$/i.test(file.name)) {
    $("apply-status").textContent = "That is not a PDF. Barvard has some standards (one).";
    return;
  }
  showAcceptance(file.name);
});

$("accepted-x").addEventListener("click", showPortal);
$("accepted-close").addEventListener("click", showPortal);

$("game-board").addEventListener("click", (event) => {
  if (found) return;
  if (!event.target.closest("#wanted-sock")) {
    $("game-message").textContent = pick(MISSES);
    return;
  }
  found = true;
  $("wanted-sock").classList.add("found");
  if (level === SOCK_LEVELS.length - 1) {
    $("game-message").textContent = "Sock secured!";
    setTimeout(passClass, 900);
  } else {
    $("game-message").textContent = "You found it! The sock has already escaped to the next level.";
    $("game-next").hidden = false;
    $("game-next").focus();
  }
});
$("game-next").addEventListener("click", () => {
  level++;
  showLevel();
});
$("game-back").addEventListener("click", showDashboard);
$("game-done").addEventListener("click", showDashboard);
