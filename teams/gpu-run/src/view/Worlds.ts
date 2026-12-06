/**
 * Οι τρεις περιοχές και τα εμπόδια (αναθέσεις 13 · 18).
 *
 * Όλες οι γεωμετρίες και τα υλικά δημιουργούνται μία φορά και
 * επαναχρησιμοποιούνται. Τα τμήματα του δαπέδου και τα εμπόδια
 * ανακυκλώνονται από δεξαμενές, ώστε να μη γεννιούνται αντικείμενα
 * κατά τη διάρκεια της παρτίδας.
 */
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG, type ObstacleKind } from '../core/Config.ts';
import { PALETTE } from './Characters.ts';

/**
 * Συγχωνεύει τα στατικά κομμάτια μιας ομάδας σε ένα mesh ανά υλικό.
 * Κάθε τμήμα διαδρομής είχε δεκάδες meshes· με τη συγχώνευση το κόστος
 * σχεδίασης πέφτει σε λίγες κλήσεις χωρίς να αλλάξει η εικόνα.
 */
export function mergeStatic(src: THREE.Group): THREE.Group {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const out = new THREE.Group();
  src.updateMatrixWorld(true);
  src.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const m = o as THREE.Mesh;
    const mat = m.material as THREE.Material;
    const geo = m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld);
    // οι συγχωνευμένες γεωμετρίες πρέπει να έχουν τα ίδια χαρακτηριστικά
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') geo.deleteAttribute(key);
    }
    if (!geo.attributes.uv) {
      const n = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    const list = byMat.get(mat) ?? [];
    list.push(geo);
    byMat.set(mat, list);
  });
  for (const [mat, geos] of byMat) {
    const merged = BufferGeometryUtils.mergeGeometries(geos, false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
    for (const g of geos) g.dispose();
  }
  return out;
}

export const ZONE_LOOK = [
  { fog: 0x0d1117, floor: 0x272d36, accent: PALETTE.green,
    key: 0xdfe9ff, fill: 0x2a3550, intensity: 2.0, label: 'Εργοστάσιο' },
  { fog: 0x070b0e, floor: 0x1b212a, accent: PALETTE.green,
    key: 0xc6e8d4, fill: 0x123026, intensity: 1.7, label: 'Data Center' },
  { fog: 0x091410, floor: 0x16321f, accent: PALETTE.copper,
    key: 0xffe0b8, fill: 0x3a2a12, intensity: 1.9, label: 'Μητρική' }
] as const;

/* ---------------- κοινά υλικά ---------------- */
const std = (color: number, p: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.1, flatShading: true, ...p });

export const MATS = {
  metal: std(PALETTE.metal, { roughness: 0.4, metalness: 0.8 }),
  dark: std(PALETTE.metalDark, { roughness: 0.58, metalness: 0.55 }),
  darker: std(0x1d2128, { roughness: 0.75, metalness: 0.3 }),
  green: std(PALETTE.green, { emissive: PALETTE.greenDeep, emissiveIntensity: 1.3, roughness: 0.34 }),
  greenDim: std(PALETTE.greenDeep, { emissive: PALETTE.greenDeep, emissiveIntensity: 0.45 }),
  copper: std(PALETTE.copper, { roughness: 0.36, metalness: 0.72 }),
  warn: std(PALETTE.amber, { roughness: 0.5, metalness: 0.18 }),
  silicon: std(0xb9c6d6, { roughness: 0.18, metalness: 0.85 }),
  cyan: std(PALETTE.cyan, { emissive: PALETTE.cyanDeep, emissiveIntensity: 0.9, roughness: 0.3 }),
  gold: std(0xf2c14e, { roughness: 0.25, metalness: 0.95, emissive: 0x3a2a05, emissiveIntensity: 0.6 })
};

const ROAD_W = CONFIG.lanes.width * 3 + 1.6;
export const TILE_LEN = 24;

/** Κοινά υλικά ανά ζώνη: απαραίτητο για να έχει νόημα η συγχώνευση. */
const zoneMats = ZONE_LOOK.map(look => ({
  floor: std(look.floor, { roughness: 0.82, metalness: 0.22 }),
  lamp: std(0xdfe9ff, { emissive: 0xaebfe0, emissiveIntensity: 1.5 }),
  led: std(PALETTE.green, { emissive: PALETTE.greenDeep, emissiveIntensity: 1.8 })
}));

