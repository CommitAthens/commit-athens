/**
 * Οι τρεις σιλουέτες του παιχνιδιού (ανάθεση 12).
 *
 * Stylized low poly, φτιαγμένες από γεωμετρίες που παράγονται τοπικά.
 * Ο στόχος δεν είναι ρεαλισμός: είναι να ξεχωρίζουν οι τρεις χαρακτήρες
 * σε μια εικόνα χωρίς κείμενο, από την πραγματική απόσταση της κάμερας.
 *
 *  Ο ήρωας    — φαρδύ μαύρο μπουφάν, τετράγωνα γυαλιά, γκρίζα μαλλιά,
 *               υπερμεγέθης κάρτα γραφικών με δύο ανεμιστήρες κάτω απ' τον αγκώνα.
 *  Η σύζυγος  — έντονο κεχριμπαρένιο παλτό, σταθερή κίνηση προς τα εμπρός.
 *  Η Agent Lin — ασύμμετρο κυανό γιλέκο, γάντι χειρισμού, πόζα στόχευσης.
 */
import * as THREE from 'three';

export const PALETTE = {
  leather: 0x15161a,
  leatherHi: 0x24262c,
  metal: 0x8d939b,
  metalDark: 0x3b4048,
  green: 0x4ade80,
  greenDeep: 0x16a34a,
  copper: 0xd98b4a,
  copperDeep: 0x8c5524,
  skin: 0xc79a73,
  hair: 0xd9dadd,
  amber: 0xe8a33d,
  amberDeep: 0xb46d17,
  cyan: 0x3ec7e0,
  cyanDeep: 0x16697f,
  glass: 0x121418
};

const mat = (color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.06, flatShading: true, ...opts });

/** Ένα απλό «οστό»: ομάδα που περιστρέφεται, με το σχήμα να κρέμεται κάτω. */
function limb(parent: THREE.Object3D, y: number, len: number, w: number, d: number,
              material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.position.y = y;
  parent.add(g);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), material);
  mesh.position.y = -len / 2;
  mesh.castShadow = true;
  g.add(mesh);
  g.userData.len = len;
  return g;
}

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  shinL: THREE.Group; shinR: THREE.Group;
  /** Ο ήρωας κρατά την κάρτα· οι άλλοι το αφήνουν undefined. */
  gpu?: THREE.Group;
  fans?: THREE.Mesh[];
  phase: number;
}

interface Outfit {
  jacket: number; jacketHi: number; pants: number;
  skin: number; hair: number; accent: number;
  glasses: boolean; hood: boolean;
}

