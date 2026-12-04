import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { PropKind } from "../types";

// The item the vendor holds. Each prop is built in its own "grip" frame:
//   palm: resting on an open palm. Prop +y is up off the palm, prop +z faces the player.
//   pole: held upright in a fist (umbrella, rolled rug, fan). Prop +y is the long axis; origin is where the fist closes.
//   hang: dangling from a fist (lantern). Origin at the top, prop hangs along -y.
// Vendor.ts maps those frames onto the hand.
export type Grip = "palm" | "pole" | "hang";

export interface HeldProp {
  object: THREE.Object3D;
  grip: Grip;
  /** 0 closed .. 1 open, for props that open when shown (umbrella, fan). */
  setOpen?: (t: number) => void;
}

const GLB: Partial<Record<PropKind, { file: string; grip: Grip; size: number; axis: "max" | "x" | "y" }>> = {
  camera: { file: "camera_01.glb", grip: "palm", size: 0.17, axis: "x" },
  chess: { file: "chess_set.glb", grip: "palm", size: 0.36, axis: "x" },
  lantern: { file: "brass_diya_lantern.glb", grip: "hang", size: 0.32, axis: "y" },
  teaset: { file: "tea_set_01.glb", grip: "palm", size: 0.34, axis: "x" },
  binoculars: { file: "vintage_binocular.glb", grip: "palm", size: 0.17, axis: "max" },
  compass: { file: "seadogs_compass.glb", grip: "palm", size: 0.11, axis: "max" },
};

export const PROP_URLS = Object.values(GLB).map((g) => `/models/props/${g!.file}`);

function normalise(root: THREE.Object3D, size: number, axis: "max" | "x" | "y", grip: Grip): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(root);
  const dim = box.getSize(new THREE.Vector3());
  const ref = axis === "x" ? dim.x : axis === "y" ? dim.y : Math.max(dim.x, dim.y, dim.z);
  const s = size / Math.max(ref, 1e-4);
  root.scale.multiplyScalar(s);
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
  if (grip === "palm") root.position.set(-c.x, -box.min.y * s, -c.z);
  else if (grip === "hang") root.position.set(-c.x, -box.max.y * s, -c.z);
  else root.position.set(-c.x, -box.min.y * s - dim.y * s * 0.25, -c.z);
  const wrap = new THREE.Group();
  wrap.add(root);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.frustumCulled = false;
  });
  return wrap;
}

export async function loadGlbProp(loader: GLTFLoader, url: string): Promise<THREE.Object3D> {
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

// ---- Canvas textures ---------------------------------------------------------------------------------------------

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function kilimTexture() {
  return canvasTexture(256, 512, (g) => {
    const bands = ["#8c2a1c", "#d9a441", "#2d3c5a", "#efe3c8", "#8c2a1c", "#3f6b4f", "#d9a441"];
    for (let i = 0; i < 16; i++) {
      g.fillStyle = bands[i % bands.length]!;
      g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = bands[(i + 3) % bands.length]!;
      for (let x = 0; x < 256; x += 32) {
        g.beginPath();
        g.moveTo(x, i * 32 + 16);
        g.lineTo(x + 16, i * 32 + 4);
        g.lineTo(x + 32, i * 32 + 16);
        g.lineTo(x + 16, i * 32 + 28);
        g.closePath();
        g.fill();
      }
    }
  });
}

function fanTexture() {
  return canvasTexture(512, 256, (g) => {
    g.fillStyle = "#b8322a";
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "#f1d7a6";
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.arc(80 + i * 60, 120 + Math.sin(i) * 30, 18 + (i % 3) * 6, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#2b1a12";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(40, 220);
    g.bezierCurveTo(160, 80, 300, 200, 470, 60);
    g.stroke();
  });
}

function azulejoTexture() {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = "#f3efe4";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#1f4fa3";
    g.fillStyle = "#1f4fa3";
    g.lineWidth = 3;
    for (let x = 0; x < 256; x += 32) {
      for (let y = 0; y < 128; y += 32) {
        g.beginPath();
        g.arc(x + 16, y + 16, 9, 0, Math.PI * 2);
        g.stroke();
        g.fillRect(x + 14, y + 14, 4, 4);
      }
    }
    g.fillStyle = "#e0a84b";
    g.fillRect(0, 56, 256, 8);
  });
}

