/**
 * Hook for voice later (ElevenLabs): call setMouthOpen(0..1) every frame from the audio
 * level while it speaks, and setMouthOpen(null) when it stops. While null, the face
 * "babbles" on its own whenever the object is moving.
 */
let externalMouth: number | null = null;

export function setMouthOpen(value: number | null) {
  externalMouth = value === null ? null : Math.min(1, Math.max(0, value));
}

export function getMouthOpen(): number | null {
  return externalMouth;
}
