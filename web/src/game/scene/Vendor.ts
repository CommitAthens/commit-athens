import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Mouth } from "../lipsync";
import { parseAnimPack } from "./animpack";
import type { HeldProp } from "./props";

export type VendorState = "idle" | "listening" | "thinking" | "speaking";
export type Gesture = "present" | "shrug" | "deny" | "laugh" | "nod" | "wave";
export type HoldPose = "rest" | "show" | "handover";
export type Face = "neutral" | "smile" | "frown" | "brow";

const GESTURE_CLIP: Record<Gesture, { clip: string; max: number }> = {
  present: { clip: "gestic_presentation_right_01", max: 4.2 },
  shrug: { clip: "gestic_shrug_01", max: 2 },
  deny: { clip: "gestic_listen_deny_01", max: 3 },
  laugh: { clip: "gestic_laugh_low", max: 3.2 },
  nod: { clip: "gestic_listen_accept_01", max: 3.5 },
  wave: { clip: "wave_01", max: 2.8 },
};

/** Where the right hand goes for each pose, in the vendor's own space (he faces +z; his right is -x). */
const HOLD: Record<HoldPose, THREE.Vector3> = {
  rest: new THREE.Vector3(-0.22, 1.08, 0.24),
  show: new THREE.Vector3(-0.16, 1.36, 0.4),
  handover: new THREE.Vector3(-0.08, 1.18, 0.5),
};

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const q = () => new THREE.Quaternion();
const _a = v(), _b = v(), _c = v(), _t = v(), _e = v(), _u = v(), _w = v(), _tmp = v();
const _q1 = q(), _q2 = q(), _q3 = q();
const _m = new THREE.Matrix4();

function bone(root: THREE.Object3D, name: string): THREE.Object3D {
  const o = root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));
  if (!o) throw new Error(`Missing bone ${name}`);
  return o;
}

function worldPos(o: THREE.Object3D, out: THREE.Vector3) {
  return out.setFromMatrixPosition(o.matrixWorld);
}

/** Rotate a bone by a rotation given in world space. */
function rotateWorld(o: THREE.Object3D, delta: THREE.Quaternion) {
  o.getWorldQuaternion(_q1);
  o.parent!.getWorldQuaternion(_q2);
  _q1.premultiply(delta);
  o.quaternion.copy(_q2.invert().multiply(_q1));
  o.updateMatrixWorld(true);
}

/** Rotate a bone so that `child` (a descendant) moves toward `target`. */
function aim(o: THREE.Object3D, child: THREE.Object3D, target: THREE.Vector3) {
  worldPos(o, _a);
  worldPos(child, _b);
  _u.subVectors(_b, _a).normalize();
  _w.subVectors(target, _a).normalize();
  if (_u.lengthSq() < 1e-8 || _w.lengthSq() < 1e-8) return;
  _q3.setFromUnitVectors(_u, _w);
  rotateWorld(o, _q3);
}

function setWorldQuat(o: THREE.Object3D, world: THREE.Quaternion) {
  o.parent!.getWorldQuaternion(_q2);
  o.quaternion.copy(_q2.invert().multiply(world));
  o.updateMatrixWorld(true);
}

function frameQuat(x: THREE.Vector3, y: THREE.Vector3, out: THREE.Quaternion) {
  const X = x.clone().normalize();
  const Z = v().crossVectors(X, y).normalize();
  const Y = v().crossVectors(Z, X);
  _m.makeBasis(X, Y, Z);
  return out.setFromRotationMatrix(_m);
}

interface Look { bone: THREE.Object3D; fwd: THREE.Vector3; max: number }

