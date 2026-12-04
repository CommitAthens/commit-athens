import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Mouth } from "../lipsync";
import type { ItemPublic, MarketPublic, VendorAction } from "../types";
import { buildProp, DECOR, normaliseDecor } from "./props";
import { Vendor, type HoldPose, type VendorState } from "./Vendor";

const TALK: Record<MarketPublic["id"], string> = {
  athens: "gestic_talk_excited_01",
  istanbul: "gestic_talk_neutral_01",
  taipei: "gestic_talk_cool",
  lisbon: "gestic_talk_relaxed_01",
};

const LIGHT: Record<MarketPublic["id"], { key: number; keyI: number; hemiSky: number; hemiGround: number; hemiI: number; exposure: number }> = {
  athens: { key: 0xc9d6e8, keyI: 1.6, hemiSky: 0x9fb2c8, hemiGround: 0x3b3128, hemiI: 0.9, exposure: 0.95 },
  istanbul: { key: 0xffc98a, keyI: 2.2, hemiSky: 0xe8c79a, hemiGround: 0x4a2e1c, hemiI: 0.8, exposure: 1.0 },
  taipei: { key: 0xff9b6b, keyI: 1.9, hemiSky: 0x7b8fd0, hemiGround: 0x3a1f2a, hemiI: 0.8, exposure: 1.0 },
  lisbon: { key: 0xfff1d6, keyI: 2.6, hemiSky: 0xcfe3f5, hemiGround: 0x6b5a45, hemiI: 1.0, exposure: 1.0 },
};

const CLOSED: Mouth = { viseme: null, weight: 0, open: 0 };

export interface SceneOptions {
  market: MarketPublic;
  item: ItemPublic;
  calm: boolean;
  onProgress?: (p: number) => void;
}

function woodTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#5a3b22";
  g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${30 + Math.random() * 40},${18 + Math.random() * 20},10,${0.25 + Math.random() * 0.3})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    const y = Math.random() * 128;
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3);
    g.stroke();
  }
  for (let p = 1; p < 4; p++) {
    g.fillStyle = "rgba(15,8,4,0.6)";
    g.fillRect(0, p * 32 - 1, 512, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class StallScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 0.05, 50);
  private clock = new THREE.Clock();
  private vendor: Vendor | null = null;
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private mouthSource: () => Mouth = () => CLOSED;
  private weather: { update: (dt: number, t: number) => void } | null = null;
  private keyLight: THREE.DirectionalLight;
  private flicker: THREE.PointLight | null = null;
  private dpr = 1;
  private slowFrames = 0;
  private fastFrames = 0;
  private disposed = false;
  private camPos = new THREE.Vector3();
  private lookAt = new THREE.Vector3(0, 1.42, 0);
  private anchorV = new THREE.Vector3();
  private pending: { state?: VendorState; hold?: HoldPose } = {};
  /** Element that gets --hx/--hy (px) for the bubble above the vendor's head. */
  anchor: HTMLElement | null = null;
  calm: boolean;

  constructor(private canvas: HTMLCanvasElement, private opts: SceneOptions) {
    this.calm = opts.calm;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const L = LIGHT[opts.market.id];
    this.renderer.toneMappingExposure = L.exposure;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(this.dpr);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.6;
    pmrem.dispose();

    this.keyLight = new THREE.DirectionalLight(L.key, L.keyI);
    this.keyLight.position.set(1.6, 3, 2.4);
    this.scene.add(this.keyLight);
    const rim = new THREE.DirectionalLight(0xffffff, 0.6);
    rim.position.set(-2, 2.5, -2);
    this.scene.add(rim);
    this.scene.add(new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiI));
    if (opts.market.id === "taipei") {
      this.flicker = new THREE.PointLight(0xff6a3d, 1.2, 4, 1.5);
      this.flicker.position.set(0.9, 2.0, 0.6);
      this.scene.add(this.flicker);
    }
    this.buildCounter();
    this.buildWeather();
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement ?? canvas);
    (window as unknown as { __stall?: StallScene }).__stall = this;
  }

  private buildCounter() {
    const tex = woodTexture();
    tex.repeat.set(2, 1);
    const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const front = tex.clone();
    front.repeat.set(2, 2.5);
    front.needsUpdate = true;
    const frontMat = new THREE.MeshStandardMaterial({ map: front, roughness: 0.8, color: 0xcbb8a5 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.58), top);
    slab.position.set(0, 0.925, 0.63);
    this.scene.add(slab);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.9, 0.52), frontMat);
    body.position.set(0, 0.45, 0.64);
    this.scene.add(body);
    // A strip of cloth along the front edge, coloured per market.
    const cloth = { athens: 0x2c4a6b, istanbul: 0x7a1f24, taipei: 0xb0352a, lisbon: 0x1f4fa3 }[this.opts.market.id];
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 0.01), new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.9 }));
    strip.position.set(0, 0.86, 0.925);
    this.scene.add(strip);
  }

  private buildWeather() {
    const kind = this.opts.market.weather;
    if (kind === "rain") {
      const n = 900;
      const pos = new Float32Array(n * 6);
      const speed = new Float32Array(n);
      const seed = (i: number) => {
        const x = (Math.random() - 0.5) * 6;
        const y = Math.random() * 3.6;
        const z = -2.6 + Math.random() * 1.9;
        pos.set([x, y, z, x + 0.01, y - 0.09, z], i * 6);
        speed[i] = 5 + Math.random() * 2.5;
      };
      for (let i = 0; i < n; i++) seed(i);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbfd0e4, transparent: true, opacity: 0.35 }));
      lines.frustumCulled = false;
      this.scene.add(lines);
      this.weather = {
        update: (dt) => {
          const k = this.calm ? 0.35 : 1;
          for (let i = 0; i < n; i++) {
            const dy = speed[i]! * dt * k;
            pos[i * 6 + 1] -= dy;
            pos[i * 6 + 4] -= dy;
            pos[i * 6] += dy * 0.08;
            pos[i * 6 + 3] += dy * 0.08;
            if (pos[i * 6 + 1]! < 0) seed(i);
          }
          geo.attributes.position!.needsUpdate = true;
        },
      };
    } else if (kind === "dust" || kind === "sun") {
      const n = 160;
      const pos = new Float32Array(n * 3);
      const base = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        base.set([(Math.random() - 0.5) * 3.2, 0.9 + Math.random() * 1.6, -1 + Math.random() * 2], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: kind === "dust" ? 0xffd9a0 : 0xffffff, size: 0.012, transparent: true, opacity: 0.55, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      this.scene.add(pts);
      this.weather = {
        update: (_dt, t) => {
          const k = this.calm ? 0.2 : 1;
          for (let i = 0; i < n; i++) {
            pos[i * 3] = base[i * 3]! + Math.sin(t * 0.3 * k + i) * 0.08;
            pos[i * 3 + 1] = base[i * 3 + 1]! + Math.sin(t * 0.2 * k + i * 1.7) * 0.06;
            pos[i * 3 + 2] = base[i * 3 + 2]! + Math.cos(t * 0.25 * k + i) * 0.05;
          }
          geo.attributes.position!.needsUpdate = true;
        },
      };
    }
  }

  async load(): Promise<void> {
    const parts = { avatar: 0, anims: 0, prop: 0 };
    const report = () => this.opts.onProgress?.(Math.min(0.99, parts.avatar * 0.6 + parts.anims * 0.25 + parts.prop * 0.15));
    const manager = new THREE.LoadingManager();
    const loader = new GLTFLoader(manager);
    const animUrl = "/models/vendor_anims.bin";
    const anims = (async () => {
      const res = await fetch(animUrl);
      if (!res.ok) throw new Error("Could not load the vendor's animations");
      const total = Number(res.headers.get("content-length")) || 0;
      if (!res.body || !total) {
        const b = await res.arrayBuffer();
        parts.anims = 1;
        report();
        return b;
      }
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        parts.anims = Math.min(1, got / total);
        report();
      }
      const out = new Uint8Array(got);
      let o = 0;
      for (const c of chunks) {
        out.set(c, o);
        o += c.length;
      }
      return out.buffer;
    })();
    const gltfP = new Promise<THREE.Object3D>((resolve, reject) => {
      loader.load(this.opts.market.avatar, (g) => resolve(g.scene), (e) => {
        if (e.total) {
          parts.avatar = e.loaded / e.total;
          report();
        }
      }, reject);
    });
    const propP = buildProp(this.opts.item.prop, loader).then((p) => {
      parts.prop = 1;
      report();
      return p;
    });
    const decorP = Promise.all((DECOR[this.opts.market.id] ?? []).map(async (d) => {
      try {
        const g = await loader.loadAsync(`/models/props/${d.file}`);
        const o = normaliseDecor(g.scene, d.size);
        o.position.set(d.at[0], 0.95 + d.at[1], d.at[2]);
        o.rotation.y = d.rotY;
        return o;
      } catch {
        return null;
      }
    }));
    const [scene, buf, prop, decor] = await Promise.all([gltfP, anims, propP, decorP]);
    if (this.disposed) return;
    const vendor = new Vendor(scene, buf, TALK[this.opts.market.id]);
    vendor.calm = this.calm;
    vendor.setProp(prop);
    vendor.root.position.set(0, 0, 0);
    this.scene.add(vendor.root);
    for (const d of decor) if (d) this.scene.add(d);
    this.vendor = vendor;
    if (this.pending.state) vendor.setState(this.pending.state);
    if (this.pending.hold) vendor.setHold(this.pending.hold);
    this.opts.onProgress?.(1);
    this.clock.start();
    this.loop();
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    const t = this.clock.elapsedTime;
    this.adapt(dt);
    this.weather?.update(dt, t);
    if (this.flicker) this.flicker.intensity = 1.1 + (this.calm ? 0 : Math.sin(t * 13) * 0.08 + (Math.random() < 0.02 ? -0.5 : 0));
    // A little handheld drift so the shot never looks frozen.
    const drift = this.calm ? 0 : 1;
    this.camera.position.set(this.camPos.x + Math.sin(t * 0.21) * 0.012 * drift, this.camPos.y + Math.sin(t * 0.17) * 0.008 * drift, this.camPos.z);
    this.camera.lookAt(this.lookAt);
    this.vendor?.update(dt, this.camera.position, this.mouthSource());
    this.renderer.render(this.scene, this.camera);
    this.placeAnchor();
  };

  private adapt(dt: number) {
    if (dt > 0.022) this.slowFrames++;
    else this.fastFrames++;
    if (this.slowFrames + this.fastFrames < 90) return;
    if (this.slowFrames > 45 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.resize();
    }
    this.slowFrames = 0;
    this.fastFrames = 0;
  }

  private placeAnchor() {
    if (!this.anchor || !this.vendor) return;
    this.vendor.headAnchor(this.anchorV).project(this.camera);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.anchor.style.setProperty("--hx", `${((this.anchorV.x + 1) / 2) * w}px`);
    this.anchor.style.setProperty("--hy", `${((1 - this.anchorV.y) / 2) * h}px`);
  }

  resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    if (aspect >= 1) {
      this.camera.fov = 36;
      this.camPos.set(0, 1.5, 1.75);
      this.lookAt.set(0, 1.42, 0);
    } else {
      // Portrait: back off and widen so about a metre of stall stays in view across.
      const dist = 2.05;
      const needH = 1.1 / aspect;
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(needH / 2 / (dist + 0.2)));
      this.camera.fov = Math.min(62, Math.max(40, fov));
      this.camPos.set(0, 1.46, dist);
      this.lookAt.set(0, 1.36, 0);
    }
    this.camera.updateProjectionMatrix();
  }

  setMouthSource(fn: () => Mouth) {
    this.mouthSource = fn;
  }

  setState(s: VendorState) {
    this.pending.state = s;
    this.vendor?.setState(s);
  }

  setHold(h: HoldPose) {
    this.pending.hold = h;
    this.vendor?.setHold(h);
  }

  setCalm(c: boolean) {
    this.calm = c;
    if (this.vendor) this.vendor.calm = c;
  }

  /** The vendor's body language for one of his moves. */
  react(action: VendorAction) {
    const v = this.vendor;
    if (!v) {
      this.pending.hold = action === "open" ? "show" : action === "deal" ? "handover" : "rest";
      return;
    }
    switch (action) {
      case "open":
        v.setHold("show");
        v.gesture("present");
        v.setFace("smile", 2);
        break;
      case "concede":
        v.setHold("rest");
        v.gesture("shrug");
        break;
      case "hold":
      case "final":
        v.setHold("rest");
        v.gesture("deny");
        break;
      case "scoff":
        v.setHold("rest");
        v.gesture("deny");
        v.setFace("frown", 3);
        break;
      case "tease":
        v.setHold("rest");
        v.gesture("laugh");
        v.setFace("smile", 3);
        break;
      case "deal":
        v.setHold("handover");
        v.gesture("nod");
        v.setFace("smile", 5);
        break;
      case "last_offer":
        v.setHold("show");
        v.gesture("wave");
        break;
      case "let_go":
      case "done":
        v.setHold("rest");
        v.gesture("shrug");
        break;
    }
  }

  debug() {
    return this.vendor?.debug() ?? null;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.vendor?.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.LineSegments).isLineSegments) {
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => x?.dispose());
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    const w = window as unknown as { __stall?: StallScene };
    if (w.__stall === this) delete w.__stall;
  }
}
