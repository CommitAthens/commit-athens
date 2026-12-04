// Instagram's class names are obfuscated and change often. Keep ALL DOM selectors here
// and pick them live at the start of the hackathon (DevTools on instagram.com/direct/t/...).
// TODO(hackathon): verify every selector against the current DOM.

export const SELECTORS = {
  /** Partner name in the chat header. */
  headerName: 'header h2, [role="main"] header span[dir="auto"]',
  /** Scrollable container holding the message rows. */
  messageScroller: '[role="main"] [role="grid"]',
  /** One message row inside the scroller. */
  messageRow: '[role="row"]',
  /** Text bubble inside a row. */
  bubbleText: 'div[dir="auto"]',
};
