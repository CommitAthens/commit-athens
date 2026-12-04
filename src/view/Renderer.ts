/**
 * Ο renderer. Διαβάζει την κατάσταση της προσομοίωσης και τη ζωγραφίζει.
 * Δεν αποφασίζει τίποτα για το παιχνίδι (αναθέσεις 06 · 13 · 14 · 18).
 */
import * as THREE from 'three';
import { CONFIG, laneX, type ObstacleKind } from '../core/Config.ts';
import type { Sim, SimEvent } from '../sim/Sim.ts';
import {
  createHero, createWife, createLin, poseRig, spinFans, PALETTE, type Rig
} from './Characters.ts';
import {
  ZONE_LOOK, MATS, TILE_LEN, createFloorTile, createObstacle, createChip,
  createCatwalk, createTargetMarker, createGrapple, createOfficeChair,
  createPhone, createCase
} from './Worlds.ts';

interface PoolItem { obj: THREE.Group; inUse: boolean; }

export interface RenderOptions {
  reducedMotion: boolean;
  quality: 'low' | 'high';
}

const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

export class Renderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;

  private hero: Rig;
  private wife: Rig;
  private lin: Rig;
  private linRoot = new THREE.Group();
  private catwalk = createCatwalk();
  private marker = createTargetMarker();
  private grapple = createGrapple();
  private chair = createOfficeChair();
  private phone = createPhone();
  private beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.14, 1, 6),
    new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.5 }));
  private suitcase = createCase();

  private tiles: THREE.Group[][] = [[], [], []];
  private activeTiles: { obj: THREE.Group; z: number; zone: number }[] = [];
  private obstaclePools = new Map<string, PoolItem[]>();
  private liveObstacles = new Map<number, THREE.Group>();
  private chipPool: PoolItem[] = [];
  private liveChips = new Map<number, THREE.Group>();

  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private rim: THREE.DirectionalLight;

  private camX = 0; private camShake = 0; private camImpact = 0; private camKick = 0;
  private zone = 0;
  private sparks: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; life: number }[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private trail: THREE.Mesh[] = [];
  private chairHeld = false;

  opts: RenderOptions = { reducedMotion: false, quality: 'high' };
  /** Ένταση του κουνήματος κάμερας (το slow motion του τέλους το μηδενίζει). */
  shakeScale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    if ('outputColorSpace' in this.renderer) this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
    this.scene.add(this.camera);
    this.scene.fog = new THREE.Fog(ZONE_LOOK[0].fog, 26, 125);
    this.scene.background = new THREE.Color(ZONE_LOOK[0].fog);

    this.hemi = new THREE.HemisphereLight(0xa8bcd8, 0x1a222c, 1.35);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.3);
    this.sun.position.set(-8, 16, 6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const d = 18;
    Object.assign(this.sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0012;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.rim = new THREE.DirectionalLight(PALETTE.green, 1.25);
    this.rim.position.set(6, 5, -12);
    this.scene.add(this.rim);

    this.hero = createHero();
    this.wife = createWife();
    this.lin = createLin();
    this.scene.add(this.hero.root, this.wife.root);
    this.linRoot.add(this.catwalk, this.lin.root);
    this.lin.root.position.y = 0.12;
    this.scene.add(this.linRoot);
    this.linRoot.visible = false;

    this.marker.visible = false;
    this.grapple.visible = false;
    this.chair.visible = false;
    this.phone.visible = false;
    this.suitcase.visible = false;
    this.beam.visible = false;
    this.scene.add(this.beam);
    this.scene.add(this.marker, this.grapple, this.chair, this.phone, this.suitcase);

    // δεξαμενές
    for (const kind of ['cart', 'crate', 'rack', 'arm'] as ObstacleKind[]) {
      for (let zone = 0; zone < 3; zone++) {
        this.obstaclePools.set(`${kind}:${zone}`, []);
      }
    }
    for (let i = 0; i < 70; i++) {
      const c = createChip();
      c.visible = false;
      this.scene.add(c);
      this.chipPool.push({ obj: c, inUse: false });
    }
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), MATS.gold);
      m.visible = false;
      this.scene.add(m);
      this.sparkPool.push(m);
    }
    for (let i = 0; i < 10; i++) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.4),
        new THREE.MeshBasicMaterial({ color: PALETTE.green, transparent: true, opacity: 0.55 }));
      t.visible = false;
      this.scene.add(t);
      this.trail.push(t);
    }
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,
      this.opts.quality === 'low' ? 1.25 : 1.9));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setQuality(q: 'low' | 'high'): void {
    this.opts.quality = q;
    this.renderer.shadowMap.enabled = q === 'high';
    this.sun.castShadow = q === 'high';
    this.resize();
  }

  /** Καθαρίζει ό,τι ανήκει στην προηγούμενη παρτίδα. */
  reset(): void {
    for (const [, g] of this.liveObstacles) this.release(g);
    this.liveObstacles.clear();
    for (const [, c] of this.liveChips) { c.visible = false; }
    for (const p of this.chipPool) p.inUse = false;
    this.liveChips.clear();
    for (const t of this.activeTiles) t.obj.visible = false;
    this.activeTiles.length = 0;
    this.camX = 0; this.camShake = 0; this.camImpact = 0; this.camKick = 0;
    this.marker.visible = false; this.grapple.visible = false; this.beam.visible = false;
    this.chair.visible = false; this.chairHeld = false;
    this.phone.visible = false; this.suitcase.visible = false;
    this.hero.root.rotation.y = 0;
    this.linRoot.visible = false;
    for (const s of this.sparks) s.mesh.visible = false;
    this.sparks.length = 0;
    for (const t of this.trail) t.visible = false;
    this.hero.body.rotation.set(0, 0, 0);
    this.hero.root.rotation.set(0, 0, 0);
  }

  private release(g: THREE.Group): void {
    g.visible = false;
    const key = g.userData.poolKey as string;
    const pool = this.obstaclePools.get(key);
    if (pool) { const item = pool.find(p => p.obj === g); if (item) item.inUse = false; }
  }

  private acquireObstacle(kind: ObstacleKind, zone: number): THREE.Group {
    const key = `${kind}:${zone}`;
    const pool = this.obstaclePools.get(key)!;
    let item = pool.find(p => !p.inUse);
    if (!item) {
      const obj = createObstacle(kind, zone);
      obj.userData.poolKey = key;
      this.scene.add(obj);
      item = { obj, inUse: false };
      pool.push(item);
    }
    item.inUse = true;
    item.obj.visible = true;
    return item.obj;
  }

  private acquireChip(): THREE.Group {
    let item = this.chipPool.find(p => !p.inUse);
    if (!item) {
      const obj = createChip();
      this.scene.add(obj);
      item = { obj, inUse: false };
      this.chipPool.push(item);
    }
    item.inUse = true;
    item.obj.visible = true;
    return item.obj;
  }

  /* ---------------- ζώνες ---------------- */
  private applyZone(zone: number, instant: boolean): void {
    const look = ZONE_LOOK[zone];
    const fog = this.scene.fog as THREE.Fog;
    const target = new THREE.Color(look.fog);
    if (instant) {
      fog.color.copy(target);
      (this.scene.background as THREE.Color).copy(target);
    }
    this.sun.color.setHex(look.key);
    this.sun.intensity = look.intensity;
    this.rim.color.setHex(look.accent);
    this.hemi.groundColor.setHex(look.fog);
    this.zone = zone;
  }

  private tileFor(zone: number): THREE.Group {
    const free = this.tiles[zone].find(t => !t.visible);
    if (free) { free.visible = true; return free; }
    const t = createFloorTile(zone);
    this.scene.add(t);
    this.tiles[zone].push(t);
    return t;
  }

  private syncTiles(playerZ: number, sim: Sim): void {
    const ahead = 200, behind = 40;
    // αφαίρεση όσων έμειναν πίσω
    for (let i = this.activeTiles.length - 1; i >= 0; i--) {
      if (this.activeTiles[i].z > playerZ + behind) {
        this.activeTiles[i].obj.visible = false;
        this.activeTiles.splice(i, 1);
      }
    }
    let farthest = this.activeTiles.length
      ? Math.min(...this.activeTiles.map(t => t.z))
      : playerZ + TILE_LEN;
    while (farthest > playerZ - ahead) {
      const z = farthest - TILE_LEN;
      const zone = sim.track.zoneAt(z);
      const obj = this.tileFor(zone);
      obj.position.z = z;
      this.activeTiles.push({ obj, z, zone });
      farthest = z;
    }
  }

  /* ---------------- κύρια ενημέρωση ---------------- */
  update(sim: Sim, dt: number, events: SimEvent[]): void {
    const p = sim.player;

    for (const e of events) {
      if (e.t === 'land' && e.hard) this.camImpact = 0.5;
      else if (e.t === 'hit') this.camShake = 0.8;
      else if (e.t === 'chip') this.burstChip(p.x, p.y + 1.0, p.z);
      else if (e.t === 'oc-on') this.camKick = 0.5;
      else if (e.t === 'destroy') this.burstDestroy(laneX(e.lane), e.z);
      else if (e.t === 'zone') this.applyZone(e.index, false);
      else if (e.t === 'lin-miss') this.chairHeld = true;
      else if (e.t === 'lin-repel') this.camShake = 0.45;
    }
    if (this.opts.reducedMotion) { this.camShake = Math.min(this.camShake, 0.12); this.camKick = 0; }

    // ομαλή μετάβαση χρώματος ζώνης
    const look = ZONE_LOOK[sim.track.zoneAt(p.z)];
    const fog = this.scene.fog as THREE.Fog;
    fog.color.lerp(new THREE.Color(look.fog), Math.min(1, dt * 1.2));
    (this.scene.background as THREE.Color).lerp(new THREE.Color(look.fog), Math.min(1, dt * 1.2));
    if (sim.track.zoneAt(p.z) !== this.zone) this.applyZone(sim.track.zoneAt(p.z), false);

    this.syncTiles(p.z, sim);
    this.syncObstacles(sim);
    this.syncChips(sim, dt);

    // ---- ήρωας ----
    this.hero.root.position.set(p.x, p.y, p.z);
    const speed01 = (sim.speed - CONFIG.player.speed) /
                    (CONFIG.player.maxSpeed - CONFIG.player.speed);
    let pose: Parameters<typeof poseRig>[1] = 'run';
    if (sim.phase === 'over') pose = sim.chase === 'caught' ? 'catch' : 'stumble';
    else if (!p.grounded) pose = 'jump';
    else if (p.sliding) pose = 'slide';
    else if (sim.invuln > 0.45) pose = 'stumble';
    poseRig(this.hero, pose, dt, Math.max(0, Math.min(1, speed01)), true);
    spinFans(this.hero, dt, sim.ocActive ? 1 : 0);
    // κλίση στην αλλαγή λωρίδας
    const tilt = (laneX(p.lane) - p.x) / CONFIG.lanes.width;
    this.hero.body.rotation.z += ((-tilt * 0.3) - this.hero.body.rotation.z) * Math.min(1, dt * 12);
    this.hero.body.rotation.y += ((-tilt * 0.35) - this.hero.body.rotation.y) * Math.min(1, dt * 12);
    // αναλαμπή όταν είναι ενεργό το OVERCLOCK
    const glow = sim.ocActive ? 2.6 : 1.3;
    (MATS.green as THREE.MeshStandardMaterial).emissiveIntensity = glow;

    // ---- σύζυγος ----
    // Όσο πλησιάζει, μετατοπίζεται προς την άκρη: πρέπει να απειλεί χωρίς να
    // κρύβει τη μεσαία λωρίδα και το επόμενο εμπόδιο.
    const near01 = Math.max(0, Math.min(1,
      (CONFIG.chase.farGap - sim.chaseGap) / (CONFIG.chase.farGap - CONFIG.chase.nearGap)));
    const sideOff = (p.lane >= 0 ? -1 : 1) * near01 * 2.4;
    const wz = p.z + sim.chaseGap;
    this.wife.root.position.set(p.x * 0.5 + sideOff, 0, wz);
    this.wife.root.visible = sim.chaseGap < CONFIG.chase.farGap + 3;
    poseRig(this.wife, sim.phase === 'over' && sim.chase === 'caught' ? 'idle' : 'run',
            dt, 1, false);
    if (sim.phase === 'over' && sim.chase === 'caught') {
      this.wife.root.position.set(p.x, 0, p.z + 1.6);
      this.wife.root.visible = true;
    }

    // ---- Agent Lin ----
    this.updateLin(sim, dt);

    // ---- εφέ ----
    this.updateSparks(dt);
    this.updateTrail(sim, p.x, p.y, p.z);

    // ---- κάμερα ----
    this.updateCamera(sim, dt);
    this.sun.position.set(p.x - 8, 16, p.z + 6);
    this.sun.target.position.set(p.x, 0, p.z - 6);
    this.sun.target.updateMatrixWorld();
    this.rim.position.set(p.x + 6, 5, p.z - 14);

    this.renderer.render(this.scene, this.camera);
    (window as unknown as { __renderStats: unknown }).__renderStats = {
      calls: this.renderer.info.render.calls,
      tris: this.renderer.info.render.triangles
    };
  }

  private syncObstacles(sim: Sim): void {
    const seen = new Set<number>();
    for (const o of sim.track.obstacles) {
      if (o.destroyed) continue;
      seen.add(o.id);
      let g = this.liveObstacles.get(o.id);
      if (!g) {
        g = this.acquireObstacle(o.kind, o.zone);
        this.liveObstacles.set(o.id, g);
      }
      g.position.set(laneX(o.lane), 0, o.z);
    }
    for (const [id, g] of [...this.liveObstacles]) {
      if (!seen.has(id)) { this.release(g); this.liveObstacles.delete(id); }
    }
  }

  private syncChips(sim: Sim, dt: number): void {
    const seen = new Set<number>();
    for (const c of sim.track.chips) {
      if (c.taken) continue;
      if (c.z < sim.player.z - 120) continue;
      seen.add(c.id);
      let g = this.liveChips.get(c.id);
      if (!g) { g = this.acquireChip(); this.liveChips.set(c.id, g); }
      g.position.set(laneX(c.lane), c.y, c.z);
      g.rotation.y += dt * 3.2;
    }
    for (const [id, g] of [...this.liveChips]) {
      if (!seen.has(id)) {
        g.visible = false;
        const item = this.chipPool.find(p => p.obj === g);
        if (item) item.inUse = false;
        this.liveChips.delete(id);
      }
    }
  }

  private updateLin(sim: Sim, dt: number): void {
    const visible = sim.linPhase !== 'idle';
    this.linRoot.visible = visible;
    if (!visible) {
      this.marker.visible = false; this.grapple.visible = false; this.beam.visible = false;
      return;
    }

    // η πασαρέλα τρέχει παράλληλα, στην αντίθετη πλευρά από τον στόχο
    const side = sim.linLane >= 0 ? -1 : 1;
    const lx = side * (CONFIG.lanes.width * 1.5 + 1.9);
    this.linRoot.position.set(lx, 4.3, sim.linStrikeZ + 12);
    this.lin.root.rotation.y = side > 0 ? -0.5 : 0.5;
    poseRig(this.lin, sim.linPhase === 'aim' ? 'aim' : 'idle', dt, 0, false);

    // δείκτης στόχευσης: ακίνητος μόλις κλειδώσει
    const aiming = sim.linPhase === 'aim';
    this.marker.visible = aiming || sim.linPhase === 'strike';
    this.marker.position.set(laneX(sim.linLane), 0.02, sim.linStrikeZ);
    const k = aiming ? 1 - sim.linTimer / CONFIG.lin.telegraph : 1;
    const ring = this.marker.userData.ring as THREE.Mesh;
    ring.scale.setScalar(1.5 - k * 0.5);
    (ring.material as THREE.MeshBasicMaterial).opacity = 0.5 + k * 0.45;

    // δέσμη στόχευσης: δείχνει ποιος προκαλεί τον κίνδυνο
    this.beam.visible = aiming;
    if (aiming) {
      const from = new THREE.Vector3(lx, 5.0, sim.linStrikeZ + 12);
      const to = new THREE.Vector3(laneX(sim.linLane), 0.1, sim.linStrikeZ);
      const mid = from.clone().add(to).multiplyScalar(0.5);
      this.beam.position.copy(mid);
      this.beam.scale.set(1, from.distanceTo(to), 1);
      this.beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.25 + k * 0.4;
    }

    // η αρπάγη κατεβαίνει μόνο στη φάση χτυπήματος
    if (sim.linPhase === 'strike') {
      const t = 1 - sim.linTimer / CONFIG.lin.strikeTime;
      this.grapple.visible = true;
      this.grapple.position.set(laneX(sim.linLane), Math.max(0.6, 7 - t * 8), sim.linStrikeZ);
    } else if (sim.linPhase === 'recover') {
      this.grapple.position.y += dt * 9;
      this.grapple.visible = this.grapple.position.y < 9;
      // αν αστόχησε, σηκώνει μια καρέκλα γραφείου
      if (this.chairHeld) {
        this.chair.visible = true;
        this.chair.position.set(this.grapple.position.x, this.grapple.position.y - 1.2, this.grapple.position.z);
        this.chair.rotation.y += dt * 2;
        if (this.grapple.position.y > 8.5) { this.chair.visible = false; this.chairHeld = false; }
      }
    } else {
      this.grapple.visible = false;
      this.grapple.position.y = 7;
    }
  }

  /* ---------------- εφέ ---------------- */
  private burstChip(x: number, y: number, z: number): void {
    if (this.opts.reducedMotion) return;
    const n = this.opts.quality === 'low' ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const mesh = this.sparkPool.find(m => !m.visible);
      if (!mesh) return;
      mesh.visible = true;
      mesh.position.set(x, y, z);
      // ο σπινθήρας ταξιδεύει προς την κάρτα, κάτω από τον αγκώνα
      this.sparks.push({
        mesh,
        vx: (0.4 - x * 0.1) + (Math.random() - 0.5) * 1.5,
        vy: 1.4 + Math.random() * 1.2,
        vz: 2 + Math.random() * 2,
        life: 0.34
      });
    }
  }

  private burstDestroy(x: number, z: number): void {
    const n = this.opts.quality === 'low' ? 5 : 11;
    for (let i = 0; i < n; i++) {
      const mesh = this.sparkPool.find(m => !m.visible);
      if (!mesh) return;
      mesh.visible = true;
      mesh.position.set(x + (Math.random() - 0.5) * 1.6, 0.8 + Math.random(), z);
      this.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 7,
        vy: 2 + Math.random() * 4,
        vz: 3 + Math.random() * 7,
        life: 0.5
      });
    }
  }

  private updateSparks(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) { s.mesh.visible = false; this.sparks.splice(i, 1); continue; }
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += dt * 9;
      s.mesh.scale.setScalar(Math.max(0.2, s.life * 3));
    }
  }

  private updateTrail(sim: Sim, x: number, y: number, z: number): void {
    const on = sim.ocActive && !this.opts.reducedMotion;
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      t.visible = on;
      if (!on) continue;
      const k = i / this.trail.length;
      t.position.set(x + (i % 2 ? 0.55 : -0.55), y + 0.5 + Math.sin(performance.now() * 0.01 + i) * 0.1,
                     z + 1.2 + k * 7);
      (t.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    }
  }

  /* ---------------- κάμερα ---------------- */
  private updateCamera(sim: Sim, dt: number): void {
    const p = sim.player;
    const portrait = this.camera.aspect < 1;
    // δύο κάδρα: στο portrait χρειάζεται μεγαλύτερο ύψος για να φαίνονται
    // και οι τρεις λωρίδες μαζί με το επόμενο εμπόδιο
    const dist = portrait ? 9.4 : 8.4;
    const height = portrait ? 5.1 : 4.2;
    const ahead = portrait ? 14 : 13;
    const baseFov = portrait ? 70 : 60;
    const maxFov = portrait ? 78 : 69;

    const speed01 = Math.max(0, Math.min(1,
      (sim.speed - CONFIG.player.speed) / (CONFIG.player.maxSpeed - CONFIG.player.speed)));

    this.camImpact = Math.max(0, this.camImpact - dt * 2.6);
    this.camShake = Math.max(0, this.camShake - dt * 2.2);
    this.camKick = Math.max(0, this.camKick - dt * 1.8);

    // υστέρηση στην αλλαγή λωρίδας: η κάμερα ακολουθεί, δεν κολλάει
    this.camX += (p.x * 0.62 - this.camX) * Math.min(1, dt * 7);

    const sh = this.opts.reducedMotion ? 0 : this.camShake * this.shakeScale;
    this.camera.position.set(
      this.camX + (Math.random() - 0.5) * sh * 0.3,
      height + p.y * 0.42 - this.camImpact * 0.5 + (Math.random() - 0.5) * sh * 0.2,
      p.z + dist + this.camImpact * 0.6 - this.camKick * 1.2
    );
    this.camera.lookAt(p.x * 0.4, 1.75 + p.y * 0.45, p.z - ahead);

    const fov = baseFov + (maxFov - baseFov) * speed01 + this.camKick * 4;
    this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
    this.camera.updateProjectionMatrix();
  }

  /* ---------------- εισαγωγή ---------------- */
  /** Τοποθετεί τους χαρακτήρες για τα τρία πλάνα της εισαγωγής. */
  stageIntro(shot: number, t: number): void {
    const p = this.hero.root;
    this.applyZone(0, true);
    this.syncTilesStatic();
    this.wife.root.visible = shot === 1;
    this.linRoot.visible = shot === 2;
    this.phone.visible = shot <= 1;
    this.suitcase.visible = shot === 2;
    this.chair.visible = false;

    p.position.set(0, 0, 0);
    p.rotation.y = Math.PI;                 // κοιτά την κάμερα στα δύο πρώτα πλάνα
    poseRig(this.hero, 'idle', 0.016, 0, true);

    if (shot === 0) {
      // 1 · κοντινό στο κινητό· στα γυαλιά του πέφτει το φως της οθόνης
      this.hero.chest.rotation.x = 0.3;
      this.hero.head.rotation.x = 0.34;
      // ο ήρωας κοιτά προς +Z, άρα «μπροστά» του είναι θετικό z
      this.hero.armL.rotation.x = -1.35;
      this.hero.foreL.rotation.x = -0.95;
      this.phone.position.set(0.3, 1.33, 0.56);
      this.phone.rotation.set(-0.42, -0.3, 0.05);
      const k = Math.min(1, t / 2.4);
      this.camera.position.set(0.1 - k * 0.14, 1.72, 2.62 - k * 0.26);
      this.camera.lookAt(0.3, 1.36, 0.5);
      this.camera.fov = 30;

    } else if (shot === 1) {
      // 2 · η σύζυγος διαβάζει πάνω από τον ώμο του
      this.hero.chest.rotation.x = 0.22;
      this.hero.head.rotation.x = 0.1;
      this.hero.armL.rotation.x = -1.3;
      this.hero.foreL.rotation.x = -0.95;
      this.phone.position.set(0.3, 1.32, 0.56);
      this.phone.rotation.set(-0.4, -0.3, 0.05);
      // η σύζυγος στέκεται πίσω από τον ώμο του και διαβάζει
      this.wife.root.position.set(-0.78, 0, -0.46);
      this.wife.root.rotation.y = Math.PI + 0.42;
      poseRig(this.wife, 'idle', 0.016, 0, false);
      this.wife.head.rotation.y = -0.5;
      this.wife.chest.rotation.x = 0.18;
      this.camera.position.set(1.95, 2.08, 3.45);
      this.camera.lookAt(-0.2, 1.42, 0.05);
      this.camera.fov = 42;
      // οι ανεμιστήρες παίρνουν μπρος στην απόλυτη ησυχία
      spinFans(this.hero, 0.016, t > 1.2 ? 1 : 0);

    } else {
      // 3 · η Lin ανοίγει τη βαλίτσα, μετά η κάμερα γλιστρά πίσω από τον ήρωα
      this.linRoot.position.set(-4.6, 0, -9);
      this.linRoot.rotation.y = 0.5;
      this.lin.root.rotation.y = 0.2;
      poseRig(this.lin, 'aim', 0.016, 0, false);
      this.suitcase.position.set(-4.0, 0.5, -8.2);
      this.suitcase.rotation.y = 0.5;
      const k = Math.min(1, Math.max(0, (t - 0.9) / 1.4));
      if (k <= 0) {
        this.camera.position.set(-3.0, 1.5, -6.6);
        this.camera.lookAt(-4.2, 0.75, -8.4);
        this.camera.fov = 40;
      } else {
        // επιστροφή στον ήρωα: ένα βήμα μπροστά και η κάμερα πάει πίσω του
        p.rotation.y = 0;
        poseRig(this.hero, 'run', 0.016, 0.15, true);
        this.camera.position.set(
          lerpN(-3.0, 0, k), lerpN(1.5, 4.2, k), lerpN(-6.6, 8.4, k));
        this.camera.lookAt(0, lerpN(0.9, 1.75, k), lerpN(-8, -13, k));
        this.camera.fov = lerpN(40, 60, k);
      }
    }
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  private syncTilesStatic(): void {
    if (this.activeTiles.length) return;
    let z = TILE_LEN;
    for (let i = 0; i < 9; i++) {
      const obj = this.tileFor(0);
      obj.position.z = z;
      this.activeTiles.push({ obj, z, zone: 0 });
      z -= TILE_LEN;
    }
  }

  /** Τίτλος: ο ήρωας στέκεται και η κάμερα γυρίζει αργά γύρω του. */
  stageTitle(t: number, dt: number): void {
    this.applyZone(0, true);
    this.syncTilesStatic();
    this.hero.root.position.set(0, 0, 0);
    this.hero.root.rotation.y = 0.5;
    poseRig(this.hero, 'idle', dt, 0, true);
    spinFans(this.hero, dt, 0.2);
    this.wife.root.visible = false;
    this.linRoot.visible = false;
    this.chair.visible = false;
    const a = t * 0.25;
    this.camera.position.set(Math.sin(a) * 4.2, 2.3 + Math.sin(a * 0.6) * 0.3, Math.cos(a) * 4.2 + 1.2);
    this.camera.lookAt(0, 1.25, 0);
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  /** Μετρήσεις για τη λειτουργία εντοπισμού σφαλμάτων. */
  /** Θέση του ήρωα στην οθόνη (0..1), για το zoom της cutscene τέλους. */
  heroOnScreen(sim: Sim): { x: number; y: number } {
    const p = sim.player;
    const v = new THREE.Vector3(p.x, p.y + 1.2, p.z).project(this.camera);
    const c = (n: number) => Math.max(0.15, Math.min(0.85, n));
    return { x: c((v.x + 1) / 2), y: c((1 - v.y) / 2) };
  }

  stats(): { calls: number; tris: number; objects: number } {
    return {
      calls: this.renderer.info.render.calls,
      tris: this.renderer.info.render.triangles,
      objects: this.liveObstacles.size + this.liveChips.size + this.activeTiles.length
    };
  }
}
