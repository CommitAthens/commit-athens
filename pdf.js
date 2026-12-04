// Minimal fillable-PDF writer (A4, standard fonts, text fields). No dependencies.
// Text is stored as Latin-1, so every character must be below U+0100.
function buildApplicationPdf(university, questions, answers = {}) {
  const WIDTH = 595, HEIGHT = 842, MARGIN = 48, INNER = WIDTH - 2 * MARGIN;
  const BOTTOM = 62; // content stays above the footer
  const NAVY = "0.059 0.106 0.200", GOLD = "0.788 0.643 0.298", CRIMSON = "0.549 0.078 0.145";
  const INK = "0.090 0.133 0.231", GREY = "0.380 0.420 0.510", WHITE = "1 1 1";
  const FONTS = {
    F1: "Helvetica", F2: "Helvetica-Bold", F3: "Times-Roman", F4: "Times-Bold", F5: "Times-Italic",
  };
  const escape = (s) => s.replace(/[\\()]/g, "\\$&");
  const pages = [];
  let page, y;

  const draw = (ops) => (page.content += ops + "\n");
  function text(str, x, baseline, size, font = "F1", color = INK) {
    draw(`BT ${color} rg /${font} ${size} Tf ${x} ${baseline} Td (${escape(str)}) Tj ET`);
  }
  const fill = (x, bottom, w, h, color) => draw(`${color} rg ${x} ${bottom} ${w} ${h} re f`);

  // The Barvard crest from logos.js, redrawn with PDF operators on the same 64x64 grid.
  function crest(x, top, size) {
    const s = size / 64;
    draw(`q ${s} 0 0 ${-s} ${x} ${top} cm`); // flips the y axis to match SVG
    draw(`${CRIMSON} rg ${GOLD} RG 2.5 w 6 4 m 58 4 l 58 34 l 58 48 47 56 32 61 c 17 56 6 48 6 34 c h B`);
    // Widths are the Times-Bold advance widths, used to centre the lettering.
    for (const [bx, by, str, width] of [[10, 12, "BAR", 2.111], [34, 12, "VA", 1.444], [22, 33, "RD", 1.444]]) {
      draw(`${WHITE} rg ${bx} ${by} 20 13 re f 0.725 0.655 0.486 RG 1 w ${bx + 10} ${by} m ${bx + 10} ${by + 13} l S`);
      draw(`BT 0.133 g /F4 7.5 Tf 1 0 0 -1 ${bx + 10 - (width * 7.5) / 2} ${by + 9.5} Tm (${str}) Tj ET`);
    }
    draw("Q");
  }

  function newPage() {
    page = { content: "", fields: [] };
    pages.push(page);
    const first = pages.length === 1;
    const band = first ? 118 : 56;
    fill(0, HEIGHT - band, WIDTH, band, NAVY);
    fill(0, HEIGHT - band - 3, WIDTH, 3, GOLD);
    if (first) {
      crest(MARGIN, HEIGHT - 20, 78);
      text(university.name, MARGIN + 96, HEIGHT - 55, 30, "F4", WHITE);
      text(university.motto, MARGIN + 96, HEIGHT - 76, 12, "F5", GOLD);
      text("OFFICE OF ADMISSIONS", MARGIN + 96, HEIGHT - 94, 8, "F2", "0.720 0.760 0.850");
      y = HEIGHT - band - 38;
      text("Application for Admission", MARGIN, y, 19, "F4");
      y -= 17;
      text("We completed every field for you. Corrections are possible but not encouraged.", MARGIN, y, 9, "F1", GREY);
      y -= 14;
    } else {
      crest(MARGIN, HEIGHT - 9, 38);
      text(university.name, MARGIN + 48, HEIGHT - 33, 15, "F4", WHITE);
      text("Application for Admission (continued)", MARGIN + 48, HEIGHT - 46, 9, "F5", GOLD);
      y = HEIGHT - band - 16;
    }
  }
  function ensure(height) {
    if (y - height < BOTTOM) newPage();
  }
  function section(title, firstBlock) {
    ensure(36 + firstBlock);
    y -= 24;
    text(title.toUpperCase(), MARGIN, y, 10, "F2", CRIMSON);
    y -= 7;
    fill(MARGIN, y, INNER, 0.75, GOLD);
    y -= 8;
  }
  function field(label, x, top, w, h) {
    draw(`0.965 0.972 0.986 rg 0.780 0.800 0.860 RG 0.75 w ${x} ${top - h} ${w} ${h} re B`);
    page.fields.push({ label, value: answers[label] || "", rect: [x, top - h, x + w, top], multiline: h > 25 });
  }
  // Short answers, two to a row.
  function shortQuestions(labels) {
    const GAP = 18, w = (INNER - GAP) / 2;
    labels.forEach((label, i) => {
      if (i % 2 === 0) ensure(42);
      const x = MARGIN + (i % 2) * (w + GAP);
      text(label, x, y - 9, 9, "F2", GREY);
      field(label, x, y - 14, w, 22);
      if (i % 2 === 1 || i === labels.length - 1) y -= 44;
    });
  }
  function longQuestion(label, number) {
    ensure(74);
    text(`${number}.`, MARGIN, y - 12, 10.5, "F4", CRIMSON);
    text(label, MARGIN + 18, y - 12, 10.5, "F3");
    field(label, MARGIN + 18, y - 19, INNER - 18, 46);
    y -= 76;
  }

  // Splits an answer into lines for a box, allowing 5.6pt per character of 11pt Helvetica.
  function wrap(value, width) {
    const max = Math.floor((width - 8) / 5.6);
    const lines = [""];
    for (const word of value.split(" ")) {
      const line = lines[lines.length - 1];
      if (line && line.length + 1 + word.length > max) lines.push(word);
      else lines[lines.length - 1] = line ? `${line} ${word}` : word;
    }
    return lines;
  }

  newPage();
  section("Applicant information", 44);
  shortQuestions(questions.normal);
  section("Supplementary questions", 76);
  questions.random.forEach((q, i) => longQuestion(q, i + 1));
  section("Declaration", 72);
  text("I confirm that the answers above are mine, including the ones that make sense.", MARGIN, y - 11, 10, "F5");
  y -= 24;
  text("Signature (or a small drawing of a signature)", MARGIN, y - 9, 9, "F2", GREY);
  field("Signature", MARGIN, y - 14, 320, 24);
  text("Date", MARGIN + 340, y - 9, 9, "F2", GREY);
  field("Date", MARGIN + 340, y - 14, INNER - 340, 24);

  pages.forEach((p, i) => {
    page = p;
    fill(MARGIN, 42, INNER, 0.75, GOLD);
    text(`${university.name}  ·  Office of Admissions`, MARGIN, 28, 8, "F1", GREY);
    text(`Page ${i + 1} of ${pages.length}`, WIDTH - MARGIN - 44, 28, 8, "F1", GREY);
  });

  // Catalog, page tree and form come first, then fonts, then pages, streams and fields.
  const objects = [null, null, null];
  const add = (body) => objects.push(body) && objects.length;
  const fontRefs = Object.entries(FONTS).map(([key, name]) =>
    `/${key} ${add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`)} 0 R`
  ).join(" ");
  const pageRefs = [], fieldRefs = [];
  let fieldNumber = 0;

  for (const p of pages) {
    const stream = add(`<< /Length ${p.content.length} >>\nstream\n${p.content}endstream`);
    const pageId = add(null);
    const annots = p.fields.map((f) => {
      // A drawn appearance shows the answer even in viewers that do not redraw forms.
      const [left, bottom, right, top] = f.rect;
      const w = right - left, h = top - bottom;
      const baseline = f.multiline ? h - 14 : h / 2 - 4;
      const shown = wrap(f.value, w).map((line, i) =>
        `BT /F1 11 Tf 0 g 4 ${baseline - i * 14} Td (${escape(line)}) Tj ET`).join("\n");
      const content = `/Tx BMC\nq 0 0 ${w} ${h} re W n\n${shown}\nQ\nEMC\n`;
      const appearance = add(
        `<< /Type /XObject /Subtype /Form /BBox [0 0 ${w} ${h}] /Resources << /Font << ${fontRefs} >> >> ` +
        `/Length ${content.length} >>\nstream\n${content}endstream`);
      const id = add(
        `<< /Type /Annot /Subtype /Widget /FT /Tx /T (q${++fieldNumber}) /TU (${escape(f.label)}) ` +
        `/Rect [${f.rect.join(" ")}] /F 4 /Ff ${f.multiline ? 4096 : 0} ` +
        `/V (${escape(f.value)}) /AP << /N ${appearance} 0 R >> /DA (/F1 11 Tf 0 g) /P ${pageId} 0 R >>`
      );
      fieldRefs.push(`${id} 0 R`);
      return `${id} 0 R`;
    });
    objects[pageId - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Contents ${stream} 0 R ` +
      `/Resources << /Font << ${fontRefs} >> >> /Annots [${annots.join(" ")}] >>`;
    pageRefs.push(`${pageId} 0 R`);
  }

  objects[0] = `<< /Type /Catalog /Pages 2 0 R /AcroForm 3 0 R /Lang (en) >>`;
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${pages.length} >>`;
  objects[2] =
    `<< /Fields [${fieldRefs.join(" ")}] /NeedAppearances true ` +
    `/DR << /Font << ${fontRefs} >> >> /DA (/F1 11 Tf 0 g) >>`;

  let pdf = "%PDF-1.7\n";
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}