function buildRig(o: Outfit): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mJacket = mat(o.jacket, { roughness: 0.56, metalness: 0.12 });
  const mJacketHi = mat(o.jacketHi, { roughness: 0.5, metalness: 0.16 });
  const mPants = mat(o.pants, { roughness: 0.85 });
  const mSkin = mat(o.skin, { roughness: 0.78, metalness: 0.0 });
  const mHair = mat(o.hair, { roughness: 0.9 });
  const mAccent = mat(o.accent, { roughness: 0.4, metalness: 0.3 });

  const hips = new THREE.Group();
  hips.position.y = 0.95;
  body.add(hips);
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.3), mPants);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const chest = new THREE.Group();
  chest.position.y = 0.14;
  hips.add(chest);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.38), mJacket);
  torso.position.y = 0.3;
  torso.castShadow = true;
  chest.add(torso);
  // λεπτομέρεια μπουφάν: φερμουάρ και γιακάς
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.03), mAccent);
  zip.position.set(0, 0.3, 0.2);
  chest.add(zip);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.34), mJacketHi);
  collar.position.y = 0.62;
  chest.add(collar);
  if (o.hood) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.22), mJacketHi);
    hood.position.set(0, 0.6, -0.22);
    chest.add(hood);
  }

  const head = new THREE.Group();
  head.position.y = 0.74;
  chest.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.32), mSkin);
  skull.position.y = 0.17;
  skull.castShadow = true;
  head.add(skull);
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.14, 0.35), mHair);
  hairTop.position.y = 0.36;
  head.add(hairTop);
  if (o.glasses) {
    // τετράγωνα γυαλιά: το πιο αναγνωρίσιμο στοιχείο της σιλουέτας
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.04), mat(0x101114, { metalness: 0.5, roughness: 0.3 }));
    frame.position.set(0, 0.2, 0.17);
    head.add(frame);
    for (const sx of [-0.09, 0.09]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.085, 0.02), mat(PALETTE.glass, { metalness: 0.8, roughness: 0.15 }));
      lens.position.set(sx, 0.2, 0.19);
      head.add(lens);
    }
  }

  const armL = limb(chest, 0.56, 0.34, 0.16, 0.18, mJacket); armL.position.x = -0.37;
  const armR = limb(chest, 0.56, 0.34, 0.16, 0.18, mJacket); armR.position.x = 0.37;
  const foreL = limb(armL, -0.34, 0.32, 0.14, 0.15, mSkin);
  const foreR = limb(armR, -0.34, 0.32, 0.14, 0.15, mSkin);

  const legL = limb(hips, -0.1, 0.44, 0.2, 0.22, mPants); legL.position.x = -0.15;
  const legR = limb(hips, -0.1, 0.44, 0.2, 0.22, mPants); legR.position.x = 0.15;
  const shinL = limb(legL, -0.44, 0.42, 0.18, 0.2, mPants);
  const shinR = limb(legR, -0.44, 0.42, 0.18, 0.2, mPants);
  for (const shin of [shinL, shinR]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), mat(0x0e0f12, { roughness: 0.95 }));
    shoe.position.set(0, -0.44, 0.05);
    shoe.castShadow = true;
    shin.add(shoe);
  }

  return { root, body, hips, chest, head, armL, armR, foreL, foreR, legL, legR, shinL, shinR, phase: 0 };
}

/** Ο ήρωας: ο CEO που τρέχει με το πρωτότυπο αγκαλιά. */
export function createHero(): Rig {
  const rig = buildRig({
    jacket: PALETTE.leather, jacketHi: PALETTE.leatherHi, pants: 0x1b1d22,
    skin: PALETTE.skin, hair: PALETTE.hair, accent: PALETTE.metal,
    glasses: true, hood: false
  });

  // η κάρτα γραφικών, σφηνωμένη κάτω από τον αγκώνα
  const gpu = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.52, 1.02),
    mat(0x1a1c21, { metalness: 0.65, roughness: 0.34 })
  );
  shell.castShadow = true;
  gpu.add(shell);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 1.04), mat(PALETTE.green, {
    emissive: PALETTE.greenDeep, emissiveIntensity: 1.5, roughness: 0.3
  }));
  trim.position.y = 0.2;
  gpu.add(trim);
  const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.0), mat(PALETTE.metalDark, { metalness: 0.8 }));
  backplate.position.x = -0.19;
  gpu.add(backplate);

  // δύο ανεμιστήρες: η οπτική υπογραφή του αντικειμένου
  const fans: THREE.Mesh[] = [];
  for (const z of [-0.26, 0.26]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 6, 14), mat(PALETTE.metalDark, { metalness: 0.7 }));
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0.18, 0, z);
    gpu.add(ring);
    const blades = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.34, 0.08),
      mat(0x2a2d34, { roughness: 0.5 })
    );
    blades.position.set(0.18, 0, z);
    gpu.add(blades);
    const blades2 = blades.clone();
    blades2.rotation.x = Math.PI / 2;
    gpu.add(blades2);
    fans.push(blades, blades2 as THREE.Mesh);
  }
  gpu.position.set(0.42, 0.34, 0.06);
  gpu.rotation.set(0, 0, -0.18);
  rig.chest.add(gpu);
  rig.gpu = gpu;
  rig.fans = fans;
  return rig;
}

