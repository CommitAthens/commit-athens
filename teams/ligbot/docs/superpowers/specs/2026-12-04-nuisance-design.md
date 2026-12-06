# Design: AI-powered desktop nuisance

Commit Athens 2, 2026-12-04. Theme: "Build the most ridiculous thing you can." Demo: 5 minutes, public vote, event ends 22:30.

## Intent
A character that lives on your computer purely as a joke. It watches your screen, roasts you out loud, and occasionally messes with your cursor. It never helps and you can't talk to it. Think classic annoying desktop buddies, with a modern AI brain and voice.

Why this idea: strongest fit for the theme, a laugh within seconds, the ElevenLabs sponsor gets a starring role, and the core is small enough to finish early and spend the rest of the evening making it funnier.

## The character (decided by the team)
- Self-aware AI, intrinsically **jealous of your humanity**.
- Finds creative, condescending ways to joke about you. Sense of superiority, manipulative streak.
- The jealousy leaks through the insults (it mocks you for wasting things it can never have: taste, sleep, friends, a body). That second layer is what makes it funny instead of just mean.
- **Original mascot**: its own look, name, and voice. Not a copy of any existing character.

## Goals
- Runs on the demo laptop (macOS) as an always-on-top character in a corner of the real desktop.
- Every 15–30 s: looks at the screen and speaks a short, specific roast about what's on it.
- Occasionally (at most once every 1–2 min) performs one harmless screen action.
- Roasts are **specific to what's on screen** (names the app, the tab, the text). Generic insults are a failure.

## Non-goals
- No conversation: no microphone, no speech-to-text, no chat box.
- No helping, ever.
- Windows/Linux support, installers, settings UI, accounts.

## Anti-goals (failure even if it works)
- Anything damaging: clicking, closing, deleting, sending, submitting, shortcuts.
- Cruelty that lands on real people in the room (slurs, appearance, anything a stranger would be hurt by). Mock the presenter's *choices*, not identity.
- Long silences or long delays on stage.

## Constraints
- **Language: English.** The room is bilingual and the event runs in English.
- **Demo machine: Philip's MacBook (macOS).** Build, grant permissions, and rehearse on this exact machine.
- About 3 hours of build time, 5 people, venue wifi.
- Both API calls need the internet. No offline fallback planned (see Risks).
- macOS permissions: **Screen Recording** and **Accessibility** must be granted to the app before the demo.
- API keys in `.env`, read only in Electron's main process, never committed.

## Approaches considered
| Stack | Strength | Why not / picked |
|---|---|---|
| **Electron lean (picked)** | Fastest to ship, plain JS everyone reads, desktop overlay + screen capture built in | Character looks basic; accepted |
| Electron polished (React + Rive, streaming lip-sync) | Best look, strongest ElevenLabs showcase | ~1 h more, needs an animator |
| Python + PyQt | One script, simple for Python people | Dated look, web people idle |
| Browser tab | Zero install | Can't float over apps or move the cursor; ruled out |

Philip picked **Electron lean**.

## The how (decided)
- **Shell:** Electron, one transparent, frameless, always-on-top window holding the character (corner of screen). Click-through except on the character itself.
- **UI:** plain HTML/CSS/JS, no framework. Sprite states: `idle`, `talking`, `smug` (PNG or GIF swaps).
- **Screen:** Electron `desktopCapturer`, downscaled (~1280 px wide JPEG) to keep the vision call fast.
- **Controls:** `@jitsi/robotjs` (maintained; the official `@nut-tree/nut-js` is no longer on npm). Native module: rebuild for Electron with `@electron/rebuild`.
- **Brain:** Claude `claude-haiku-4-5-20251001` with vision. Switch to `claude-sonnet-5-5` if roasts feel flat and the delay allows.
- **Voice:** ElevenLabs Flash (low latency), custom voice designed for the character.

### The loop
1. Timer fires (random 15–30 s).
2. Capture screen, send to Claude with the personality prompt.
3. Claude returns JSON: `{ "line": "<roast, max ~2 sentences>", "action": "<one of the list> | null" }`.
4. Instantly play a short pre-recorded filler ("ugh… let me look") so the wait is in character. Then TTS the line, sprite goes `talking`, back to `idle` when audio ends.
5. If `action` is set and the action cooldown has passed, run it.

### Action allowlist (enforced in code; the model can only pick a name)
| Name | What it does |
|---|---|
| `drag_cursor` | Slowly drags the cursor toward the character |
| `shake_cursor` | Jiggles the cursor for ~1 s |
| `scroll` | Scrolls the focused page a few notches |
| `block_view` | Character moves to the middle of the screen for ~5 s, then back |
| `type_and_delete` | Types a short remark into the focused field, then deletes it. Never presses Enter |
| `helpful_search` | Opens the default browser to a search like "how to be interesting" |

Never: click, close, delete, send, submit, key combos. Unknown action names are ignored.

### Safety switch
Global hotkey (e.g. `Cmd+Shift+Esc`, final key is the builder's call) toggles mute + pause. A second hotkey quits.

## Roles (proposed)
- 2 people: the pipeline (Electron shell, capture, Claude call, TTS playback, actions).
- 1: personality prompt (Philip's 30-min block). Owns `prompts/personality.md`.
- 1: ElevenLabs voice design + filler lines + character art.
- 1: demo script + rehearsal (tasks the presenter does on stage; the audience shouts tasks too).

## Demo shape
The presenter does normal tasks live on the big screen (writes an email, opens Instagram, pushes code). The audience shouts tasks for the presenter to try. The nuisance roasts each one and occasionally sabotages the cursor.

## Risks
- **Delay** (~3–6 s screenshot to voice): filler line, Haiku, downscaled images, Flash TTS.
- **Wifi dies:** keep a pre-recorded 60 s screen video of a good run as a backup.
- **Flat roasts:** the prompt is the product; test it against 10 real screenshots before wiring it in.
- **Permissions:** grant both on the demo laptop early and rehearse on that exact machine.

## Left to the builder
- Folder layout, IPC design, exact timers and cooldowns.
- Hotkey choice, window size and position.
- Exact ElevenLabs model ID and voice settings.
- Character name and art (owned by the voice/art person).
