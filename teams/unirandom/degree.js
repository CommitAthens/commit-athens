// The instant degree: a joke checkout that ends in a picture of a certificate.
// Nothing is paid, sent or stored.

const DEFAULT_GRADUATE = "Sir Reginald Waffle III";
let degreeCameFrom = "campus";
let graduate = DEFAULT_GRADUATE;

const escapeXml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// A self-contained SVG, so the same markup can be shown and saved as a picture.
function certificateSvg(name, payment, date) {
  const text = (y, size, content, extra = "") =>
    `<text x="400" y="${y}" font-size="${size}" ${extra}>${escapeXml(content)}</text>`;
  const signature = (x, scrawl, title) =>
    `<path d="M${x - 70} 497H${x + 70}" stroke="#1b0b3b" stroke-width="2"/>` +
    `<text x="${x}" y="490" font-size="21" font-style="italic" font-family="cursive">${scrawl}</text>` +
    `<text x="${x}" y="515" font-size="12">${title}</text>`;
  const corner = (x, y, art) => `<text x="${x}" y="${y}" font-size="38">${art}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 580" width="1600" height="1160" role="img" ` +
    `aria-label="Parody Barvard certificate for ${escapeXml(name)}" font-family="Georgia, serif" text-anchor="middle" fill="#1b0b3b">` +
    `<rect width="800" height="580" fill="#fff6d5"/>` +
    `<rect x="14" y="14" width="772" height="552" fill="none" stroke="#8c1425" stroke-width="12"/>` +
    `<rect x="30" y="30" width="740" height="520" fill="none" stroke="#c9a44c" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/>` +
    corner(70, 82, "🦆") + corner(730, 82, "🧦") + corner(70, 535, "🍕") + corner(730, 535, "🪟") +
    `<svg x="365" y="42" width="70" height="70" viewBox="0 0 64 64">${logoSvg("barvard")}</svg>` +
    text(146, 34, "BARVARD UNIVERSITY", 'font-weight="bold" letter-spacing="4" fill="#8c1425"') +
    text(178, 18, "Certificate of Having Probably Graduated", 'font-style="italic"') +
    text(216, 15, "This extremely official piece of rectangle certifies that") +
    text(266, 40, name, `class="graduate" font-weight="bold" fill="#6a16c9"`) +
    `<path d="M120 280H680" stroke="#c9a44c" stroke-width="2"/>` +
    text(310, 15, `bravely paid ${payment} and is hereby awarded the degree of`) +
    text(350, 28, "Bachelor of Applied Nonsense", 'font-weight="bold"') +
    text(380, 15, "with Highest Honours in Doing Absolutely None Of The Reading") +
    text(408, 13, `Awarded ${date}, after 0 lectures and 0 exams`) +
    signature(205, "Wanda Gaze", "Professor of Windows") +
    signature(595, "HONK", "The Dean (a goose)") +
    `<g transform="translate(400 462)">` +
    `<path d="M-22 25L-34 78L-17 68L-6 82L2 30ZM22 25L34 78L17 68L6 82L-2 30Z" fill="#d7263d"/>` +
    `<circle r="43" fill="#f2c43d" stroke="#a9801f" stroke-width="6" stroke-dasharray="6 3"/>` +
    `<text y="-4" font-size="13" font-weight="bold">TOTALLY</text>` +
    `<text y="14" font-size="13" font-weight="bold">LEGIT*</text></g>` +
    `<rect x="258" y="545" width="284" height="12" fill="#fff6d5"/>` +
    `<text x="400" y="555" font-size="9" font-family="sans-serif">*Not legit. A parody souvenir, not a real degree or qualification.</text>` +
    `</svg>`;
}

function showDegreeShop(from) {
  degreeCameFrom = from;
  $("degree-shop").hidden = false;
  $("degree-result").hidden = true;
  showScreen("degree");
}

function printDegree() {
  graduate = $("degree-name").value.trim() || DEFAULT_GRADUATE;
  const payment = document.querySelector('input[name="payment"]:checked').value;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  $("certificate").innerHTML = certificateSvg(graduate, payment, date);
  $("degree-shop").hidden = true;
  $("degree-result").hidden = false;
  fitName();
  window.scrollTo(0, 0);
  $("degree-download").focus({ preventScroll: true });
}

// Long names are squeezed to stay inside the border. Needs the certificate on screen.
function fitName() {
  const line = $("certificate").querySelector(".graduate");
  if (line.getComputedTextLength() <= 620) return;
  line.setAttribute("textLength", "620");
  line.setAttribute("lengthAdjust", "spacingAndGlyphs");
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Turns the certificate on screen into a PNG.
function downloadCertificate() {
  const markup = new XMLSerializer().serializeToString($("certificate").firstElementChild);
  const picture = new Image();
  picture.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    canvas.getContext("2d").drawImage(picture, 0, 0);
    canvas.toBlob((blob) => saveBlob(blob, "barvard-degree.png"), "image/png");
  };
  picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

for (const el of document.querySelectorAll("[data-degree]")) {
  el.addEventListener("click", () => showDegreeShop(el.dataset.degree));
}
$("degree-shop").addEventListener("submit", (event) => {
  event.preventDefault();
  printDegree();
});
$("degree-download").addEventListener("click", downloadCertificate);
$("degree-back").addEventListener("click", () => showScreen(degreeCameFrom));
