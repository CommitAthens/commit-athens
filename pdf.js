// Minimal fillable-PDF writer (A4, Helvetica, text fields). No dependencies.
// Text is stored as Latin-1, so every character must be below U+0100.
function buildApplicationPdf(universityName, questions) {
  const WIDTH = 595, HEIGHT = 842, MARGIN = 50;
  const escape = (s) => s.replace(/[\\()]/g, "\\$&");
  const pages = [];
  let page, y;

  function text(str, size, font = "F1") {
    page.content += `BT /${font} ${size} Tf ${MARGIN} ${y} Td (${escape(str)}) Tj ET\n`;
  }
  function newPage() {
    page = { content: "", fields: [] };
    pages.push(page);
    y = HEIGHT - MARGIN - 10;
  }
  function heading(str) {
    y -= 8;
    text(str, 13, "F2");
    y -= 24;
  }
  function question(label, boxHeight) {
    if (y - boxHeight - 30 < MARGIN) newPage();
    text(label, 11);
    y -= 6;
    const rect = [MARGIN, y - boxHeight, WIDTH - MARGIN, y];
    page.content += `0.6 G ${rect[0]} ${rect[1]} ${rect[2] - rect[0]} ${boxHeight} re S 0 G\n`;
    page.fields.push({ label, rect, multiline: boxHeight > 25 });
    y -= boxHeight + 20;
  }

  newPage();
  text(universityName, 20, "F2");
  y -= 22;
  text("Official Application for Admission", 12);
  y -= 26;
  heading("Part A: The normal questions");
  questions.normal.forEach((q) => question(q, 20));
  heading("Part B: The other questions");
  questions.random.forEach((q) => question(q, 44));
  question("Signature (or a small drawing of a signature)", 24);

  // Objects 1-5 are fixed; pages, streams and fields follow.
  const objects = [null, null, null, null, null];
  const add = (body) => objects.push(body) && objects.length;
  const font = (name) =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const pageRefs = [], fieldRefs = [];
  let fieldNumber = 0;

  for (const p of pages) {
    const stream = add(`<< /Length ${p.content.length} >>\nstream\n${p.content}endstream`);
    const pageId = add(null);
    const annots = p.fields.map((f) => {
      const id = add(
        `<< /Type /Annot /Subtype /Widget /FT /Tx /T (q${++fieldNumber}) /TU (${escape(f.label)}) ` +
        `/Rect [${f.rect.join(" ")}] /F 4 /Ff ${f.multiline ? 4096 : 0} ` +
        `/DA (/F1 11 Tf 0 g) /P ${pageId} 0 R >>`
      );
      fieldRefs.push(`${id} 0 R`);
      return `${id} 0 R`;
    });
    objects[pageId - 1] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] /Contents ${stream} 0 R ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Annots [${annots.join(" ")}] >>`;
    pageRefs.push(`${pageId} 0 R`);
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R /AcroForm 5 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${pages.length} >>`;
  objects[2] = font("Helvetica");
  objects[3] = font("Helvetica-Bold");
  objects[4] =
    `<< /Fields [${fieldRefs.join(" ")}] /NeedAppearances true ` +
    `/DR << /Font << /F1 3 0 R >> >> /DA (/F1 11 Tf 0 g) >>`;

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