function labelTexture(bg: string, fg: string, text: string, sub: string) {
  return canvasTexture(256, 384, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = fg;
    g.font = "bold 52px sans-serif";
    g.textAlign = "center";
    g.fillText(text, 128, 170);
    g.font = "28px sans-serif";
    g.fillText(sub, 128, 220);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(20, 20, 216, 344);
  });
}

function grilleTexture() {
  return canvasTexture(256, 160, (g) => {
    g.fillStyle = "#c9c2b2";
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = "#3a3a38";
    for (let x = 18; x < 150; x += 12) for (let y = 22; y < 140; y += 12) g.fillRect(x, y, 6, 6);
    g.fillStyle = "#1d1d1b";
    g.fillRect(170, 24, 66, 40);
    g.fillStyle = "#e0a84b";
    g.fillRect(176, 40, 54, 4);
    g.beginPath();
    g.fillStyle = "#6b5b45";
    g.arc(203, 110, 24, 0, Math.PI * 2);
    g.fill();
  });
}

// ---- Procedural props ------------------------------------------------------------------------------------------

function umbrella(): HeldProp {
  const group = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.55, side: THREE.DoubleSide });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.45 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, metalness: 0.9, roughness: 0.3 });
  // The fist closes just above the crook; the shaft runs up from there.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.85, 10), metal);
  shaft.position.y = 0.4;
  group.add(shaft);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 12), wood);
  handle.position.y = -0.03;
  group.add(handle);
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 10, 20, Math.PI), wood);
  crook.position.set(0.045, -0.09, 0);
  crook.rotation.z = Math.PI;
  group.add(crook);
  // The scratch the hero line is about: pale nicks on the handle.
  const scratchMat = new THREE.MeshStandardMaterial({ color: 0xd8c0a0, roughness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.03, 0.004), scratchMat);
    s.position.set(0.012 * Math.cos(i), -0.02 + i * 0.012, 0.014);
    s.rotation.z = 0.5 + i * 0.2;
    group.add(s);
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.06, 8), metal);
  tip.position.y = 0.85;
  group.add(tip);
  // Canopy: a cone whose radius goes from furled to open.
  const canopyGeo = new THREE.ConeGeometry(1, 1, 16, 1, true);
  const canopy = new THREE.Mesh(canopyGeo, black);
  group.add(canopy);
  const ribs = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 4), metal);
    r.position.y = -0.5;
    const holder = new THREE.Group();
    holder.rotation.y = (i / 8) * Math.PI * 2;
    const tilt = new THREE.Group();
    holder.add(tilt);
    tilt.add(r);
    ribs.add(holder);
  }
  group.add(ribs);
  const setOpen = (t: number) => {
    const e = t * t * (3 - 2 * t);
    const radius = 0.035 + e * 0.44;
    const height = 0.55 - e * 0.33;
    const top = 0.84;
    canopy.scale.set(radius, height, radius);
    canopy.position.y = top - height / 2;
    const rib = Math.hypot(radius, height);
    const ang = Math.atan2(radius, height);
    ribs.position.y = top;
    ribs.children.forEach((h) => {
      const tilt = h.children[0]!;
      tilt.rotation.x = ang;
      tilt.scale.y = rib;
    });
  };
  setOpen(0);
  return { object: group, grip: "pole", setOpen };
}

function rug(): HeldProp {
  const group = new THREE.Group();
  const tex = kilimTexture();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  roll.position.y = 0.16;
  group.add(roll);
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xefe3c8, roughness: 1 });
  for (const y of [-0.15, 0.47]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 24), fringeMat);
    f.position.y = y;
    group.add(f);
  }
  return { object: group, grip: "pole" };
}

function fan(): HeldProp {
  const group = new THREE.Group();
  const tex = fanTexture();
  const leafMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide });
  const stickMat = new THREE.MeshStandardMaterial({ color: 0x3b2516, roughness: 0.5 });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.008), stickMat);
  group.add(handle);
  const leaf = new THREE.Mesh(new THREE.BufferGeometry(), leafMat);
  leaf.position.y = 0.05;
  group.add(leaf);
  const inner = 0.07;
  const outer = 0.25;
  const setOpen = (t: number) => {
    const e = t * t * (3 - 2 * t);
    const spread = 0.12 + e * (Math.PI * 0.85);
    const g = new THREE.RingGeometry(inner, outer, 24, 1, Math.PI / 2 - spread / 2, spread);
    leaf.geometry.dispose();
    leaf.geometry = g;
  };
  setOpen(0);
  return { object: group, grip: "pole", setOpen };
}

