import type { RoundPublic, SavedRound } from "./types";

// Finished rounds are kept on this device only.
const KEY = "bargain.rounds.v1";
const MAX = 40;

export function loadHistory(): SavedRound[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? (list as SavedRound[]).filter((r) => r && typeof r.roundId === "string" && r.round?.receipt) : [];
  } catch {
    return [];
  }
}

export function saveRound(round: RoundPublic): SavedRound[] {
  if (!round.receipt) return loadHistory();
  const list = loadHistory().filter((r) => r.roundId !== round.roundId);
  list.unshift({ roundId: round.roundId, at: Date.now(), marketId: round.marketId, itemId: round.itemId, round });
  const trimmed = list.slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    /* storage full or blocked: the round still shows, it just is not kept */
  }
  return trimmed;
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

export interface Prefs { volume: number; muted: boolean; subtitles: boolean; calm: boolean; micNotice: boolean }
const PREFS = "bargain.prefs.v1";
export const DEFAULT_PREFS: Prefs = { volume: 0.9, muted: false, subtitles: true, calm: false, micNotice: false };

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    return { ...DEFAULT_PREFS, calm, ...(raw ? (JSON.parse(raw) as Partial<Prefs>) : {}) };
  } catch {
    return DEFAULT_PREFS;
  }
}
export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS, JSON.stringify(p));
  } catch {
    /* not kept */
  }
}
