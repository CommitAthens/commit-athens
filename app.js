const $ = (id) => document.getElementById(id);

const REJECTIONS = [
  "is closed because the dean is stuck in a revolving door.",
  "has been temporarily replaced by a car park.",
  "only accepts applications by trained owl.",
  "is on a gap year.",
  "lost its campus in a card game.",
  "is currently being repainted a slightly different beige.",
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Barvard is the only university that is actually open.
const openUniversity = UNIVERSITIES.find((u) => u.id === "barvard");

function button(label, onClick) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.addEventListener("click", onClick);
  return el;
}

function showCampus(university) {
  $("campus-logo").innerHTML = logoSvg(university.id);
  $("campus-name").textContent = university.name;
  $("campus-motto").textContent = university.motto;
  $("campus-about").replaceChildren(...university.about.map((text) => element("p", "", text)));
  $("apply-status").textContent = "";
  $("finder").hidden = true;
  $("campus").hidden = false;
  showSemester(0);
  window.scrollTo(0, 0);
}

// A class with details becomes a button that opens them; a plain name is just a row.
function classRow(course, code, id) {
  const li = document.createElement("li");
  const details = typeof course === "object";
  const row = element(details ? "button" : "div", "course");
  row.append(
    element("span", "course-code", code),
    element("span", "course-name", details ? course.name : course));
  li.append(row);
  if (!details) return li;

  const facts = element("dl", "course-facts");
  for (const [label, value] of [
    ["Instructor", course.instructor],
    ["Schedule", course.schedule],
    ["Location", course.room],
    ["Credits", course.credits],
  ]) {
    const fact = document.createElement("div");
    fact.append(element("dt", "", label), element("dd", "", value));
    facts.append(fact);
  }
  const panel = element("div", "course-details");
  panel.id = id;
  panel.hidden = true;
  panel.append(element("p", "", course.description), facts);

  row.type = "button";
  row.setAttribute("aria-expanded", "false");
  row.setAttribute("aria-controls", id);
  row.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    row.setAttribute("aria-expanded", String(!panel.hidden));
  });
  li.append(panel);
  return li;
}

function showSemester(index) {
  const { title, classes } = SEMESTERS[index];
  $("semester-title").textContent = title;
  const clickable = classes.some((course) => typeof course === "object");
  $("semester-meta").textContent =
    `${classes.length} courses${clickable ? " · select a course for details" : ""}`;
  $("class-list").replaceChildren(...classes.map((course, i) =>
    classRow(course, `BRV ${(index + 1) * 100 + i + 1}`, `course-${index}-${i}`)));
  [...$("semester-buttons").children].forEach((el, i) =>
    el.setAttribute("aria-pressed", String(i === index)));
}

function element(tag, className, text = "") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

$("uni-count").textContent = `${UNIVERSITIES.length} institutions listed`;

for (const university of shuffled(UNIVERSITIES)) {
  const logo = element("span", "logo");
  logo.innerHTML = logoSvg(university.id);
  const action = element("span", "card-action", "View campus");
  const details = element("span", "details");
  details.append(
    element("span", "uni-name", university.name),
    element("span", "uni-motto", university.motto),
    action);

  const card = button("", () => {
    if (university === openUniversity) return showCampus(university);
    card.classList.remove("closed");
    void card.offsetWidth; // restart the shake on repeat clicks
    card.classList.add("closed");
    action.textContent = "Closed";
    $("toast").textContent = `${university.name} ${pick(REJECTIONS)}`;
    $("toast").classList.add("show");
  });
  card.className = "card";
  card.append(logo, details);
  const li = document.createElement("li");
  li.append(card);
  $("uni-list").append(li);
}

SEMESTERS.forEach((_, i) =>
  $("semester-buttons").append(button(`Semester ${i + 1}`, () => showSemester(i))));

$("back").addEventListener("click", () => {
  $("toast").classList.remove("show");
  $("toast").textContent = "";
  $("campus").hidden = true;
  $("finder").hidden = false;
});

$("apply").addEventListener("click", () => {
  const bytes = buildApplicationPdf(openUniversity.name, APPLICATION_QUESTIONS);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "university-application.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("apply-status").textContent = "Your application has been downloaded. Fill it in with confidence.";
});
