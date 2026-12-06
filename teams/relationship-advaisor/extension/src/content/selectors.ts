// Instagram's class names are obfuscated and change often. Keep ALL DOM selectors here.
// Verified against instagram.com/direct/t/... on 2026-12-04 (desktop web, English UI):
//   - each message bubble is [role="article"]; its text is in div[dir="auto"]
//   - the scroller has no role/aria, so find it as the nearest overflow-y: scroll/auto
//     ancestor of a message
//   - sender: bubble centre right of the scroller centre => 'me', otherwise 'partner'
//   - the header link is <a aria-label="Open the profile page of <username>">, and its innerText is
//     "<Display Name>\n<username>" (the aria-label is localised, so other UI languages need a different prefix)

export const SELECTORS = {
  /** Header link to the partner's profile. The first line of innerText is the display name. */
  headerProfileLink: 'a[aria-label^="Open the profile page of"]',
  /** One message bubble. */
  message: '[role="article"]',
  /** Text inside a bubble. */
  bubbleText: 'div[dir="auto"]',
};
