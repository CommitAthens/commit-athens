import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  MAX_ITEM_SCALE,
  MIN_ITEM_SCALE,
  loadProgress,
  removeItem,
  setPlacement,
  unlockAll,
  type Placement,
  type RoomProgress,
} from "../features/room/progress";
import { LIBRARY, itemById, visibleLibrary } from "../shared/library";

const ROOM_URL = "/models/room.glb";
/** Bounding-sphere radius of a placed object at size 1 (room units ≈ metres). */
const BASE_RADIUS = 0.2;
/** Width of the side panel, so the room is centred in the space next to it. */
const PANEL_PX = 304;
/** A surface counts as "something to stand on" if its normal points this much up. */
const MIN_UP = 0.6;

interface Placed {
  group: THREE.Group; // position / scale / turn from the saved placement
  inner: THREE.Group; // idle sway
  height: number; // at size 1
}

/**
 * "My Room": a cosy 3D room (Kenney Furniture Kit, CC0). Mouse only:
 * pick an unlocked object in the panel, move over the room and click to drop it on any
 * surface (floor, bed, shelves, desk). Click a placed object to select it: drag to move,
 * mouse wheel or the slider to resize, turn buttons, Remove / Delete key to take it out.
 * /room?unlockall unlocks everything (for demos).
 */
