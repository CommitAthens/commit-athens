import type { ChatMessage, ExportThread } from './types';

/** How many consecutive DOM messages must match the export to count as an overlap. */
export const OVERLAP_K = 5;

export function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Find the thread whose participants include the partner name shown in the chat header. */
export function findThread(threads: ExportThread[], partnerName: string): ExportThread | undefined {
  const target = normalise(partnerName);
  return threads.find((t) => t.participants.some((p) => normalise(p) === target));
}

/**
 * Index in `exportMsgs` where the first OVERLAP_K messages of `domMsgs` (oldest first) start,
 * or -1 if not found. Compares sender + normalised text, searching newest-first because the
 * overlap is normally near the end of the export.
 */
export function findOverlap(exportMsgs: ChatMessage[], domMsgs: ChatMessage[]): number {
  const k = Math.min(OVERLAP_K, domMsgs.length);
  if (k === 0) return -1;
  for (let i = exportMsgs.length - k; i >= 0; i--) {
    let ok = true;
    for (let j = 0; j < k && ok; j++) {
      const e = exportMsgs[i + j];
      const d = domMsgs[j];
      ok = e.sender === d.sender && normalise(e.text) === normalise(d.text);
    }
    if (ok) return i;
  }
  return -1;
}

/**
 * history = export messages before the overlap + all DOM messages.
 * If there's no overlap, append DOM messages after the export and report the gap.
 */
export function mergeHistory(
  exportMsgs: ChatMessage[],
  domMsgs: ChatMessage[],
): { history: ChatMessage[]; gap: boolean } {
  const idx = findOverlap(exportMsgs, domMsgs);
  if (idx === -1) return { history: [...exportMsgs, ...domMsgs], gap: true };
  return { history: [...exportMsgs.slice(0, idx), ...domMsgs], gap: false };
}
