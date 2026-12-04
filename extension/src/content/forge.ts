import type { Sender } from '../lib/types';

let enabled = false;

/**
 * Forge mode: clicking a bubble makes it contentEditable. All edits are local DOM changes;
 * nothing is sent and a refresh restores the real chat.
 * TODO(hackathon): implement click handler + outline on hover.
 */
export function toggleForgeMode(): boolean {
  enabled = !enabled;
  document.documentElement.toggleAttribute('data-gaslaight-forge', enabled);
  return enabled;
}

/**
 * Insert a new bubble with `text` by cloning an existing bubble from `sender`.
 * TODO(hackathon): find the last row from that sender, cloneNode(true), replace text, append.
 */
export function insertBubble(sender: Sender, text: string): void {
  console.log('[GaslAIght] insertBubble', sender, text);
}

/**
 * Crop a full-tab screenshot to the chat column.
 * TODO(hackathon): draw dataUrl onto a canvas using rect * devicePixelRatio, return a PNG data URL.
 */
export async function cropToRect(dataUrl: string, rect: DOMRect): Promise<string> {
  void rect;
  return dataUrl;
}

export function download(dataUrl: string, filename = `evidence-${Date.now()}.png`): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
