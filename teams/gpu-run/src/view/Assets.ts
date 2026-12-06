/**
 * Φόρτωση των μοντέλων GLB και κατασκευή του σκελετού του ήρωα.
 *
 * Το γλυπτό του ήρωα κόπηκε εκτός παιχνιδιού σε οκτώ κομμάτια, καθένα με το
 * κέντρο περιστροφής του στο μηδέν. Εδώ ξαναχτίζεται η ιεραρχία ώστε να
 * δέχεται τις ίδιες πόζες με τους υπόλοιπους χαρακτήρες. Αν κάτι λείψει, το
 * παιχνίδι συνεχίζει με τον διαδικαστικό χαρακτήρα.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Rig } from './Characters.ts';

export interface RigInfo {
  height: number; axisX: number; hipY: number; shoulderY: number;
  neckY: number; kneeY: number;
}

export interface Assets {
  hero: THREE.Group | null;
  heroRig: RigInfo | null;
  chip: THREE.Group | null;
  server: THREE.Group | null;
  wife: THREE.Group | null;
  floralChaser: THREE.Group | null;
}

const BASE = './';   // σχετικό, ώστε να δουλεύει και από υποφάκελο

/** Ενσωματωμένα μοντέλα, όταν το παιχνίδι τρέχει ως ένα αρχείο χωρίς δίκτυο. */
interface Embedded { [file: string]: string }
const embedded = (): Embedded | null =>
  (window as unknown as { __GPURUN_MODELS?: Embedded }).__GPURUN_MODELS ?? null;

function b64ToBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

async function loadOne(loader: GLTFLoader, file: string): Promise<THREE.Group | null> {
  const emb = embedded();
  try {
    if (emb && emb[file]) {
      const buf = b64ToBuffer(emb[file]);
      const gltf = await new Promise<{ scene: THREE.Group }>((res, rej) =>
        loader.parse(buf, '', res as never, rej));
      return gltf.scene;
    }
    const gltf = await loader.loadAsync(`${BASE}models/${file}`);
    return gltf.scene;
  } catch (e) {
    console.warn('[GPU RUN] δεν φορτώθηκε', file, e);
    return null;
  }
}

export async function loadAssets(onProgress?: (p: number) => void): Promise<Assets> {
  const loader = new GLTFLoader();
  const out: Assets = { hero: null, heroRig: null, chip: null, server: null, wife: null, floralChaser: null };
  const files: [keyof Assets, string][] = [
    ['hero', 'hero-rigged.glb'], ['chip', 'chip.glb'],
    ['server', 'server.glb'], ['wife', 'wife.glb'], ['floralChaser', 'floral-chaser.glb']
  ];
  let done = 0;
  for (const [key, file] of files) {
    (out[key] as THREE.Group | null) = await loadOne(loader, file);
    onProgress?.(++done / (files.length + 1));
  }
  try {
    const emb = embedded();
    if (emb && emb['hero-rig.json']) {
      out.heroRig = JSON.parse(atob(emb['hero-rig.json']));
    } else {
      const r = await fetch(`${BASE}models/hero-rig.json`);
      if (r.ok) out.heroRig = await r.json();
    }
  } catch { /* χωρίς αυτό δεν χτίζεται ο σκελετός του ήρωα */ }
  onProgress?.(1);
  return out;
}

/** Παίρνει ένα κομμάτι του γλυπτού με το όνομά του. */
function part(src: THREE.Group, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  src.traverse(o => {
    if (found) return;
    if (o.name === name || o.name.startsWith(name + '_') || o.name === `${name}_0`) found = o;
  });
  if (!found) {
    // το trimesh δίνει ονόματα τύπου "geometry_0"· δοκιμάζουμε και το userData
    src.traverse(o => { if (!found && (o as THREE.Mesh).isMesh && o.userData?.name === name) found = o; });
  }
  return found;
}

const bone = (parent: THREE.Object3D, x: number, y: number): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  parent.add(g);
  return g;
};

/**
 * Χτίζει σκελετό συμβατό με το poseRig από τα κομμάτια του γλυπτού.
 * Επιστρέφει null αν λείπουν κομμάτια, ώστε ο καλών να πέσει στον εφεδρικό.
 */
export function buildHeroRig(src: THREE.Group, info: RigInfo): Rig | null {
  const names = ['head', 'torso', 'armL', 'armR', 'legL', 'legR', 'shinL', 'shinR'];
  const pieces: Record<string, THREE.Object3D> = {};
  for (const n of names) {
    const p = part(src, n);
    if (!p) { console.warn('[GPU RUN] λείπει το κομμάτι', n); return null; }
    pieces[n] = p;
  }

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // ισχία στο ύψος που βρέθηκε στο γλυπτό· το x μηδενίζεται ώστε ο
  // χαρακτήρας να είναι κεντραρισμένος στη λωρίδα του
  const hips = bone(body, 0, info.hipY);
  const chest = bone(hips, 0, info.shoulderY - 0.03 - info.hipY);
  const head = bone(chest, 0, info.neckY - (info.shoulderY - 0.03));
  const armL = bone(chest, -0.22, 0);
  const armR = bone(chest, 0.22, 0);
  const legL = bone(hips, -0.085, 0);
  const legR = bone(hips, 0.085, 0);
  const shinL = bone(legL, 0, info.kneeY - info.hipY);
  const shinR = bone(legR, 0, info.kneeY - info.hipY);
  // ο σκελετός του γλυπτού δεν έχει αγκώνες: κενοί κόμβοι ώστε οι πόζες
  // να εφαρμόζονται χωρίς ειδική περίπτωση
  const foreL = bone(armL, 0, 0);
  const foreR = bone(armR, 0, 0);

  const attach = (b: THREE.Group, name: string) => {
    const p = pieces[name];
    p.position.set(0, 0, 0);
    p.rotation.set(0, 0, 0);
    (p as THREE.Mesh).castShadow = true;
    b.add(p);
  };
  attach(hips, 'torso');
  attach(head, 'head');
  attach(armL, 'armL'); attach(armR, 'armR');
  attach(legL, 'legL'); attach(legR, 'legR');
  attach(shinL, 'shinL'); attach(shinR, 'shinR');

  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
    const hasColor = !!mesh.geometry.attributes.color;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m) continue;
      m.roughness = 0.66;
      m.metalness = 0.04;
      m.vertexColors = hasColor;
      if (!hasColor) m.color.setHex(0x9aa3ad);
      m.needsUpdate = true;
    }
  });

  return {
    root, body, hips, chest, head,
    armL, armR, foreL, foreR,
    legL, legR, shinL, shinR,
    phase: 0
  };
}

/** Κλωνοποιεί ένα φορτωμένο μοντέλο με κοινά υλικά και γεωμετρίες. */
export function instance(src: THREE.Group, scale = 1): THREE.Group {
  const g = src.clone(true);
  g.scale.setScalar(scale);
  g.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = false;
    m.frustumCulled = false;
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (!sm) continue;
      sm.vertexColors = !!m.geometry.attributes.color;
      sm.roughness = 0.6;
      sm.metalness = 0.25;
      sm.needsUpdate = true;
    }
  });
  return g;
}
