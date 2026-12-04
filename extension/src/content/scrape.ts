import type { ChatMessage, Sender } from '../lib/types';
import { normalise } from '../lib/merge';
import { SELECTORS } from './selectors';

export const MAX_SCROLLS = 30;
export const LOAD_TIMEOUT_MS = 1500;
/** Extra wait after a scroll so layout settles before reading senders by position. */
const SETTLE_MS = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Display name of the chat partner (first line of the header profile link). */
export function getPartnerName(): string {
  const link = document.querySelector<HTMLElement>(SELECTORS.headerProfileLink);
  return link?.innerText.split('\n')[0].trim() ?? '';
}

/** The scrollable message list: the nearest scrollable ancestor of a message bubble. */
export function getScroller(): HTMLElement | null {
  let el = document.querySelector<HTMLElement>(SELECTORS.message)?.parentElement ?? null;
  while (el && !['scroll', 'auto'].includes(getComputedStyle(el).overflowY)) el = el.parentElement;
  return el;
}

/**
 * Who sent a bubble, judged by which side of the scroller it sits closer to.
 * Returns null for bubbles that aren't laid out (zero width), which is what caused
 * wrong senders while scrolling.
 */
export function senderOf(article: Element, scroller: HTMLElement): Sender | null {
  const r = article.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  const s = scroller.getBoundingClientRect();
  return s.right - r.right < r.left - s.left ? 'me' : 'partner';
}

/** Read the text bubbles currently in the DOM, oldest first. Non-text bubbles are skipped. */
export function readVisibleMessages(scroller = getScroller()): ChatMessage[] {
  if (!scroller) return [];
  const out: { top: number; msg: ChatMessage }[] = [];
  for (const a of scroller.querySelectorAll(SELECTORS.message)) {
    const text = a.querySelector<HTMLElement>(SELECTORS.bubbleText)?.innerText.trim();
    const sender = senderOf(a, scroller);
    if (!text || !sender) continue;
    out.push({ top: a.getBoundingClientRect().top, msg: { sender, text, source: 'dom' } });
  }
  return out.sort((x, y) => x.top - y.top).map((x) => x.msg);
}

const same = (a: ChatMessage, b: ChatMessage) => a.sender === b.sender && normalise(a.text) === normalise(b.text);

/**
 * Merge an older-or-overlapping snapshot into what we've collected so far (both oldest first).
 * Finds the longest run where the end of `older` equals the start of `acc`.
 */
export function mergeSnapshot(older: ChatMessage[], acc: ChatMessage[]): ChatMessage[] {
  if (!acc.length) return older;
  for (let k = Math.min(older.length, acc.length); k > 0; k--) {
    let ok = true;
    for (let i = 0; i < k && ok; i++) ok = same(older[older.length - k + i], acc[i]);
    if (ok) return [...older.slice(0, older.length - k), ...acc];
  }
  // Snapshot fully inside what we already have (nothing new loaded).
  const isInside = acc.some((_, i) => older.every((m, j) => acc[i + j] && same(m, acc[i + j])));
  return isInside ? acc : [...older, ...acc];
}

/** Resolve true when new nodes appear inside `el`, or false after `timeoutMs`. */
export function waitForMutation(el: HTMLElement, timeoutMs = LOAD_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const obs = new MutationObserver(() => {
      obs.disconnect();
      clearTimeout(t);
      resolve(true);
    });
    const t = setTimeout(() => {
      obs.disconnect();
      resolve(false);
    }, timeoutMs);
    obs.observe(el, { childList: true, subtree: true });
  });
}

/**
 * Scroll up until `isDone(collected)` returns true, the top is reached, or MAX_SCROLLS passes.
 * Instagram's scroller is `flex-direction: column-reverse`: scrollTop is 0 at the BOTTOM and
 * goes negative as you scroll up. Restores the original scroll position at the end.
 */
export async function scrollAndCollect(
  isDone: (collected: ChatMessage[]) => boolean,
  onProgress?: (count: number) => void,
): Promise<ChatMessage[]> {
  const scroller = getScroller();
  if (!scroller) throw new Error('Chat container not found. Check selectors.ts');
  const start = scroller.scrollTop;
  const reversed = getComputedStyle(scroller).flexDirection === 'column-reverse';
  const atTop = () =>
    reversed
      ? scroller.scrollTop <= -(scroller.scrollHeight - scroller.clientHeight) + 2
      : scroller.scrollTop <= 2;

  let collected = readVisibleMessages(scroller);
  try {
    for (let i = 0; i < MAX_SCROLLS && !isDone(collected); i++) {
      const wasAtTop = atTop();
      const loaded = waitForMutation(scroller);
      scroller.scrollBy(0, -scroller.clientHeight * 0.8);
      const changed = await loaded;
      await sleep(SETTLE_MS);
      collected = mergeSnapshot(readVisibleMessages(scroller), collected);
      onProgress?.(collected.length);
      if (wasAtTop && atTop() && !changed) break; // reached the start of the chat
    }
  } finally {
    scroller.scrollTop = start;
  }
  return collected;
}
