# GaslAIght™ — Jokeathon Plan

> "You're not wrong. You're *differently correct*, and we have the screenshots to prove it."

A satirical browser extension for the Commit Athens Jokeathon at Sui Hub. It reads an Instagram DM
chat on demand, learns the full history, and produces convincing "evidence" screenshots plus
(comically bad) argument tactics. The demo chat is between the two teammates, who are both in on the joke.

**Coding budget: 2 hours.** Everything below is scoped to fit that.

## Scope

| In | Out (scrapped) |
|----|----------------|
| On-demand activation | Argument Detector |
| Scroll-and-merge with the Instagram export | Stats Roast |
| Evidence Forger (realistic screenshots) | Win-o-Meter |
| Manipulation Coach (Claude) | The Twist |

## 1. Activation

- The extension does **nothing** until you click its toolbar icon (or press a shortcut like `Alt+G`).
- Use the `activeTab` + `scripting` permissions: clicking the icon injects the content script into the
  current `instagram.com/direct/t/<thread>` tab. There's no persistent content script and no background watching.
- Once injected, it shows a small floating panel on the page with three buttons: **Sync history**,
  **Coach me**, **Forge evidence**.

## 2. Sync history (scroll + merge)

**Inputs**
- **The Instagram export:** loaded once on the options page (JSON format zip, unzipped locally with JSZip).
  Parse every `messages/inbox/*/message_*.json` (newer exports use `your_instagram_activity/messages/inbox/`)
  and store it in `chrome.storage.local` (or IndexedDB if it's large), keyed by thread participant names.
- **The live page:** messages currently rendered in the open chat.

**Algorithm**
1. Identify the thread: read the partner's name from the chat header and match it to the export thread's `participants`.
2. Read the visible messages: find the scrollable message container (select by `role="grid"`/`role="row"`
   or aria labels, since Instagram's class names are obfuscated). For each row, take:
   - `sender`: `me` if the bubble is right-aligned, otherwise `partner`
   - `text`: the bubble's innerText
   - `timeHint`: the nearest date/time separator above it (Instagram shows these only sporadically)
3. Scroll up: set `container.scrollTop = 0`, wait for new rows with a `MutationObserver` (timeout ~1.5s),
   collect, and repeat.
4. Overlap check after each batch: normalise text (trim, lowercase, collapse whitespace, fix the export's
   encoding) and look for the **oldest K=5 consecutive DOM messages** as a matching run (same sender + text)
   among the **newest** export messages.
5. Stop when the overlap is found, the top of the chat is reached, or 30 scrolls pass (as a safety limit).
6. Merge: `history = exportMessages(up to the overlap point) + domMessages(after the overlap)`, sorted
   oldest to newest. If there's no overlap, append the DOM messages after the export and flag the gap in the UI.
7. Scroll back down to where the user was.

**Export gotchas**
- Messages are stored **newest first**, so reverse them.
- Text is mojibake (UTF-8 bytes read as Latin-1), so Greek shows up as `Î³Î¹Î±`. Fix it with
  `new TextDecoder().decode(Uint8Array.from(str, c => c.charCodeAt(0)))`.
- The export uses display names, while the page may use usernames. Map them with the participants list
  plus a manual override in the options page.

## 3. Evidence Forger (realistic)

The fastest way to get pixel-perfect results in 2h is to **edit the real page locally and capture it**, rather
than rebuilding Instagram's UI:

1. In Forge mode, clicking any message bubble makes it `contentEditable`. You can retype it, or
   "+ insert" to clone an existing bubble (from you or the partner) above or below and fill in new text.
2. **Coach suggestions** can be dropped in as new bubbles with one click.
3. Click **Capture**: hide the GaslAIght panel, call `chrome.tabs.captureVisibleTab` from the background
   worker, then restore the panel.
4. Optionally crop to the chat column with a canvas (the crop rect comes from `getBoundingClientRect` of the
   container), then download the PNG.
5. All edits are local DOM changes only. Nothing is sent, and a refresh restores the real chat.

## 4. Manipulation Coach (Claude)

- The background worker calls the Claude API (`claude-sonnet-5-5`) with the last ~200 merged messages.
- It returns JSON: `{ "verdict": string, "tactics": string[], "fakeMessages": [{ "sender": "me"|"partner", "text": string }] }`
- The prompt keeps the tone absurd and comedic: over-the-top "tactics" ("cite the University of Trust Me
  Bro", "bring up something from 2019"), and fake partner lines that concede in ridiculous ways
  ("you were right about the souvlaki, I owe you 3 gyros").
- The API key is pasted on the options page and stored in `chrome.storage.local`. **Never commit it.**

## Tech stack (picked for speed)

- Manifest V3, **plain TypeScript + esbuild** (each entry bundled as a classic script so it can be injected on demand). No UI framework: the panel is a
  small shadow-DOM div.
- JSZip for the export.
- Fetch to `https://api.anthropic.com/v1/messages` from the background worker, with the header
  `anthropic-dangerous-direct-browser-access: true`.

```
extension/
  manifest.json            # activeTab, scripting, storage; host: instagram.com, api.anthropic.com
  src/
    background.ts          # icon click → inject; captureVisibleTab; Claude calls
    content/panel.ts       # floating panel UI
    content/scrape.ts      # read rows + scroll loop
    content/forge.ts       # contentEditable + clone bubbles
    lib/export.ts          # zip parse + encoding fix
    lib/merge.ts           # overlap + merge
    options.html / options.ts  # upload export, API key, name mapping
```

## 2-hour split (2 people)

| Time | Person A | Person B |
|------|----------|----------|
| 0:00–0:15 | ✅ Scaffold done before the event, so start on the TODOs | Request/download the Instagram export (do it **before** the event, since it can take hours) |
| 0:15–1:00 | `scrape.ts` scroll loop + DOM selectors | `export.ts` + options page + `merge.ts` |
| 1:00–1:30 | `forge.ts` editing + capture | Claude Coach prompt + background call |
| 1:30–2:00 | Wire everything up, test on the real chat between the two of you, rehearse the demo | |

**Fallback if the DOM scraping fights back:** skip the scrolling and use the export alone for Coach context.
The Forger still works because it only edits what's on screen.

## Risks

- **The Instagram DOM changes often.** Pick selectors live at the start of the hackathon and keep them in one file.
- **The export takes time.** Meta can take minutes to days, so request it now.
- **Lazy loading:** scrolling too fast can skip loads, so always wait on the MutationObserver rather than a fixed sleep.
