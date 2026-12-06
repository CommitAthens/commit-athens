import * as THREE from "three";

// Reads vendor_anims.bin (made by scripts/assets/convert-avatars.cjs): Rocketbox body clips stored as 16-bit
// quaternions at 15 fps plus millimetre offsets of the root bone. Every avatar shares the same skeleton, so one
// pack drives all four vendors.
export interface AnimPack {
  fps: number;
  clips: Map<string, THREE.AnimationClip>;
}

interface Header {
  fps: number;
  bones: string[];
  clips: { name: string; frames: number; rot: number; pos: number }[];
}

/** How much of the clip's sideways and forward root drift is kept, so the vendor stays behind his counter. */
const ROOT_DRIFT = 0.25;

export function parseAnimPack(buf: ArrayBuffer, rootRest: THREE.Vector3): AnimPack {
  const view = new DataView(buf);
  const jsonLen = view.getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jsonLen)).trim()) as Header;
  const data = new Int16Array(buf, 4 + jsonLen);
  const names = header.bones.map((b) => THREE.PropertyBinding.sanitizeNodeName(b));
  const clips = new Map<string, THREE.AnimationClip>();
  for (const c of header.clips) {
    const times = new Float32Array(c.frames);
    for (let f = 0; f < c.frames; f++) times[f] = f / header.fps;
    const tracks: THREE.KeyframeTrack[] = [];
    names.forEach((bone, bi) => {
      const values = new Float32Array(c.frames * 4);
      const q = new THREE.Quaternion();
      const prev = new THREE.Quaternion();
      for (let f = 0; f < c.frames; f++) {
        const o = c.rot + (f * names.length + bi) * 4;
        q.set(data[o]! / 32767, data[o + 1]! / 32767, data[o + 2]! / 32767, data[o + 3]! / 32767).normalize();
        // Keep neighbouring keys on the same hemisphere so interpolation takes the short way round.
        if (f > 0 && q.dot(prev) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        prev.copy(q);
        values.set([q.x, q.y, q.z, q.w], f * 4);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
    });
    const pos = new Float32Array(c.frames * 3);
    for (let f = 0; f < c.frames; f++) {
      const o = c.pos + f * 3;
      pos[f * 3] = rootRest.x + (data[o]! / 1000) * ROOT_DRIFT;
      pos[f * 3 + 1] = rootRest.y + data[o + 1]! / 1000;
      pos[f * 3 + 2] = rootRest.z + (data[o + 2]! / 1000) * ROOT_DRIFT;
    }
    tracks.push(new THREE.VectorKeyframeTrack(`${names[0]}.position`, times, pos));
    clips.set(c.name, new THREE.AnimationClip(c.name, (c.frames - 1) / header.fps, tracks));
  }
  return { fps: header.fps, clips };
}
