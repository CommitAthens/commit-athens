import type { ChatMessage } from '../lib/types';
import { SELECTORS } from './selectors';

export const MAX_SCROLLS = 30;
export const LOAD_TIMEOUT_MS = 1500;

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
 * Read the bubbles currently in the DOM, oldest first.
 * TODO(hackathon): for each SELECTORS.message, text = its SELECTORS.bubbleText innerText;
 *   sender = bubble's horizontal centre > scroller's horizontal centre ? 'me' : 'partner'
 *   (verified to work on the live page).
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
