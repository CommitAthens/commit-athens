import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const cream = "#FFF9F2";
const palettes = { hatch: "#BFE3FF", match: "#F7D6E0", dispatch: "#D9CCF2" };

function loadItems() {
  const output = mkdtempSync(join(tmpdir(), "polychronis-images-"));
  try {
    // A temporary config that extends the project's, so the `@/types` path alias resolves.
    const config = join(output, "tsconfig.json");
    writeFileSync(config, JSON.stringify({
      extends: join(root, "tsconfig.json"),
      compilerOptions: {
        module: "commonjs", moduleResolution: "node", outDir: output, rootDir: root,
        noEmit: false, incremental: false, skipLibCheck: true, plugins: [],
      },
      include: [], files: [join(root, "data/index.ts")],
    }));
    execFileSync(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", config], { cwd: root, stdio: "inherit" });
    return require(join(output, "data/index.js")).allItems;
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

function svg(width, height, illustration) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${illustration}
</svg>
`;
}

function trunk({ tags }, palette) {
  const wood = `hsl(${Math.round(24 + tags.elegance * 14)} 42% ${Math.round(79 - tags.elegance * 12)}%)`;
  return `
  <path d="M66 220V139a134 134 0 0 1 268 0v81Z" fill="${palette}"/>
  <ellipse cx="200" cy="228" rx="131" ry="15" fill="${palette}"/>
  <rect x="83" y="128" width="234" height="93" rx="24" fill="${wood}"/>
  <path d="M83 146v-13a27 27 0 0 1 27-27h180a27 27 0 0 1 27 27v13Z" fill="${wood}"/>
  <path d="M83 146h234m-218 46q43-12 77-3m49 10q31 5 75-8" fill="none" stroke="#AC806D" stroke-linecap="round" stroke-opacity=".58" stroke-width="2"/>
  <path d="M105 134a15 15 0 0 1 15-15h160" fill="none" stroke="${cream}" stroke-opacity=".65" stroke-width="3" stroke-linecap="round"/>
  ${tags.elegance > 0.6 ? '<path d="M183 158v7a9 9 0 0 0 9 9h16a9 9 0 0 0 9-9v-7" fill="none" stroke="#F7DB97" stroke-width="6" stroke-linecap="round"/>' : ""}
  ${tags.smile > 0.6 ? '<path d="M132 106h11v115h-11Z" fill="#F2C6D9"/><path d="M137 108c-35 3-32-30-10-15l10 15 11-15c22-15 25 18-11 15l-12 18m12-18 12 18" fill="none" stroke="#F2C6D9" stroke-width="6" stroke-linecap="round"/>' : ""}`;
}

function soil({ name, tags }, palette) {
  const tones = [
    [/clay/i, "#BB8077"],
    [/pumice|ash|granite/i, "#A19DAF"],
    [/forest|loam/i, "#A58170"],
    [/limestone/i, "#C2B2A6"],
    [/sand|citrus/i, "#D5B483"],
  ];
  const earth = tones.find(([pattern]) => pattern.test(name))?.[1] ?? "#BE9A85";
  const layer = Math.round(153 - tags.drama * 17);
  return `
  <rect x="43" y="34" width="314" height="232" rx="24" fill="${palette}"/>
  <rect x="53" y="44" width="294" height="212" rx="17" fill="none" stroke="${cream}" stroke-width="2"/>
  <ellipse cx="154" cy="222" rx="72" ry="9" fill="#BDAED6"/>
  <path d="M96 105h116l-8 95a17 17 0 0 1-17 16h-66a17 17 0 0 1-17-16Z" fill="${cream}"/>
  <clipPath id="glass"><path d="M101 110h106l-8 90a12 12 0 0 1-12 11h-66a12 12 0 0 1-12-11Z"/></clipPath>
  <g clip-path="url(#glass)">
    <path d="M96 ${layer}q29-13 59 0t59 0v71H96Z" fill="${earth}"/>
    <path d="M96 175q29 8 59 0t59 0v49H96Z" fill="#F1D4AA" opacity=".8"/>
    <path d="M96 194q29-9 59 0t59 0v30H96Z" fill="${earth}"/>
    <path d="m113 119 6 72" fill="none" stroke="${cream}" stroke-width="4" stroke-linecap="round" opacity=".65"/>
  </g>
  <rect x="93" y="97" width="122" height="13" rx="6" fill="#F4E4D6"/>
  <circle cx="271" cy="150" r="36" fill="${cream}"/>
  <circle cx="282" cy="141" r="7" fill="#F1D59B"/>
  <path d="m244 163 16-21 16 21 9-12 13 12Z" fill="${earth}"/>
  <path d="M246 171h50m-39 8h28" stroke="${earth}" stroke-width="2" stroke-linecap="round"/>`;
}

function venue({ tags }, palette) {
  const facade = `hsl(${Math.round(16 + tags.smile * 20)} 55% ${Math.round(81 + tags.elegance * 12)}%)`;
  const roof = Math.round(109 - tags.drama * 28);
  return `
  <defs>
    <linearGradient id="coast" x2="0%" y2="100%">
      <stop stop-color="${palette}"/>
      <stop offset=".57" stop-color="${cream}"/>
      <stop offset=".58" stop-color="#BFE3FF"/>
      <stop offset="1" stop-color="#CAE9DF"/>
    </linearGradient>
  </defs>
  <rect x="23" y="22" width="354" height="256" rx="24" fill="url(#coast)"/>
  <circle cx="299" cy="86" r="25" fill="#FAE5B5"/>
  <path d="M23 171q59-68 140-3 42 21 83 11 68-17 131-2" fill="#BFCFDB"/>
  <path d="M47 231h306l15 18H32Z" fill="#E8D8CF"/>
  <path d="M83 231V126h234v105Z" fill="${facade}"/>
  <path d="M73 130 200 ${roof}l127 ${130 - roof}Z" fill="#D9A5AE"/>
  <path d="M106 231v-55a22 22 0 0 1 44 0v55m28 0v-55a22 22 0 0 1 44 0v55m28 0v-55a22 22 0 0 1 44 0v55" fill="#AABFCD"/>
  <path d="M128 155v75m72-75v75m72-75v75" stroke="${cream}" stroke-width="2"/>
  ${tags.energy > 0.6 ? '<path d="M77 130q123 68 246 0" fill="none" stroke="#B78796" stroke-width="2"/><g fill="#FBE6A8" stroke="#D9A976"><circle cx="105" cy="144" r="4"/><circle cx="150" cy="158" r="4"/><circle cx="200" cy="165" r="4"/><circle cx="250" cy="158" r="4"/><circle cx="295" cy="144" r="4"/></g>' : ""}`;
}

function avatar() {
  return svg(256, 256, `
  <rect width="256" height="256" rx="48" fill="${cream}"/>
  <circle cx="128" cy="128" r="106" fill="${palettes.hatch}"/>
  <path d="M41 226c3-35 38-61 87-61s84 26 87 61Z" fill="#A9ADC9"/>
  <path d="m100 172 28 10 28-10-11 54h-34Z" fill="${cream}"/>
  <path d="M98 140h60v34q-30 24-60 0Z" fill="#E8AE93"/>
  <ellipse cx="77" cy="119" rx="11" ry="15" fill="#E8AE93"/>
  <ellipse cx="179" cy="119" rx="11" ry="15" fill="#E8AE93"/>
  <path d="M77 99a51 51 0 0 1 102 0v21c0 29-20 51-51 51s-51-22-51-51Z" fill="#F3C3A8"/>
  <path d="M77 115C61 75 82 48 109 46c24-14 56-3 69 14 12 16 9 33 1 53l-9-24c-25-1-45-11-55-27-6 16-17 25-32 31Z" fill="#9591A8"/>
  <path d="M88 75c8-12 16-16 26-18m16-3c16 0 32 10 38 20" fill="none" stroke="#C9C5D4" stroke-width="4" stroke-linecap="round"/>
  <path d="M93 105q8-5 17-2m36 0q9-3 17 2m-71 17 7 3m65-3-7 3" fill="none" stroke="#BA887D" stroke-width="2" stroke-linecap="round"/>
  <path d="M97 115q5-6 10 0m42 0q5-6 10 0m-41 35q10 8 20 0" fill="none" stroke="#78637C" stroke-width="3" stroke-linecap="round"/>
  <path d="M128 135c-9-9-14-2-26 1 6 11 18 9 26 3 8 6 20 8 26-3-12-3-17-10-26-1Z" fill="#8B829A"/>
  <path d="m128 185-17-7v19l17-7 17 7v-19Z" fill="#B17D9F"/>
  <path d="M92 177 76 189l16 8-8 7 16 22m64-49 16 12-16 8 8 7-16 22" fill="none" stroke="#878CA9" stroke-width="2"/>
  <g fill="none" stroke="#F9DF9D" stroke-width="3" stroke-linecap="round">
    <circle cx="186" cy="200" r="4"/><path d="m183 203-8 8m3-3 3 3m-6 0 2 2"/>
  </g>`);
}

const illustrations = { coffin: trunk, soil, venue };
const output = join(root, "public/images");
const files = new Map([["polychronis.svg", avatar()]]);
for (const item of loadItems()) {
  const filename = `${item.id}.svg`;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id) || files.has(filename)) {
    throw new Error(`Invalid or duplicate image ID: ${item.id}`);
  }
  const palette = palettes[item.category];
  const illustrate = illustrations[item.kind];
  if (!palette || !illustrate) {
    throw new Error(`No image style for ${item.category}/${item.kind}`);
  }
  files.set(filename, svg(400, 300, `
  <rect width="400" height="300" fill="${cream}"/>${illustrate(item, palette)}`));
}

mkdirSync(output, { recursive: true });
for (const [filename, contents] of files) {
  writeFileSync(join(output, filename), contents);
}
