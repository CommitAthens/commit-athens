import { createHash } from "node:crypto";

export function silentWav(ms: number): Uint8Array<ArrayBuffer> {
  const sampleRate = 16_000;
  const bytesPerSample = 2;
  const dataLength = Math.round(ms * sampleRate / 1000) * bytesPerSample;
  const wav = new Uint8Array(44 + dataLength);
  const header = new DataView(wav.buffer);
  const encoder = new TextEncoder();

  wav.set(encoder.encode("RIFF"), 0);
  header.setUint32(4, wav.length - 8, true);
  wav.set(encoder.encode("WAVEfmt "), 8);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // Mono
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * bytesPerSample, true);
  header.setUint16(32, bytesPerSample, true);
  header.setUint16(34, bytesPerSample * 8, true);
  wav.set(encoder.encode("data"), 36);
  header.setUint32(40, dataLength, true);

  return wav;
}

export function cacheKey(parts: string[]): string {
  return createHash("sha1").update(JSON.stringify(parts)).digest("hex");
}

export function stripAudioTags(text: string): string {
  return text.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
}

export function respectful(text: string): string {
  return `[gently] ${stripAudioTags(text)}`;
}
