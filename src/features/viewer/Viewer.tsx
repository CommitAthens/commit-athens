import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getObjectState, objectRadiusPx } from "../../shared/objectState";

/**
 * Full-screen three.js view. Each frame it reads objectState and places the model so its
 * centre is at (x, y) on screen and its bounding-sphere radius is objectRadiusPx(scale).
 * Orthographic camera in pixel units => screen maths is exact (the game relies on this).
 * Owner: Person 2.
 */
export function Viewer({ modelUrl }: { modelUrl: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [modelStatus, setModelStatus] = useState<
    "loading" | "loaded" | "placeholder"
  >("loading");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.dataset.testid = "viewer-canvas";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x475569, 3));
    const key = new THREE.DirectionalLight(0xffffff, 3.5);
    key.position.set(300, 500, 800);
    scene.add(key);

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
    camera.position.z = 1000;

    // pivot: positioned/scaled from objectState. spinner: auto-rotation. model: normalised to radius 1.
    const pivot = new THREE.Group();
    const spinner = new THREE.Group();
    spinner.rotation.x = 0.35;
    pivot.add(spinner);
    scene.add(pivot);

    let disposed = false;
    const addNormalised = (obj: THREE.Object3D) => {
      const sphere = new THREE.Box3()
        .setFromObject(obj)
        .getBoundingSphere(new THREE.Sphere());
      obj.position.sub(sphere.center);
      const wrapper = new THREE.Group();
      wrapper.add(obj);
      wrapper.scale.setScalar(1 / (sphere.radius || 1));
      spinner.add(wrapper);
    };

    new GLTFLoader().load(
      modelUrl,
      (gltf) => {
        if (disposed) return;
        addNormalised(gltf.scene);
        setModelStatus("loaded");
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.warn(
          `[viewer] could not load ${modelUrl}, showing placeholder`,
          err,
        );
        // Power-bank-shaped placeholder so the app works before the real scan exists.
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 1.4, 0.25),
          new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            metalness: 0.2,
            roughness: 0.5,
          }),
        );
        addNormalised(box);
        setModelStatus("placeholder");
      },
    );

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setSize(w, h);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let raf = 0;
    const tick = (now: number) => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      const s = getObjectState();
      pivot.position.set((s.x - 0.5) * w, (0.5 - s.y) * h, 0);
      pivot.scale.setScalar(objectRadiusPx(s.scale, w, h));
      // Gentle sway (not a full spin) so the face overlay keeps facing the viewer.
      spinner.rotation.y = Math.sin(now / 1000) * 0.3;
      spinner.rotation.z = Math.sin(now / 1300) * 0.05;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.forceContextLoss();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [modelUrl]);

  return (
    <div
      ref={hostRef}
      className="absolute inset-0"
      data-model-status={modelStatus}
    >
      {modelStatus === "loading" && (
        <p className="absolute inset-0 flex animate-pulse items-center justify-center text-xl text-slate-300">
          Loading 3D model…
        </p>
      )}
      {modelStatus === "placeholder" && (
        <p className="absolute bottom-3 left-3 rounded bg-amber-500/90 px-2 py-1 text-xs font-medium text-black">
          Placeholder: put the scan at public/models/powerbank.glb
        </p>
      )}
    </div>
  );
}