/** Η σύζυγος: κεχριμπαρένιο παλτό, μονοκόμματη σιλουέτα, πάντα μπροστά. */
export function createWife(): Rig {
  const rig = buildRig({
    jacket: PALETTE.amber, jacketHi: PALETTE.amberDeep, pants: 0x3a2a16,
    skin: 0xd8ad86, hair: 0x2b1f17, accent: PALETTE.amberDeep,
    glasses: false, hood: false
  });
  // μακρύ παλτό: αλλάζει τη σιλουέτα ώστε να ξεχωρίζει από τον ήρωα
  const coat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.42),
    mat(PALETTE.amber, { roughness: 0.65 }));
  coat.position.y = 0.72;
  coat.castShadow = true;
  rig.hips.add(coat);
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.4), mat(0xf2d9a0));
  scarf.position.y = 0.66;
  rig.chest.add(scarf);
  return rig;
}

/** Η Agent Lin: ασύμμετρο κυανό γιλέκο και γάντι χειρισμού. */
export function createLin(): Rig {
  const rig = buildRig({
    jacket: 0x16212b, jacketHi: PALETTE.cyanDeep, pants: 0x101820,
    skin: 0xdbb795, hair: 0x15161a, accent: PALETTE.cyan,
    glasses: false, hood: true
  });
  // ασύμμετρο γιλέκο: μόνο ο ένας ώμος
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.42),
    mat(PALETTE.cyan, { emissive: PALETTE.cyanDeep, emissiveIntensity: 0.45, roughness: 0.4 }));
  vest.position.set(-0.17, 0.32, 0);
  rig.chest.add(vest);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.44), mat(PALETTE.cyanDeep));
  strap.position.set(0, 0.46, 0);
  strap.rotation.z = 0.34;
  rig.chest.add(strap);
  // γάντι χειρισμού με φωτεινό πομπό
  const glove = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.22),
    mat(PALETTE.cyan, { emissive: PALETTE.cyan, emissiveIntensity: 0.9 }));
  glove.position.y = -0.32;
  rig.foreR.add(glove);
  return rig;
}

/* ------------------------------------------------------------------ */
/* Πόζες                                                               */
/* ------------------------------------------------------------------ */

export type Pose = 'run' | 'jump' | 'slide' | 'stumble' | 'catch' | 'idle' | 'aim';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Εφαρμόζει πόζα στο rig. Η ανάμειξη γίνεται με σταθερό ρυθμό ώστε οι
 * μεταβάσεις να μη «σπάνε» όταν αλλάζει κατάσταση μέσα στο ίδιο καρέ.
 */
