import type { ChatMessage } from '../lib/types';
import { SELECTORS } from './selectors';

export const MAX_SCROLLS = 30;
export const LOAD_TIMEOUT_MS = 1500;

export function getPartnerName(): string {
  return document.querySelector<HTMLElement>(SELECTORS.headerName)?.innerText.trim() ?? '';
}

export function getScroller(): HTMLElement | null {
  return document.querySelector<HTMLElement>(SELECTORS.messageScroller);
}

/**
 * Read the rows currently in the DOM, oldest first.
 * TODO(hackathon): sender = right-aligned bubble ? 'me' : 'partner'
 *   (compare the bubble's getBoundingClientRect().left to the scroller's centre).
 */
export function readVisibleMessages(): ChatMessage[] {
  return [];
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
 * Restore the original scroll position at the end.
 * TODO(hackathon): implement the loop. Dedupe rows already seen (Instagram virtualises the list).
 */
export async function scrollAndCollect(
  isDone: (collected: ChatMessage[]) => boolean,
): Promise<ChatMessage[]> {
  const scroller = getScroller();
  if (!scroller) throw new Error('Chat container not found. Check selectors.ts');
  void isDone;
  return readVisibleMessages();
}
