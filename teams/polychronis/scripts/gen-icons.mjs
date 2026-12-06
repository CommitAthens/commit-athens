import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = await readFile(new URL("../public/images/polychronis.svg", import.meta.url));
const output = new URL("../public/icons/", import.meta.url);
await mkdir(output, { recursive: true });

function iconPath(filename) {
  return fileURLToPath(new URL(filename, output));
}

for (const size of [192, 512]) {
  await sharp(source).resize(size, size).png().toFile(iconPath(`polychronis-${size}.png`));
}

// Keep the portrait inside the central 80% safe circle on an opaque background.
const portrait = await sharp(source).resize(368, 368).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: "#FFF9F2" } })
  .composite([{ input: portrait, gravity: "centre" }])
  .removeAlpha()
  .png()
  .toFile(iconPath("polychronis-maskable.png"));
