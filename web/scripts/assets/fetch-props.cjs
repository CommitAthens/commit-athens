// Downloads CC0 props from Poly Haven (1k glTF) and packs each into a small GLB (webp textures, simplified mesh).
// Run: NODE_PATH=$TMPDIR/tools/node_modules node web/scripts/assets/fetch-props.cjs <workDir> web/public/models/props
const fs = require("fs");
const path = require("path");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS } = require("@gltf-transform/extensions");
const { dedup, weld, simplify, textureCompress, prune, flatten, join } = require("@gltf-transform/functions");
const { MeshoptSimplifier } = require("meshoptimizer");
const sharp = require("sharp");

const PROPS = [
  ["Camera_01", 9000, 1024], ["chess_set", 16000, 1024], ["brass_diya_lantern", 8000, 512], ["tea_set_01", 12000, 1024],
  ["vintage_binocular", 9000, 512], ["seadogs_compass", 8000, 512], ["wooden_crate_02", 3000, 512], ["brass_pot_01", 3000, 512],
  ["ceramic_vase_01", 2500, 512],
];
const [work, out] = process.argv.slice(2);
async function dl(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}
(async () => {
  await MeshoptSimplifier.ready;
  fs.mkdirSync(out, { recursive: true });
  for (const [id, tris, tex] of PROPS) {
    try {
      const files = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
      const g = files.gltf["1k"].gltf;
      const dir = path.join(work, id);
      const main = path.join(dir, `${id}.gltf`);
      await dl(g.url, main);
      for (const [rel, inc] of Object.entries(g.include || {})) await dl(inc.url, path.join(dir, rel));
      const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
      const doc = await io.read(main);
      let count = 0;
      for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) count += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
      const ratio = Math.min(1, tris / count);
      await doc.transform(dedup(), flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [tex, tex], quality: 80 }), prune());
      const glb = await io.writeBinary(doc);
      fs.writeFileSync(path.join(out, `${id.toLowerCase()}.glb`), glb);
      console.log(id, Math.round(count), "->", Math.round(count * ratio), "tris,", Math.round(glb.length / 1024), "KB");
    } catch (e) { console.log(id, "FAILED", String(e).slice(0, 200)); }
  }
})();
