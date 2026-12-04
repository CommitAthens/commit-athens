/*
 * Converts Microsoft Rocketbox avatars (MIT) from FBX + TGA into compact GLB files
 * and packs the shared body animation clips into one binary file.
 *
 * Needs (kept outside the project): FBX2glTF, ffmpeg, and a node_modules folder with
 * @gltf-transform/core, @gltf-transform/functions, @gltf-transform/extensions, sharp.
 *
 *   NODE_PATH=<tools>/node_modules node convert-avatars.cjs <srcDir> <FBX2glTF binary> <workDir> <outDir>
 *
 * <srcDir> holds avNN/<Name>_facial.fbx + avNN/*.tga and anim/<clip>.fbx, downloaded from
 * https://github.com/microsoft/Microsoft-Rocketbox (Assets/Avatars/Adults, Assets/Animations).
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { NodeIO } = require("@gltf-transform/core");
const { prune, sparse, dedup } = require("@gltf-transform/functions");
const { EXTTextureWebP } = require("@gltf-transform/extensions");
const sharp = require("sharp");

const [srcDir, fbx2gltf, workDir, outDir] = process.argv.slice(2);
if (!srcDir || !fbx2gltf || !workDir || !outDir) {
  console.error("usage: convert-avatars.cjs <srcDir> <FBX2glTF> <workDir> <outDir>");
  process.exit(1);
}
fs.mkdirSync(workDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });

const KEEP_MORPH = /^(AA_VI_|AK_)/;
const BODY_BONE = /^Bip01( (Pelvis|Spine\d?|Neck|Head)| [LR] (Clavicle|UpperArm|Forearm|Hand|Finger\d+|Thigh|Calf|Foot|Toe0))?$/;

async function tgaToWebp(tga, size, quality) {
  const png = path.join(workDir, path.basename(tga, ".tga") + ".png");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tga, png]);
  const buf = await sharp(png).resize(size, null, { fit: "inside" }).webp({ quality, alphaQuality: 90 }).toBuffer();
  fs.unlinkSync(png);
  return buf;
}

async function convertAvatar(dir) {
  const id = path.basename(dir);
  const fbx = fs.readdirSync(dir).find((f) => f.endsWith("_facial.fbx"));
  const tex = (suffix) => {
    const f = fs.readdirSync(dir).find((n) => n.endsWith(suffix));
    return f ? path.join(dir, f) : null;
  };
  const base = path.join(workDir, id);
  execFileSync(fbx2gltf, ["-i", path.join(dir, fbx), "-o", base], { stdio: "ignore" });
  const io = new NodeIO().registerExtensions([EXTTextureWebP]);
  const doc = await io.read(path.join(base + "_out", id + ".gltf"));
  const root = doc.getRoot();
  doc.createExtension(EXTTextureWebP).setRequired(true);

  for (const anim of root.listAnimations()) anim.dispose();

  // Keep only the viseme and ARKit-style face shapes.
  for (const mesh of root.listMeshes()) {
    const names = (mesh.getExtras().targetNames || []).map((n) => String(n).replace(/^blendShape\d*\./, ""));
    const keepIdx = names.map((n, i) => (KEEP_MORPH.test(n) ? i : -1)).filter((i) => i >= 0);
    for (const prim of mesh.listPrimitives()) {
      const targets = prim.listTargets();
      targets.forEach((t, i) => {
        if (!keepIdx.includes(i)) prim.removeTarget(t);
      });
    }
    mesh.setWeights(keepIdx.map(() => 0));
    mesh.setExtras({ targetNames: keepIdx.map((i) => names[i].replace(/^(AA_VI_\d+_|AK_\d+_)/, (m) => (m.startsWith("AA") ? "viseme_" : ""))) });
  }

  const makeTex = async (file, size, quality, name) => {
    if (!file) return null;
    return doc.createTexture(name).setMimeType("image/webp").setImage(await tgaToWebp(file, size, quality));
  };
  const bodyColor = await makeTex(tex("_body_color.tga"), 1024, 82, "body_color");
  const bodyNormal = await makeTex(tex("_body_normal.tga"), 1024, 80, "body_normal");
  const headColor = await makeTex(tex("_head_color.tga"), 1024, 86, "head_color");
  const headNormal = await makeTex(tex("_head_normal.tga"), 1024, 80, "head_normal");
  const opacity = await makeTex(tex("_opacity_color.tga"), 1024, 84, "opacity_color");

  for (const mat of root.listMaterials()) {
    const n = mat.getName();
    mat.setMetallicFactor(0).setBaseColorFactor([1, 1, 1, 1]);
    if (/_body$/.test(n)) {
      mat.setBaseColorTexture(bodyColor).setNormalTexture(bodyNormal).setRoughnessFactor(0.85);
    } else if (/_head$/.test(n)) {
      mat.setBaseColorTexture(headColor).setNormalTexture(headNormal).setRoughnessFactor(0.62);
    } else if (/_opacity$/.test(n)) {
      mat.setBaseColorTexture(opacity).setRoughnessFactor(0.7).setAlphaMode("MASK").setAlphaCutoff(0.35).setDoubleSided(true);
    }
  }

  await doc.transform(prune(), dedup(), sparse());
  const glb = await io.writeBinary(doc);
  const out = path.join(outDir, `vendor_${id}.glb`);
  fs.writeFileSync(out, glb);
  console.log(out, (glb.length / 1024).toFixed(0) + " KB");
}

async function packAnimations(animDir) {
  const io = new NodeIO();
  const STEP = 2; // clips are baked at 30 fps and stored at 15 fps
  const fps = 30 / STEP;
  let bones = null;
  const clips = [];
  const chunks = [];
  let offset = 0;
  for (const f of fs.readdirSync(animDir).filter((n) => n.endsWith(".fbx")).sort()) {
    const name = path.basename(f, ".fbx");
    const base = path.join(workDir, "anim_" + name);
    execFileSync(fbx2gltf, ["-i", path.join(animDir, f), "-o", base, "--anim-framerate", "bake30"], { stdio: "ignore" });
    const doc = await io.read(path.join(base + "_out", "anim_" + name + ".gltf"));
    const anim = doc.getRoot().listAnimations()[0];
    const rot = new Map();
    let rootPos = null;
    let rootRest = null;
    let frames = 0;
    for (const ch of anim.listChannels()) {
      const node = ch.getTargetNode();
      if (!node) continue;
      const n = node.getName();
      if (!BODY_BONE.test(n)) continue;
      const s = ch.getSampler();
      const out = s.getOutput().getArray();
      if (ch.getTargetPath() === "rotation") {
        rot.set(n, out);
        frames = Math.max(frames, s.getInput().getCount());
      } else if (ch.getTargetPath() === "translation" && n === "Bip01") {
        rootPos = out;
        rootRest = node.getTranslation();
      }
    }
    if (!bones) bones = [...rot.keys()];
    const srcFrames = frames;
    frames = Math.ceil(srcFrames / STEP);
    const q = new Int16Array(frames * bones.length * 4);
    bones.forEach((b, bi) => {
      const arr = rot.get(b);
      for (let fr = 0; fr < frames; fr++) {
        for (let k = 0; k < 4; k++) {
          const v = arr ? arr[Math.min(fr * STEP, arr.length / 4 - 1) * 4 + k] : k === 3 ? 1 : 0;
          q[(fr * bones.length + bi) * 4 + k] = Math.round(Math.max(-1, Math.min(1, v)) * 32767);
        }
      }
    });
    // Root motion as millimetre offsets from the rest position.
    const p = new Int16Array(frames * 3);
    if (rootPos) {
      for (let fr = 0; fr < frames; fr++) {
        for (let k = 0; k < 3; k++) {
          const v = rootPos[Math.min(fr * STEP, rootPos.length / 3 - 1) * 3 + k] - rootRest[k];
          p[fr * 3 + k] = Math.round(Math.max(-30, Math.min(30, v)) * 1000);
        }
      }
    }
    clips.push({ name: name.replace(/^m_/, ""), frames, rot: offset, pos: offset + q.length });
    chunks.push(q, p);
    offset += q.length + p.length;
  }
  const json = Buffer.from(JSON.stringify({ fps, bones, clips }), "utf8");
  const pad = (4 - (json.length % 4)) % 4;
  const head = Buffer.alloc(4);
  head.writeUInt32LE(json.length + pad, 0);
  const data = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
  const out = path.join(outDir, "vendor_anims.bin");
  fs.writeFileSync(out, Buffer.concat([head, json, Buffer.alloc(pad, 0x20), data]));
  console.log(out, ((4 + json.length + pad + data.length) / 1024).toFixed(0) + " KB", clips.map((c) => `${c.name}:${c.frames}`).join(" "));
}

(async () => {
  if (!process.env.ANIMS_ONLY) {
    for (const d of fs.readdirSync(srcDir).filter((n) => /^av\d+$/.test(n)).sort()) {
      await convertAvatar(path.join(srcDir, d));
    }
  }
  await packAnimations(path.join(srcDir, "anim"));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