export class Vendor {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private clips: Map<string, THREE.AnimationClip>;
  private current: THREE.AnimationAction | null = null;
  private oneShot: { action: THREE.AnimationAction; until: number } | null = null;
  private state: VendorState = "idle";
  private time = 0;
  private bones: Record<string, THREE.Object3D> = {};
  private fingers: { bone: THREE.Object3D; axis: THREE.Vector3; k: number }[] = [];
  private semLocal = q();
  private grip = new THREE.Group();
  private holder = new THREE.Group();
  private prop: HeldProp | null = null;
  private hold: HoldPose = "rest";
  private holdTarget = HOLD.rest.clone();
  private ikWeight = 0;
  private open = 0;
  private looks: Look[] = [];
  private lookWeight = 1;
  private morphs: { mesh: THREE.Mesh; dict: Map<string, number> }[] = [];
  private morphNow = new Map<string, number>();
  private blinkAt = 2;
  private face: Face = "neutral";
  private faceUntil = 0;
  calm = false;

  constructor(
    gltfScene: THREE.Object3D,
    animBuf: ArrayBuffer,
    private talkClip: string,
  ) {
    this.root.add(this.body);
    this.body.add(gltfScene);
    gltfScene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.frustumCulled = false;
        if (m.morphTargetDictionary && m.morphTargetInfluences) {
          const dict = new Map<string, number>();
          for (const [k, i] of Object.entries(m.morphTargetDictionary)) dict.set(k.toLowerCase(), i);
          this.morphs.push({ mesh: m, dict });
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          const s = mat as THREE.MeshStandardMaterial;
          if (s.isMeshStandardMaterial) s.envMapIntensity = 0.8;
        }
      }
    });
    for (const n of [
      "Bip01", "Bip01 Head", "Bip01 Neck", "Bip01 REye", "Bip01 LEye",
      "Bip01 R UpperArm", "Bip01 R Forearm", "Bip01 R Hand",
      "Bip01 R Finger0", "Bip01 R Finger1", "Bip01 R Finger2", "Bip01 R Finger4",
    ]) this.bones[n] = bone(gltfScene, n);

    const rest = this.bones["Bip01"]!.position.clone();
    this.clips = parseAnimPack(animBuf, rest).clips;
    this.mixer = new THREE.AnimationMixer(gltfScene);

    // Pose the idle clip and turn the whole body so the eyes look down +z, toward the player.
    this.play(this.loopFor("idle"), 0);
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    const head = worldPos(this.bones["Bip01 Head"]!, v());
    const eyes = worldPos(this.bones["Bip01 REye"]!, v()).add(worldPos(this.bones["Bip01 LEye"]!, v())).multiplyScalar(0.5);
    const dir = eyes.sub(head);
    this.body.rotation.y = -Math.atan2(dir.x, dir.z);
    this.root.updateMatrixWorld(true);
    this.setupHand();
    this.setupLook();
  }

  static async load(loader: GLTFLoader, url: string, animBuf: ArrayBuffer, talkClip: string): Promise<Vendor> {
    const gltf = await loader.loadAsync(url);
    return new Vendor(gltf.scene, animBuf, talkClip);
  }

  private setupHand() {
    const hand = this.bones["Bip01 R Hand"]!;
    const h = worldPos(hand, v());
    const f1 = worldPos(this.bones["Bip01 R Finger1"]!, v()).sub(h);
    const f2 = worldPos(this.bones["Bip01 R Finger2"]!, v()).sub(h);
    const f4 = worldPos(this.bones["Bip01 R Finger4"]!, v()).sub(h);
    const x = f2.clone().normalize();
    const y = v().crossVectors(f1, f4).normalize();
    // Make sure the palm normal points away from the back of the hand: the thumb sits on the +z side.
    const thumb = worldPos(this.bones["Bip01 R Finger0"]!, v()).sub(h);
    const sem = frameQuat(x, y, q());
    const zAxis = v(0, 0, 1).applyQuaternion(sem);
    if (zAxis.dot(thumb) < 0) frameQuat(x, y.negate(), sem);
    const handQ = hand.getWorldQuaternion(q());
    this.semLocal.copy(handQ.clone().invert().multiply(sem));
    const scale = hand.getWorldScale(v());
    this.grip.quaternion.copy(this.semLocal);
    this.grip.scale.setScalar(1 / Math.max(scale.x, 1e-6));
    hand.add(this.grip);
    this.grip.add(this.holder);

    // Curl axis for each finger joint: the semantic thumb axis expressed in that joint's own frame.
    const zWorld = v(0, 0, 1).applyQuaternion(sem);
    for (let f = 1; f <= 4; f++) {
      for (const suffix of ["", "1", "2"]) {
        const b = this.bones[`f${f}${suffix}`] = bone(this.body, `Bip01 R Finger${f}${suffix}`);
        const local = zWorld.clone().applyQuaternion(b.getWorldQuaternion(q()).invert()).normalize();
        this.fingers.push({ bone: b, axis: local, k: suffix === "" ? 0.8 : 1 });
      }
    }
  }

  private setupLook() {
    const fwd = v(0, 0, 1);
    for (const [name, max] of [["Bip01 Neck", 0.25], ["Bip01 Head", 0.45], ["Bip01 REye", 0.3], ["Bip01 LEye", 0.3]] as const) {
      const b = this.bones[name]!;
      const local = fwd.clone().applyQuaternion(b.getWorldQuaternion(q()).invert()).normalize();
      this.looks.push({ bone: b, fwd: local, max });
    }
  }

  /** Put the item in his hand. */
  setProp(p: HeldProp) {
    if (this.prop) this.holder.remove(this.prop.object);
    this.prop = p;
    const o = p.object;
    if (p.grip === "palm") {
      o.rotation.set(0, Math.PI / 2, 0);
      o.position.set(0.085, 0.025, 0);
    } else {
      o.rotation.set(Math.PI / 2, 0, 0);
      o.position.set(0.075, 0.035, p.grip === "hang" ? -0.02 : 0);
    }
    this.holder.add(o);
  }

  private loopFor(s: VendorState): string {
    switch (s) {
      case "speaking": return this.talkClip;
      case "listening": return "gestic_listen_neutral_01";
      case "thinking": return "gestic_thoughtful_01";
      default: return "idle_neutral_01";
    }
  }

  private play(name: string, fade = 0.35, once = false): THREE.AnimationAction | null {
    const clip = this.clips.get(name);
    if (!clip) return null;
    const action = this.mixer.clipAction(clip);
    action.reset();
    action.enabled = true;
    action.setEffectiveWeight(1);
    if (once) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopPingPong, Infinity);
      // Long gesture loops start somewhere in the middle so every round looks a little different.
      action.time = Math.random() * clip.duration * 0.5;
    }
    action.play();
    if (this.current && this.current !== action) this.current.crossFadeTo(action, fade, false);
    this.current = action;
    return action;
  }

  setState(s: VendorState) {
    if (s === this.state && this.current) return;
    this.state = s;
    if (this.oneShot) return; // the state loop resumes when the gesture ends
    this.play(this.loopFor(s));
  }

  gesture(g: Gesture) {
    const spec = GESTURE_CLIP[g];
    const action = this.play(spec.clip, 0.3, true);
    if (!action) return;
    const dur = Math.min(spec.max, action.getClip().duration);
    this.oneShot = { action, until: this.time + dur };
  }

  setHold(p: HoldPose) {
    this.hold = p;
  }

  setFace(f: Face, seconds = 2.5) {
    this.face = f;
    this.faceUntil = this.time + seconds;
  }

  /** World position just above the head, for the subtitle bubble. */
  headAnchor(out: THREE.Vector3) {
    return worldPos(this.bones["Bip01 Head"]!, out).add(_tmp.set(0, 0.26, 0));
  }

  update(dt: number, camera: THREE.Vector3, mouth: Mouth) {
    this.time += dt;
    if (this.oneShot && this.time >= this.oneShot.until) {
      this.oneShot = null;
      this.play(this.loopFor(this.state), 0.45);
    }
    this.mixer.update(this.calm ? dt * 0.8 : dt);
    this.root.updateMatrixWorld(true);
    this.solveArm(dt);
    this.solveLook(dt, camera);
    this.updateFace(dt, mouth);
  }

  private solveArm(dt: number) {
    if (!this.prop) return;
    const k = 1 - Math.exp(-dt * 5);
    this.ikWeight += (1 - this.ikWeight) * k;
    const goal = HOLD[this.hold];
    this.holdTarget.lerp(goal, 1 - Math.exp(-dt * (this.calm ? 3 : 4.5)));
    const sway = this.calm ? 0 : 1;
    _t.copy(this.holdTarget);
    _t.y += Math.sin(this.time * 1.7) * 0.008 * sway + (this.state === "speaking" ? Math.sin(this.time * 5.3) * 0.006 * sway : 0);
    _t.x += Math.sin(this.time * 0.9) * 0.006 * sway;
    this.root.localToWorld(_t);

    const upper = this.bones["Bip01 R UpperArm"]!;
    const fore = this.bones["Bip01 R Forearm"]!;
    const hand = this.bones["Bip01 R Hand"]!;
    worldPos(upper, _a);
    worldPos(fore, _b);
    worldPos(hand, _c);
    // Blend from the animated hand position toward the hold target.
    _t.lerpVectors(_c, _t, this.ikWeight);
    const lab = _a.distanceTo(_b);
    const lcb = _b.distanceTo(_c);
    const d = THREE.MathUtils.clamp(_a.distanceTo(_t), Math.abs(lab - lcb) + 1e-3, lab + lcb - 1e-3);
    _u.subVectors(_t, _a).normalize();
    const x = (lab * lab - lcb * lcb + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, lab * lab - x * x));
    // Elbow hangs down and out to his right.
    _w.set(-0.6, -1, -0.3).transformDirection(this.root.matrixWorld);
    _w.addScaledVector(_u, -_w.dot(_u)).normalize();
    _e.copy(_a).addScaledVector(_u, x).addScaledVector(_w, h);
    aim(upper, fore, _e);
    aim(fore, hand, _t);

    // Hand orientation from the grip kind and pose.
    const grip = this.prop.grip;
    const X = v(), Y = v();
    if (grip === "palm") {
      if (this.hold === "show") { X.set(0.25, 0.3, 1); Y.set(0, 1, -0.3); }
      else if (this.hold === "handover") { X.set(0.15, 0.05, 1); Y.set(0, 1, -0.05); }
      else { X.set(0.3, 0.02, 1); Y.set(0, 1, 0); }
    } else {
      X.set(0.05, this.hold === "show" ? 0.25 : 0, 1);
      Y.set(1, grip === "pole" ? 0.22 : 0, 0);
    }
    const rq = this.root.getWorldQuaternion(q());
    X.applyQuaternion(rq);
    Y.applyQuaternion(rq);
    const D = frameQuat(X, Y, q());
    const animated = hand.getWorldQuaternion(q());
    const want = D.multiply(this.semLocal.clone().invert());
    setWorldQuat(hand, animated.slerp(want, this.ikWeight));

    // Close the fingers: a fist round a pole, a gentle cup under a palm item.
    const curl = (grip === "palm" ? 0.22 : 1.25) * this.ikWeight;
    for (const f of this.fingers) {
      _q1.setFromAxisAngle(f.axis, curl * f.k);
      f.bone.quaternion.multiply(_q1);
    }
    hand.updateMatrixWorld(true);

    if (this.prop.setOpen) {
      const target = this.hold === "show" ? 1 : 0;
      this.open += (target - this.open) * (1 - Math.exp(-dt * (this.calm ? 6 : 3.2)));
      this.prop.setOpen(this.open);
    }
  }

  private solveLook(dt: number, camera: THREE.Vector3) {
    const want = this.state === "thinking" ? 0.45 : 1;
    this.lookWeight += (want - this.lookWeight) * (1 - Math.exp(-dt * 3));
    for (const l of this.looks) {
      worldPos(l.bone, _a);
      const cur = l.fwd.clone().applyQuaternion(l.bone.getWorldQuaternion(_q1));
      _b.subVectors(camera, _a).normalize();
      _q3.setFromUnitVectors(cur, _b);
      const angle = 2 * Math.acos(THREE.MathUtils.clamp(_q3.w, -1, 1));
      const f = angle > 1e-4 ? Math.min(1, l.max / angle) * this.lookWeight : 0;
      const delta = new THREE.Quaternion().slerp(_q3, f);
      rotateWorld(l.bone, delta);
    }
  }

  private setMorph(name: string, target: number, rate: number, dt: number) {
    const key = name.toLowerCase();
    const cur = this.morphNow.get(key) ?? 0;
    const next = cur + (target - cur) * (1 - Math.exp(-dt * rate));
    this.morphNow.set(key, next);
    for (const m of this.morphs) {
      const i = m.dict.get(key);
      if (i !== undefined) m.mesh.morphTargetInfluences![i] = next;
    }
  }

  private updateFace(dt: number, mouth: Mouth) {
    if (!this.morphs.length) return;
    const visemes = ["sil", "pp", "ff", "th", "dd", "kk", "ch", "ss", "nn", "rr", "aa", "e", "i", "o", "u"];
    const active = mouth.viseme ? mouth.viseme.toLowerCase() : null;
    for (const name of visemes) this.setMorph(`viseme_${name}`, name === active ? mouth.weight * 0.85 : 0, 22, dt);
    this.setMorph("JawOpen", mouth.open * 0.35, 22, dt);

    // Blink every two to five seconds.
    let blink = 0;
    if (this.time > this.blinkAt) {
      const p = (this.time - this.blinkAt) / 0.16;
      blink = p < 1 ? Math.sin(p * Math.PI) : 0;
      if (p >= 1) this.blinkAt = this.time + 2 + Math.random() * 3;
    }
    for (const side of ["Left", "Right"]) {
      const i = `EyeBlink${side}`;
      this.morphNow.set(i.toLowerCase(), blink);
      for (const m of this.morphs) {
        const idx = m.dict.get(i.toLowerCase());
        if (idx !== undefined) m.mesh.morphTargetInfluences![idx] = blink;
      }
    }

    const face = this.time < this.faceUntil ? this.face : this.state === "thinking" ? "brow" : "neutral";
    const smile = face === "smile" ? 0.65 : this.state === "speaking" ? 0.12 : 0.05;
    this.setMorph("MouthSmileLeft", smile, 4, dt);
    this.setMorph("MouthSmileRight", smile, 4, dt);
    this.setMorph("MouthFrownLeft", face === "frown" ? 0.55 : 0, 4, dt);
    this.setMorph("MouthFrownRight", face === "frown" ? 0.55 : 0, 4, dt);
    this.setMorph("BrowDownLeft", face === "frown" ? 0.6 : 0, 4, dt);
    this.setMorph("BrowDownRight", face === "frown" ? 0.6 : 0, 4, dt);
    this.setMorph("BrowInnerUp", face === "brow" ? 0.55 : face === "smile" ? 0.15 : 0, 4, dt);
  }

  /** Values for tuning in the browser console. */
  debug() {
    const hand = this.bones["Bip01 R Hand"]!;
    const sem = hand.getWorldQuaternion(q()).multiply(this.semLocal);
    return {
      palmNormal: v(0, 1, 0).applyQuaternion(sem).toArray().map((n) => +n.toFixed(2)),
      fingers: v(1, 0, 0).applyQuaternion(sem).toArray().map((n) => +n.toFixed(2)),
      hand: worldPos(hand, v()).toArray().map((n) => +n.toFixed(2)),
      head: worldPos(this.bones["Bip01 Head"]!, v()).toArray().map((n) => +n.toFixed(2)),
      state: this.state,
      hold: this.hold,
    };
  }

  dispose() {
    this.mixer.stopAllAction();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => x.dispose());
      }
    });
  }
}