/* ---------------- δάπεδο ---------------- */
export function createFloorTile(zone: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, 0.4, TILE_LEN), zoneMats[zone].floor);
  base.position.y = -0.2;
  base.receiveShadow = true;
  g.add(base);

  // διαχωριστικές γραμμές λωρίδων: βοηθούν τον παίκτη να διαβάζει τη θέση του
  for (const x of [-CONFIG.lanes.width / 2 - 0.8, CONFIG.lanes.width / 2 + 0.8]) {
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.02, TILE_LEN * 0.92),
      zone === 2 ? MATS.copper : MATS.greenDim
    );
    line.position.set(x, 0.011, 0);
    g.add(line);
  }

  if (zone === 0) {
    // εργοστάσιο: πλάκες πυριτίου που κυλούν στο πλάι, κλειστός χώρος με οροφή
    for (const sx of [-1, 1]) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, TILE_LEN), MATS.darker);
      belt.position.set(sx * (ROAD_W / 2 + 1.3), 0.25, 0);
      g.add(belt);
      for (let i = 0; i < 3; i++) {
        const wafer = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 16), MATS.silicon);
        wafer.position.set(sx * (ROAD_W / 2 + 1.3), 0.54, -TILE_LEN / 2 + 4 + i * 8);
        g.add(wafer);
        const tray = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.0), MATS.dark);
        tray.position.set(sx * (ROAD_W / 2 + 1.3), 0.6, -TILE_LEN / 2 + 8 + i * 8);
        g.add(tray);
        for (let k = -1; k <= 1; k++) {
          const pkg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), MATS.green);
          pkg.position.set(sx * (ROAD_W / 2 + 1.3) + k * 0.45, 0.7, -TILE_LEN / 2 + 8 + i * 8);
          g.add(pkg);
        }
      }
      // τοίχος μηχανημάτων: κλείνει τον χώρο και δίνει αίσθηση ταχύτητας
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.2, TILE_LEN), MATS.darker);
      wall.position.set(sx * (ROAD_W / 2 + 3.4), 4.6, 0);
      g.add(wall);
      for (let i = 0; i < 4; i++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 4), MATS.silicon);
        panel.position.set(sx * (ROAD_W / 2 + 2.68), 2.2 + (i % 2) * 2.4, -TILE_LEN / 2 + 3 + i * 6);
        g.add(panel);
      }
    }
    // οροφή με δοκούς και φωτιστικά
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 9, 0.5, 0.8), MATS.dark);
      beam.position.set(0, 9.6, -TILE_LEN / 2 + 4 + i * 8);
      g.add(beam);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, 0.5), zoneMats[zone].lamp);
      lamp.position.set(0, 9.3, -TILE_LEN / 2 + 4 + i * 8);
      g.add(lamp);
    }
  } else if (zone === 1) {
    // data center: σειρές από racks στα πλάγια με πράσινες λυχνίες
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 9), MATS.darker);
        cab.position.set(sx * (ROAD_W / 2 + 2.0), 2.1, -TILE_LEN / 2 + 5 + i * 12);
        cab.castShadow = true;
        g.add(cab);
        const leds = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.2, 0.2), MATS.green);
        leds.position.set(sx * (ROAD_W / 2 + 0.9), 2.2, -TILE_LEN / 2 + 5 + i * 12);
        g.add(leds);
      }
      // υδρόψυκτοι σωλήνες ψηλά
      for (let k = 0; k < 2; k++) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, TILE_LEN, 7), MATS.cyan);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(sx * (1.8 + k * 1.1), 5.6 + k * 0.5, 0);
        g.add(pipe);
      }
      // ψηλά racks που κλείνουν τον διάδρομο
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8, TILE_LEN * 0.9), MATS.darker);
      tower.position.set(sx * (ROAD_W / 2 + 4.0), 4, 0);
      g.add(tower);
      for (let i = 0; i < 5; i++) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, TILE_LEN * 0.85), MATS.green);
        row.position.set(sx * (ROAD_W / 2 + 2.7), 1.2 + i * 1.4, 0);
        g.add(row);
      }
    }
    // οροφή με καλωδιοδρόμους
    const tray2 = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 4, 0.3, TILE_LEN), MATS.dark);
    tray2.position.set(0, 8.2, 0);
    g.add(tray2);
    for (let i = 0; i < 3; i++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.4), zoneMats[zone].led);
      led.position.set(0, 8.02, -TILE_LEN / 2 + 4 + i * 8);
      g.add(led);
    }
  } else {
    // μητρική: χάλκινα ίχνη και πυκνωτές σαν κτίρια
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const h = 2.4 + ((i * 7 + (sx > 0 ? 3 : 0)) % 5) * 1.1;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, h, 10), MATS.dark);
        cap.position.set(sx * (ROAD_W / 2 + 2.2), h / 2, -TILE_LEN / 2 + 4 + i * 8);
        cap.castShadow = true;
        g.add(cap);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.18, 10), MATS.warn);
        top.position.set(sx * (ROAD_W / 2 + 2.2), h, -TILE_LEN / 2 + 4 + i * 8);
        g.add(top);
      }
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, TILE_LEN), MATS.copper);
      trace.position.set(sx * (ROAD_W / 2 - 0.4), 0.21, 0);
      g.add(trace);
      // ψήκτρες σαν συγκρότημα κτιρίων στο βάθος
      const fins = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.5, 5), MATS.metal);
        fin.position.set(k * 0.5, 2.75, 0);
        fins.add(fin);
      }
      fins.position.set(sx * (ROAD_W / 2 + 6.5), 0, -TILE_LEN / 2 + 6);
      g.add(fins);
      // χάλκινα ίχνη που ανεβαίνουν στον «ουρανό»
      const arc = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, TILE_LEN), MATS.copper);
      arc.position.set(sx * (ROAD_W / 2 + 2.2), 0.22, 0);
      g.add(arc);
    }
    // δύο μεγάλοι συνδετήρες πάνω από τη διαδρομή: κλείνουν το κάδρο
    for (let i = 0; i < 2; i++) {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 12, 0.9, 1.6), MATS.dark);
      bridge.position.set(0, 8.4, -TILE_LEN / 2 + 6 + i * 12);
      g.add(bridge);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 11, 0.3, 0.3), MATS.gold);
      pin.position.set(0, 7.9, -TILE_LEN / 2 + 6 + i * 12);
      g.add(pin);
    }
  }
  return mergeStatic(g);
}

