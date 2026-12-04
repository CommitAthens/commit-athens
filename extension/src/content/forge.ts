import type { Sender } from '../lib/types';
import { getScroller, senderOf, waitForMutation } from './scrape';
import { SELECTORS } from './selectors';

const FORGE_ATTR = 'data-gaslaight-forge';
const BUBBLE = `${SELECTORS.message} ${SELECTORS.bubbleText}`;

let enabled = false;

function ensureStyle(): void {
  if (document.getElementById('gaslaight-forge-style')) return;
  const style = document.createElement('style');
  style.id = 'gaslaight-forge-style';
  style.textContent = `
    html[${FORGE_ATTR}] ${BUBBLE} { cursor: text; }
    html[${FORGE_ATTR}] ${BUBBLE}:hover { outline: 2px dashed #833ab4; outline-offset: 4px; }
    ${BUBBLE}[contenteditable="true"] { outline: none !important; caret-color: currentColor; }
  `;
  document.head.appendChild(style);
}

function startEditing(el: HTMLElement): void {
  el.contentEditable = 'true';
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);

  // Keep Instagram's own keyboard shortcuts out while typing; Enter/Escape finish the edit.
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      el.blur();
    }
  };
  el.addEventListener('keydown', onKey, true);
  el.addEventListener(
    'blur',
    () => {
      el.removeAttribute('contenteditable');
      el.removeEventListener('keydown', onKey, true);
    },
    { once: true },
  );
}

/** Capture-phase click handler: in Forge mode, clicking a bubble's text edits it in place. */
function onClick(e: MouseEvent): void {
  if (!enabled) return;
  const bubble = (e.target as Element | null)?.closest<HTMLElement>(BUBBLE);
  if (!bubble || bubble.isContentEditable) return;
  e.preventDefault();
  e.stopPropagation();
  startEditing(bubble);
}

/**
 * Forge mode: clicking a bubble makes it editable. All edits are local DOM changes;
 * nothing is sent and a refresh restores the real chat.
 */
export function toggleForgeMode(): boolean {
  enabled = !enabled;
  ensureStyle();
  document.documentElement.toggleAttribute(FORGE_ATTR, enabled);
  if (enabled) document.addEventListener('click', onClick, true);
  else document.removeEventListener('click', onClick, true);
  return enabled;
}

/** Hide Forge's hover outline (e.g. while capturing). Returns a function that restores it. */
export function hideForgeChrome(): () => void {
  const had = document.documentElement.hasAttribute(FORGE_ATTR);
  document.documentElement.removeAttribute(FORGE_ATTR);
  (document.activeElement as HTMLElement | null)?.blur?.();
  return () => document.documentElement.toggleAttribute(FORGE_ATTR, had);
}

/** The outermost ancestor of `article` that still contains only that one message: one chat row. */
function rowOf(article: Element, scroller: HTMLElement): Element {
  let row = article;
  while (row.parentElement && row.parentElement !== scroller) {
    if (row.parentElement.querySelectorAll(SELECTORS.message).length > 1) break;
    row = row.parentElement;
  }
  return row;
}

/**
 * Insert a new bubble with `text` at the bottom of the chat by cloning the newest bubble from `sender`.
 * Returns false if there's no bubble from that sender on screen to clone.
 *
 * Instagram only keeps messages near the scroll position in the DOM, so scroll to the bottom
 * (scrollTop 0 in the column-reverse scroller) and let the newest rows render first. Otherwise the
 * "newest" row we insert after is really a mid-chat one.
 */
export async function insertBubble(sender: Sender, text: string): Promise<boolean> {
  const scroller = getScroller();
  if (!scroller) return false;
  if (scroller.scrollTop !== 0) {
    const loaded = waitForMutation(scroller, 1000);
    scroller.scrollTop = 0;
    await loaded;
    await new Promise((r) => setTimeout(r, 300));
  }
  const articles = [...scroller.querySelectorAll(SELECTORS.message)].filter(
    (a) => a.querySelector(SELECTORS.bubbleText),
  );
  const bottom = (a: Element) => a.getBoundingClientRect().bottom;
  const source = articles.filter((a) => senderOf(a, scroller) === sender).sort((a, b) => bottom(b) - bottom(a))[0];
  const newest = articles.sort((a, b) => bottom(b) - bottom(a))[0];
  if (!source || !newest) return false;

  const clone = rowOf(source, scroller).cloneNode(true) as HTMLElement;
  const textEl = clone.querySelector<HTMLElement>(SELECTORS.bubbleText);
  if (!textEl) return false;
  textEl.textContent = text;
  rowOf(newest, scroller).after(clone);
  scroller.scrollTop = 0; // column-reverse: 0 is the bottom
  return true;
}

/** Crop a full-tab screenshot (captureVisibleTab data URL) to `rect` in CSS pixels. */
export async function cropToRect(dataUrl: string, rect: DOMRect): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = img.naturalWidth / window.innerWidth;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  canvas
    .getContext('2d')!
    .drawImage(img, rect.left * scale, rect.top * scale, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

export function download(dataUrl: string, filename = `evidence-${Date.now()}.png`): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
