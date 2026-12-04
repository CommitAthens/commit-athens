// Browser-safe audio-tag helpers (no Node imports), shared by server routes and the client tool bus.

export function stripAudioTags(text: string): string {
  return text.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
}

export function respectful(text: string): string {
  return `[gently] ${stripAudioTags(text)}`;
}