/* ---------------- εμπόδια ---------------- */
function fanPair(parent: THREE.Object3D, y: number, z: number, r: number): void {
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.18, 5, 12), MATS.dark);
    ring.position.set(sx * r * 1.15, y, z);
    parent.add(ring);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, 0.06, 0.06), MATS.metal);
    hub.position.set(sx * r * 1.15, y, z + 0.01);
    parent.add(hub);
  }
}

export function createObstacle(kind: ObstacleKind, zone: number): THREE.Group {
  const g = new THREE.Group();
  const accent = zone === 2 ? MATS.copper : MATS.green;

  if (kind === 'slipper' || kind === 'forklift') {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      part.position.set(x, y, z);
      g.add(part);
    };
    if (kind === 'slipper') {
      const sole = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), MATS.dark);
      sole.scale.set(0.52, 0.15, 0.95);
      sole.position.y = 0.21;
      g.add(sole);
      const footbed = sole.clone();
      footbed.material = MATS.copper;
      footbed.position.y = 0.34;
      g.add(footbed);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.115, 8, 18, Math.PI), MATS.copper);
      strap.scale.z = 2.4;
      strap.position.set(0, 0.42, -0.22);
      g.add(strap);
      box(0.20, 0.035, 0.18, 0, 0.91, -0.22, MATS.gold);
    } else {
      box(1.34, 0.54, 1.65, 0, 0.48, 0.21, MATS.gold);
      box(1.22, 0.12, 0.98, 0, 1.95, 0.26, MATS.dark);
      box(0.54, 0.33, 0.49, 0, 0.96, 0.37, MATS.dark);
      for (const x of [-0.5, 0.5]) {
        box(0.11, 1.24, 0.11, x, 1.35, 0.64, MATS.dark);
        box(0.15, 1.68, 0.16, x, 1.04, -0.42, MATS.metal);
        box(0.14, 0.10, 0.96, x, 0.21, -0.87, MATS.metal);
        box(0.18, 0.12, 0.04, x, 0.66, 1.05, MATS.copper);
        for (const z of [-0.39, 0.75]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.23, 12), MATS.dark);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(x * 1.34, 0.28, z);
          g.add(wheel);
        }
      }
      for (let level = 0; level < 3; level++) {
        const y = 0.48 + 0.38 * level;
        box(0.92, 0.35, 0.72, 0, y, -0.83, MATS.darker);
        box(0.58, 0.09, 0.02, 0, y, -0.462, MATS.green);
      }
    }
    return mergeStatic(g);
  }

  if (kind === 'cart') {
    // καρότσι μεταφοράς με κάρτες: χαμηλό, πηδιέται
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 1.8), MATS.darker);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.9), MATS.metal);
    frame.position.y = 0.95;
    g.add(frame);
    for (let i = -1; i <= 1; i++) {
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 1.5), accent);
      card.position.set(i * 0.6, 0.78, 0);
      g.add(card);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 8), MATS.dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.95, 0.22, sz * 0.65);
      g.add(wheel);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.1, 1.82), MATS.warn);
    stripe.position.y = 0.34;
    g.add(stripe);

  } else if (kind === 'crate') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.26, 1.5), MATS.darker);
    box.position.y = 0.63;
    box.castShadow = true;
    g.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 1.54), MATS.warn);
    band.position.y = 0.92;
    g.add(band);
    const logo = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.05), accent);
    logo.position.set(0, 0.66, 0.78);
    g.add(logo);
    // καταστρέψιμο: το δηλώνει η ρωγμή στη μέση
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 1.52), MATS.dark);
    crack.position.y = 0.63;
    g.add(crack);

  } else if (kind === 'rack') {
    // rack διακομιστών: ψηλό, συμπαγές, δεν πηδιέται
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, 2.6), MATS.darker);
    body.position.y = 1.7;
    body.castShadow = true;
    g.add(body);
    for (let i = 0; i < 6; i++) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.12, 2.3), MATS.dark);
      tray.position.set(0, 0.45 + i * 0.52, 0);
      g.add(tray);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 2.34), accent);
      led.position.set(1.0, 0.52 + i * 0.52, 0);
      g.add(led);
    }
    fanPair(g, 2.9, 1.32, 0.42);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 2.7), MATS.metal);
    cap.position.y = 3.45;
    g.add(cap);

  } else {
    // βραχίονας συντήρησης: ψηλός, περνιέται μόνο με γλίστρημα
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.62, 1.1), MATS.metal);
    beam.position.y = 1.95;
    beam.castShadow = true;
    g.add(beam);
    const warn = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.18, 1.14), MATS.warn);
    warn.position.y = 1.56;
    g.add(warn);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.0, 0.26), MATS.dark);
      post.position.set(sx * 1.45, 1.0, 0);
      g.add(post);
    }
    // κρεμαστά καλώδια: δείχνουν το ύψος του κενού
    for (let i = -2; i <= 2; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 5), MATS.dark);
      c.position.set(i * 0.6, 1.47, 0);
      g.add(c);
    }
  }
  return mergeStatic(g);
}