function poncho(): HeldProp {
  const tex = labelTexture("#f2c230", "#1b1e22", "PONCHO", "ONE SIZE · 雨衣");
  const mats = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 2 ? { map: tex, roughness: 0.35 } : { color: 0xf2c230, roughness: 0.35 }));
  // Front face of a box is +z = index 4; lay the pack flat with its label up, top edge toward the vendor.
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, 0.19), [mats[0]!, mats[1]!, mats[2]!, mats[3]!, mats[4]!, mats[5]!]);
  pack.position.y = 0.0125;
  const g = new THREE.Group();
  g.add(pack);
  return { object: g, grip: "palm" };
}

function radio(): HeldProp {
  const tex = grilleTexture();
  const body = new THREE.MeshStandardMaterial({ color: 0x7a2e24, roughness: 0.5 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.04), [body, body, body, body, face, body]);
  box.position.y = 0.0475;
  const g = new THREE.Group();
  g.add(box);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 }));
  antenna.position.set(0.06, 0.16, -0.01);
  antenna.rotation.z = -0.3;
  g.add(antenna);
  return { object: g, grip: "palm" };
}

function sardine(): HeldProp {
  const tex = azulejoTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.05 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), mat);
  body.scale.set(2.3, 0.75, 0.32);
  body.position.y = 0.04;
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.05, 3), new THREE.MeshStandardMaterial({ color: 0x1f4fa3, roughness: 0.3 }));
  tail.rotation.z = Math.PI / 2;
  tail.scale.z = 0.25;
  tail.position.set(-0.13, 0.04, 0);
  g.add(tail);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshStandardMaterial({ color: 0x111111 }));
  eye.position.set(0.085, 0.048, 0.016);
  g.add(eye);
  // Stand it on its belly facing the player's left-right, so the side pattern faces the camera.
  g.rotation.y = -Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(g);
  return { object: wrap, grip: "palm" };
}

export async function buildProp(kind: PropKind, loader: GLTFLoader): Promise<HeldProp> {
  const spec = GLB[kind];
  if (spec) {
    try {
      const scene = await loadGlbProp(loader, `/models/props/${spec.file}`);
      return { object: normalise(scene, spec.size, spec.axis, spec.grip), grip: spec.grip };
    } catch {
      /* fall through to a plain box so the round still plays */
    }
  }
  switch (kind) {
    case "umbrella": return umbrella();
    case "rug": return rug();
    case "fan": return fan();
    case "poncho": return poncho();
    case "radio": return radio();
    case "sardine": return sardine();
    default: {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0x8b6b45 }));
      m.position.y = 0.04;
      const g = new THREE.Group();
      g.add(m);
      return { object: g, grip: "palm" };
    }
  }
}

/** Static dressing on the counter for each market. */
export const DECOR: Record<string, { file: string; size: number; at: [number, number, number]; rotY: number }[]> = {
  athens: [
    { file: "wooden_crate_02.glb", size: 0.42, at: [0.62, 0, 0.55], rotY: 0.4 },
    { file: "ceramic_vase_01.glb", size: 0.26, at: [-0.66, 0, 0.5], rotY: 0 },
  ],
  istanbul: [
    { file: "brass_pot_01.glb", size: 0.24, at: [0.6, 0, 0.55], rotY: 0.3 },
    { file: "brass_diya_lantern.glb", size: 0.22, at: [-0.62, 0, 0.5], rotY: 0.8 },
  ],
  taipei: [
    { file: "wooden_crate_02.glb", size: 0.38, at: [0.64, 0, 0.56], rotY: -0.3 },
  ],
  lisbon: [
    { file: "ceramic_vase_01.glb", size: 0.24, at: [0.62, 0, 0.52], rotY: 0 },
    { file: "wooden_crate_02.glb", size: 0.4, at: [-0.66, 0, 0.56], rotY: 0.2 },
  ],
};

export function normaliseDecor(scene: THREE.Object3D, size: number): THREE.Object3D {
  return normalise(scene, size, "max", "palm");
}