export function RoomPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const facesRef = useRef<SVGSVGElement>(null);
  const [progress, setProgress] = useState<RoomProgress>(() => {
    if (new URLSearchParams(location.search).has("unlockall"))
      unlockAll(LIBRARY.map((i) => i.id));
    return loadProgress();
  });
  const [selected, setSelected] = useState<string | null>(null);

  // Latest React state for the three.js handlers.
  const live = useRef({ progress, selected });
  useEffect(() => {
    live.current = { progress, selected };
  });
  const api = useRef<{ sync: (p: RoomProgress) => void } | null>(null);

  const commit = (next: RoomProgress) => {
    setProgress(next);
    api.current?.sync(next);
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);
    renderer.domElement.dataset.testid = "room-canvas";

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6b5a4a, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(4, 6, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -4,
      right: 4,
      top: 4,
      bottom: -4,
    });
    scene.add(sun);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(4.6, 2.9, 2.0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(1.4, 0.45, -1.6);
    controls.enablePan = false;
    controls.minDistance = 3;
    controls.maxDistance = 7;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 1.25;
    controls.minAzimuthAngle = 0.15;
    controls.maxAzimuthAngle = 1.45;
    controls.enableDamping = true;
    controls.update();

    const loader = new GLTFLoader();
    const cache = new Map<string, Promise<THREE.Object3D>>();
    const loadModel = (url: string) => {
      let p = cache.get(url);
      if (!p) {
        p = loader.loadAsync(url).then((g) => g.scene);
        cache.set(url, p);
      }
      return p;
    };

    /** A model scaled to BASE_RADIUS with its bottom-centre at the origin. */
    async function normalised(url: string) {
      const obj = (await loadModel(url)).clone(true);
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      const box = new THREE.Box3().setFromObject(obj);
      const r = box.getBoundingSphere(new THREE.Sphere()).radius || 1;
      const s = BASE_RADIUS / r;
      const c = box.getCenter(new THREE.Vector3());
      obj.scale.setScalar(s);
      obj.position.set(-c.x * s, -box.min.y * s, -c.z * s);
      return { obj, height: (box.max.y - box.min.y) * s };
    }

    const roomMeshes: THREE.Object3D[] = [];
    let disposed = false;
    loader.load(ROOM_URL, (gltf) => {
      if (disposed) return;
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          roomMeshes.push(o);
        }
      });
      scene.add(gltf.scene);
      sync(live.current.progress);
    });

    // --- placed objects ---
    const placed = new Map<string, Placed>();
    function applyPlacement(entry: Placed, pl: Placement) {
      entry.group.position.set(...pl.pos);
      entry.group.scale.setScalar(pl.scale);
      entry.group.rotation.y = pl.rot;
    }
    function sync(p: RoomProgress) {
      live.current.progress = p;
      for (const [id, entry] of placed) {
        if (!p.items[id]) {
          scene.remove(entry.group);
          placed.delete(id);
        }
      }
      for (const [id, pl] of Object.entries(p.items)) {
        const existing = placed.get(id);
        if (existing) {
          applyPlacement(existing, pl);
          continue;
        }
        const item = itemById(id);
        if (!item) continue;
        const group = new THREE.Group();
        const inner = new THREE.Group();
        group.add(inner);
        const entry: Placed = { group, inner, height: BASE_RADIUS * 2 };
        placed.set(id, entry);
        scene.add(group);
        applyPlacement(entry, pl);
        void normalised(item.modelUrl).then(({ obj, height }) => {
          if (placed.get(id) !== entry) return;
          obj.traverse((o) => (o.userData.itemId = id));
          inner.add(obj);
          entry.height = height;
        });
      }
    }
    api.current = { sync };

    // --- ghost preview while placing ---
    const ghost = new THREE.Group();
    ghost.visible = false;
    scene.add(ghost);
    let ghostFor: string | null = null;
    async function prepareGhost(id: string | null) {
      if (ghostFor === id) return;
      ghostFor = id;
      ghost.clear();
      if (!id) return;
      const item = itemById(id);
      if (!item) return;
      const { obj } = await normalised(item.modelUrl);
      if (ghostFor !== id) return;
      obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = false;
        const fade = (mt: THREE.Material) => {
          const c = mt.clone();
          c.transparent = true;
          c.opacity = 0.55;
          return c;
        };
        m.material = Array.isArray(m.material)
          ? m.material.map(fade)
          : fade(m.material);
      });
      ghost.add(obj);
    }

    // --- selection ring under the selected object ---
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(BASE_RADIUS * 0.9, BASE_RADIUS * 1.05, 48),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    scene.add(ring);

    // --- mouse ---
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const setRay = (e: PointerEvent | WheelEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(ndc, camera);
    };
    /** Closest surface you can stand something on (ignores placed objects; not through walls). */
    const surfaceAt = (e: PointerEvent) => {
      setRay(e);
      const h = ray.intersectObjects(roomMeshes, false)[0];
      if (!h?.face) return null;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      return n.y >= MIN_UP ? h.point : null;
    };
    const placedAt = (e: PointerEvent | WheelEvent) => {
      setRay(e);
      const groups = [...placed.values()].map((p) => p.group);
      const hit = ray.intersectObjects(groups, true)[0];
      return (hit?.object.userData.itemId as string | undefined) ?? null;
    };

    let down: { x: number; y: number; item: string | null } | null = null;
    let dragging = false;
    const isPlacingNew = () => {
      const { selected: sel, progress: prog } = live.current;
      return !!sel && !prog.items[sel];
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const item = isPlacingNew() ? null : placedAt(e);
      down = { x: e.clientX, y: e.clientY, item };
      if (item) {
        controls.enabled = false; // the drag moves the object, not the camera
        live.current.selected = item;
        setSelected(item);
      }
    };
    const onMove = (e: PointerEvent) => {
      const sel = live.current.selected;
      if (isPlacingNew() && sel) {
        void prepareGhost(sel);
        const p = surfaceAt(e);
        ghost.visible = !!p;
        if (p) ghost.position.copy(p);
        el.style.cursor = p ? "copy" : "not-allowed";
        return;
      }
      ghost.visible = false;
      if (down?.item) {
        if (!dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4)
          dragging = true;
        if (dragging) {
          const p = surfaceAt(e);
          const entry = placed.get(down.item);
          if (p && entry) entry.group.position.copy(p);
          el.style.cursor = "grabbing";
        }
        return;
      }
      el.style.cursor = placedAt(e) ? "grab" : "default";
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const wasClick = Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 4;
      const { selected: sel, progress: prog } = live.current;
      if (down.item && dragging) {
        const entry = placed.get(down.item);
        const pl = prog.items[down.item];
        if (entry && pl) {
          const p = entry.group.position;
          commit(setPlacement(down.item, { ...pl, pos: [p.x, p.y, p.z] }));
        }
      } else if (wasClick && sel && !prog.items[sel]) {
        const p = surfaceAt(e);
        if (p) {
          commit(
            setPlacement(sel, { pos: [p.x, p.y, p.z], scale: 1, rot: 0.4 }),
          );
          ghost.visible = false;
          void prepareGhost(null);
        }
      } else if (wasClick && !down.item) {
        live.current.selected = null;
        setSelected(null); // clicked the empty room: deselect
      }
      controls.enabled = true;
      down = null;
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      const { selected: sel, progress: prog } = live.current;
      const pl = sel ? prog.items[sel] : null;
      if (!sel || !pl) return; // nothing selected: wheel zooms the camera
      e.preventDefault();
      e.stopImmediatePropagation();
      const scale = Math.min(
        MAX_ITEM_SCALE,
        Math.max(MIN_ITEM_SCALE, pl.scale * Math.exp(-e.deltaY * 0.0015)),
      );
      commit(setPlacement(sel, { ...pl, scale }));
    };
    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { capture: true, passive: false });

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -PANEL_PX / 2, 0, w, h);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let raf = 0;
    const tmp = new THREE.Vector3();
    const up = new THREE.Vector3();
    const tick = (now: number) => {
      const t = now / 1000;
      const sel = live.current.selected;
      controls.enableZoom = !(sel && live.current.progress.items[sel]);
      controls.update();
      const selEntry = sel ? placed.get(sel) : undefined;
      ring.visible = !!selEntry;
      if (selEntry) {
        ring.position.copy(selEntry.group.position).add(up.set(0, 0.006, 0));
        ring.scale.setScalar(selEntry.group.scale.x);
      }
      const w = host.clientWidth;
      const h = host.clientHeight;
      const svg = facesRef.current;
      for (const [id, entry] of placed) {
        entry.inner.rotation.y = Math.sin(t * 0.9 + id.length) * 0.2;
        const face = svg?.querySelector<SVGGElement>(`[data-face="${id}"]`);
        if (!face) continue;
        const s = entry.group.scale.x;
        tmp
          .copy(entry.group.position)
          .add(up.set(0, entry.height * s * 0.5, 0))
          .project(camera);
        const x = (tmp.x * 0.5 + 0.5) * w;
        const y = (-tmp.y * 0.5 + 0.5) * h;
        const dist = camera.position.distanceTo(entry.group.position);
        const px =
          (entry.height * s * 0.35 * h) /
          (2 * dist * Math.tan((camera.fov * Math.PI) / 360));
        face.setAttribute(
          "transform",
          `translate(${x} ${y}) scale(${Math.max(0.15, px / 40)})`,
        );
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel, { capture: true });
      renderer.forceContextLoss();
      renderer.dispose();
      el.remove();
    };
  }, []);

  // Keyboard: Delete/Backspace removes the selected object, Escape deselects.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected) return;
      if (e.key === "Escape") setSelected(null);
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        progress.items[selected]
      ) {
        const next = removeItem(selected);
        setProgress(next);
        api.current?.sync(next);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, progress]);

  const selItem = selected ? itemById(selected) : null;
  const selPlacement = selected ? progress.items[selected] : undefined;
  const items = visibleLibrary(); // minus objects removed on the dashboard
  const unlockedCount = items.filter((i) =>
    progress.unlocked.includes(i.id),
  ).length;
  const hint = selItem
    ? selPlacement
      ? "Drag to move · scroll to resize · Delete to remove"
      : `Click anywhere in the room to place the ${selItem.name.toLowerCase()}`
    : "";
  const update = (patch: Partial<Placement>) => {
    if (selected && selPlacement)
      commit(setPlacement(selected, { ...selPlacement, ...patch }));
  };

  return (
    <main
      className="relative h-dvh w-full overflow-hidden select-none"
      data-testid="room"
    >
      <div ref={hostRef} className="absolute inset-0" />
      <svg
        ref={facesRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {Object.keys(progress.items).map((id) => (
          <g key={id} data-face={id}>
            <g className="room-blink">
              <ellipse
                cx={-12}
                cy={-4}
                rx={7}
                ry={8}
                fill="white"
                stroke="#0f172a"
                strokeWidth={2}
              />
              <ellipse
                cx={12}
                cy={-4}
                rx={7}
                ry={8}
                fill="white"
                stroke="#0f172a"
                strokeWidth={2}
              />
              <circle cx={-11} cy={-3} r={3.5} fill="#0f172a" />
              <circle cx={13} cy={-3} r={3.5} fill="#0f172a" />
            </g>
            <path
              d="M -9 9 Q 0 17 9 9"
              fill="none"
              stroke="#f8fafc"
              strokeWidth={3}
              strokeLinecap="round"
            />
            <ellipse
              cx={-21}
              cy={7}
              rx={5}
              ry={3}
              fill="#fb7185"
              opacity={0.5}
            />
            <ellipse
              cx={21}
              cy={7}
              rx={5}
              ry={3}
              fill="#fb7185"
              opacity={0.5}
            />
          </g>
        ))}
      </svg>

      <aside className="absolute top-4 bottom-4 left-4 flex w-72 flex-col gap-4 overflow-y-auto rounded-2xl bg-slate-950/75 p-4 ring-1 ring-white/10 backdrop-blur">
        <div>
          <h1 className="text-2xl font-bold">My Room</h1>
          <p className="text-sm text-slate-400">
            {unlockedCount}/{items.length} unlocked · beat an object's score to
            unlock it
          </p>
        </div>

        {selItem && selPlacement && selected && (
          <section
            className="flex flex-col gap-3 rounded-xl bg-emerald-500/10 p-3 ring-1 ring-emerald-400/40"
            data-testid="edit-panel"
          >
            <p className="font-semibold">{selItem.name}</p>
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex justify-between text-slate-300">
                Size{" "}
                <span className="tabular-nums">
                  {Math.round(selPlacement.scale * 100)}%
                </span>
              </span>
              <input
                type="range"
                min={MIN_ITEM_SCALE}
                max={MAX_ITEM_SCALE}
                step={0.05}
                value={selPlacement.scale}
                onChange={(e) => update({ scale: Number(e.target.value) })}
                className="accent-emerald-400"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg bg-white/10 py-1.5 text-sm hover:bg-white/20"
                onClick={() => update({ rot: selPlacement.rot + Math.PI / 8 })}
              >
                ↺ Turn
              </button>
              <button
                type="button"
                className="flex-1 rounded-lg bg-white/10 py-1.5 text-sm hover:bg-white/20"
                onClick={() => update({ rot: selPlacement.rot - Math.PI / 8 })}
              >
                Turn ↻
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg bg-red-500/80 py-1.5 text-sm font-semibold hover:bg-red-500"
                onClick={() => {
                  commit(removeItem(selected));
                  setSelected(null);
                }}
              >
                Remove
              </button>
              <button
                type="button"
                className="flex-1 rounded-lg bg-white/10 py-1.5 text-sm hover:bg-white/20"
                onClick={() => setSelected(null)}
              >
                Done
              </button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-2 gap-2" data-testid="room-items">
          {items.map((item) => {
            const unlocked = progress.unlocked.includes(item.id);
            const inRoom = !!progress.items[item.id];
            const isSel = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setSelected(isSel ? null : item.id)}
                className={`relative flex flex-col overflow-hidden rounded-xl text-left ring-1 transition ${
                  isSel
                    ? "bg-emerald-500/20 ring-2 ring-emerald-400"
                    : "bg-white/5 ring-white/10 enabled:hover:bg-white/10"
                } disabled:cursor-not-allowed`}
              >
                <img
                  src={item.thumbUrl}
                  alt=""
                  className={`aspect-square w-full object-cover ${unlocked ? "" : "opacity-40 grayscale"}`}
                />
                <span className="px-2 pt-1 text-xs font-semibold">
                  {item.name}
                </span>
                <span className="px-2 pb-1.5 text-[11px] text-slate-400">
                  {unlocked
                    ? inRoom
                      ? "In your room · click to edit"
                      : "Click, then place"
                    : `🔒 Score ${item.unlockScore}`}
                </span>
              </button>
            );
          })}
        </div>
        {unlockedCount === 0 && (
          <p className="rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-300">
            Nothing unlocked yet. Play a round and beat the object's score!
          </p>
        )}
      </aside>

      {hint && (
        <p className="pointer-events-none absolute top-4 left-1/2 ml-[152px] -translate-x-1/2 rounded-full bg-emerald-500 px-5 py-2 font-semibold text-black">
          {hint}
        </p>
      )}
      <a
        href="/"
        className="absolute top-4 right-4 rounded-full bg-black/60 px-4 py-2 text-sm hover:bg-black/80"
      >
        ← Play
      </a>
    </main>
  );
}
