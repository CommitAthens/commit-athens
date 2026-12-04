import { cp } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const packageDir = dirname(require.resolve("@mediapipe/tasks-vision"));

await cp(join(packageDir, "wasm"), new URL("../public/models/wasm/", import.meta.url), {
  recursive: true,
});
