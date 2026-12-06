// Copies MediaPipe wasm into public/ and downloads the hand model, so the demo
// does not depend on a CDN. Runs on `npm install` (postinstall). Safe to re-run.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";

const OUT = "public/mediapipe";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

mkdirSync(OUT, { recursive: true });
cpSync("node_modules/@mediapipe/tasks-vision/wasm", `${OUT}/wasm`, {
  recursive: true,
});

const modelPath = `${OUT}/hand_landmarker.task`;
if (!existsSync(modelPath)) {
  try {
    const res = await fetch(MODEL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log("[setup-assets] downloaded hand model");
  } catch (err) {
    console.warn(
      `[setup-assets] could not download hand model (${err.message}); app falls back to the CDN`,
    );
  }
}
console.log("[setup-assets] MediaPipe assets ready in public/mediapipe");