export function poseRig(rig: Rig, pose: Pose, dt: number, speed01: number, holdsGpu: boolean): void {
  const k = Math.min(1, dt * 14);
  const set = (g: THREE.Group, x: number, z = 0) => {
    g.rotation.x = lerp(g.rotation.x, x, k);
    g.rotation.z = lerp(g.rotation.z, z, k);
  };

  if (pose === 'run') {
    rig.phase += dt * (7.2 + speed01 * 4.6);
    const s = Math.sin(rig.phase), c = Math.cos(rig.phase);
    const amp = 0.78 + speed01 * 0.3;
    set(rig.legL, s * amp);
    set(rig.legR, -s * amp);
    set(rig.shinL, -Math.max(0, Math.sin(rig.phase + 2.2)) * 1.25);
    set(rig.shinR, -Math.max(0, Math.sin(rig.phase + 2.2 + Math.PI)) * 1.25);
    // το ένα χέρι κρατά σφιχτά την κάρτα, το άλλο ισορροπεί το σώμα
    if (holdsGpu) {
      set(rig.armR, -0.95, -0.22);
      set(rig.foreR, -1.25);
      set(rig.armL, -s * 1.05, 0.14);
      set(rig.foreL, -0.75 - Math.max(0, s) * 0.5);
    } else {
      set(rig.armL, -s * 1.1, 0.12);
      set(rig.armR, s * 1.1, -0.12);
      set(rig.foreL, -0.85);
      set(rig.foreR, -0.85);
    }
    rig.body.position.y = lerp(rig.body.position.y, Math.abs(c) * 0.055 - 0.02, k);
    set(rig.chest, 0.12 + speed01 * 0.1);
    set(rig.head, -0.1 - speed01 * 0.06);
    rig.hips.rotation.y = lerp(rig.hips.rotation.y, s * 0.12, k);

  } else if (pose === 'jump') {
    set(rig.legL, 0.95); set(rig.shinL, -1.15);
    set(rig.legR, 0.2);  set(rig.shinR, -0.5);
    set(rig.armL, -1.9, 0.4);
    set(rig.foreL, -0.5);
    if (!holdsGpu) { set(rig.armR, -1.9, -0.4); set(rig.foreR, -0.5); }
    else { set(rig.armR, -1.0, -0.26); set(rig.foreR, -1.3); }
    set(rig.chest, -0.08);
    rig.body.position.y = lerp(rig.body.position.y, 0, k);

  } else if (pose === 'slide') {
    set(rig.legL, 1.4); set(rig.shinL, -0.3);
    set(rig.legR, 0.5); set(rig.shinR, -1.5);
    set(rig.armL, -1.5, 0.5); set(rig.foreL, -0.4);
    if (!holdsGpu) { set(rig.armR, -1.5, -0.5); set(rig.foreR, -0.4); }
    else { set(rig.armR, -0.8, -0.3); set(rig.foreR, -1.4); }
    set(rig.chest, 0.5);
    rig.body.position.y = lerp(rig.body.position.y, -0.12, k);

  } else if (pose === 'stumble') {
    rig.phase += dt * 9;
    set(rig.legL, 0.6); set(rig.shinL, -0.9);
    set(rig.legR, -0.5); set(rig.shinR, -0.4);
    set(rig.armL, -2.4, 0.9);
    set(rig.armR, -2.2, -0.8);
    set(rig.foreL, -0.3); set(rig.foreR, -0.3);
    set(rig.chest, -0.35);
    set(rig.head, 0.3);

  } else if (pose === 'catch') {
    set(rig.legL, 0.3); set(rig.shinL, -0.4);
    set(rig.legR, -0.2); set(rig.shinR, -0.3);
    set(rig.armL, -2.6, 1.0); set(rig.armR, -2.6, -1.0);
    set(rig.foreL, -0.2); set(rig.foreR, -0.2);
    set(rig.chest, -0.5);
    set(rig.head, 0.45);

  } else if (pose === 'aim') {
    // η Lin σημαδεύει: ένα χέρι τεντωμένο μπροστά, σώμα χαμηλά
    set(rig.armR, -1.62, -0.1);
    set(rig.foreR, -0.1);
    set(rig.armL, 0.4, 0.3);
    set(rig.foreL, -1.1);
    set(rig.chest, 0.18);
    set(rig.legL, 0.25); set(rig.shinL, -0.4);
    set(rig.legR, -0.25); set(rig.shinR, -0.3);

  } else {
    rig.phase += dt * 1.6;
    const b = Math.sin(rig.phase) * 0.5 + 0.5;
    set(rig.legL, 0.04); set(rig.legR, -0.04);
    set(rig.shinL, -0.08); set(rig.shinR, -0.08);
    set(rig.armL, -0.1 * b, 0.1); set(rig.armR, 0.1 * b, -0.1);
    set(rig.foreL, -0.3); set(rig.foreR, -0.3);
    set(rig.chest, 0.03 * b);
    rig.body.position.y = lerp(rig.body.position.y, b * 0.012, k);
  }
}

/** Οι ανεμιστήρες γυρίζουν· στο OVERCLOCK φτάνουν στα όρια. */
export function spinFans(rig: Rig, dt: number, boost: number): void {
  if (!rig.fans) return;
  const w = dt * (5 + boost * 48);
  for (const f of rig.fans) f.rotation.x += w;
}