/* ---------------- chip ---------------- */
let chipGeo: THREE.BufferGeometry | null = null;
export function createChip(): THREE.Group {
  if (!chipGeo) {
    const parts: THREE.BufferGeometry[] = [];
    const body = new THREE.BoxGeometry(0.46, 0.46, 0.1);
    parts.push(body);
    const core = new THREE.BoxGeometry(0.22, 0.22, 0.14);
    parts.push(core);
    for (const sx of [-1, 1]) {
      const pins = new THREE.BoxGeometry(0.06, 0.4, 0.12);
      pins.translate(sx * 0.26, 0, 0);
      parts.push(pins);
    }
    chipGeo = BufferGeometryUtils.mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(chipGeo!, MATS.gold));
  return g;
}

/** Η πασαρέλα όπου εμφανίζεται η Agent Lin. */
export function createCatwalk(): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 30), MATS.metal);
  deck.receiveShadow = true;
  g.add(deck);
  for (let i = -2; i <= 2; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), MATS.dark);
    post.position.set(1.4, 0.65, i * 6);
    g.add(post);
    const post2 = post.clone(); post2.position.x = -1.4;
    g.add(post2);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 30), MATS.dark);
  rail.position.set(1.4, 1.2, 0);
  g.add(rail);
  const rail2 = rail.clone(); rail2.position.x = -1.4;
  g.add(rail2);
  return g;
}

/** Ο δείκτης στόχευσης της αρπάγης: ραβδώσεις που κλείνουν προς το κέντρο. */
export function createTargetMarker(): THREE.Group {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff4d5e, transparent: true, opacity: 0.85, side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.55, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  // ραβδώσεις: ο κίνδυνος διαβάζεται και σε ασπρόμαυρη εικόνα
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xff8a94, transparent: true, opacity: 0.9 }));
    bar.position.set(Math.cos(a) * 1.0, 0.03, Math.sin(a) * 1.0);
    bar.rotation.y = -a;
    g.add(bar);
  }
  g.userData.ring = ring;
  return g;
}

/** Η μαγνητική αρπάγη που κατεβαίνει. */
export function createGrapple(): THREE.Group {
  const g = new THREE.Group();
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 8, 6), MATS.dark);
  cable.position.y = 4;
  g.add(cable);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), MATS.metal);
  head.castShadow = true;
  g.add(head);
  for (const sx of [-1, 1]) {
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), MATS.dark);
    claw.position.set(sx * 0.62, -0.5, 0);
    claw.rotation.z = sx * 0.3;
    g.add(claw);
  }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 6, 14), MATS.cyan);
  coil.rotation.x = Math.PI / 2;
  coil.position.y = -0.3;
  g.add(coil);
  return g;
}

/** Η καρέκλα γραφείου που σηκώνει η αρπάγη όταν αστοχεί. */
export function createOfficeChair(): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), MATS.darker);
  seat.position.y = 0.6;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.14), MATS.darker);
  back.position.set(0, 1.1, -0.34);
  g.add(back);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), MATS.metal);
  stem.position.y = 0.3;
  g.add(stem);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.1), MATS.dark);
    leg.position.set(Math.cos(a) * 0.25, 0.08, Math.sin(a) * 0.25);
    leg.rotation.y = -a;
    g.add(leg);
  }
  return g;
}
