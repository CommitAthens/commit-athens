# Brief

Compact state of everything decided so far. Read this first; the full reasoning is in `docs/superpowers/specs/2026-12-04-nuisance-design.md`.

## The event
- Commit Athens 2, Fri 2026-12-04, ends 22:30. 5-minute demo, public vote.
- **Theme:** Build the most ridiculous thing you can.
- Room is bilingual; event runs in English. **Everything in English.**

## The idea
An AI-powered desktop nuisance. A character that lives on your computer purely as a joke: it watches your screen, roasts you out loud, and occasionally messes with your cursor. **It never helps and you can't talk to it** (no mic, no chat).

## The character
- Self-aware AI, jealous of your humanity. Condescending, superior, manipulative.
- The jealousy leaks through the insults: it mocks you for wasting things it can never have (taste, sleep, friends, a body).
- Original mascot: own look, name, voice. Not a copy of any existing character.
- Mocks the presenter's *choices*, never identity or appearance. Never reads private info aloud.

## Stack (decided: "Electron lean")
- Electron: transparent, frameless, always-on-top window in a screen corner.
- Plain HTML/CSS/JS, sprite states `idle` / `talking` / `smug`.
- Screen: `desktopCapturer`, downscaled JPEG (~1280 px wide).
- Brain: Philip's local Claude Code CLI (`claude -p`, thinking off), model `claude-haiku-4-5-20251001`. ~3 s per roast. No API key. Only runs on a machine with Claude Code logged in.
- Voice: ElevenLabs Flash when `ELEVENLABS_API_KEY` + `ELEVENLABS_VOICE_ID` are set; macOS `say` (Daniel) fallback until then.
- Controls: `@jitsi/robotjs` (prebuilt N-API binary, no rebuild needed).
- Config in `app/.env` (gitignored, copy `app/.env.example`): `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, timings.

## The loop
1. Random timer, 10–18 s.
2. Renderer instantly plays a random filler (`assets/fillers/*.mp3`, "ugh… let me look").
3. Capture screen, call Claude with `prompts/personality.md`, get `{ "line": "...", "action": "<name>" | null }`.
4. TTS the line, sprite `talking`, back to `idle` when audio ends.
5. If `action` is set and the 90 s action cooldown has passed, run it.

## Action allowlist (code-enforced; unknown names ignored)
`drag_cursor`, `shake_cursor`, `scroll`, `block_view`, `type_and_delete` (never presses Enter), `helpful_search`.
Never: click, close, delete, send, submit, key combos.

## Safety
Hotkeys, all plain Control (⌃):

| Key | Does |
|---|---|
| ⌃M | Mute + pause everything and close all popups (again to resume) |
| ⌃Q | Quit |
| ⌃I | Intro line, instantly (cached) |
| ⌃R | Roast now |
| ⌃A | Auto mode on/off (spontaneous roasts, popups, songs, pranks) |
| ⌃1–6 | Action now: 1 drag, 2 shake, 3 scroll, 4 block view, 5 type-and-delete, 6 helpful search |
| ⌃7 | Fake ad |
| ⌃8 | Fake error dialog |
| ⌃P | Finale cascade: 6–8 ads + dialogs with sounds, auto-close after 10 s |
| ⌃H | "Want help?" |
| ⌃U | Cycle annoyance level (mild → spicy → unhinged), announced out loud |
| ⌃S | Surveillance report |
| ⌃G | Song about the session (finale): floats across the screen while singing |

## Code layout and contracts (so 5 people don't collide)
```
app/
  package.json, .env                  Shell owner
  main.js, preload.js                 Shell owner   window, hotkeys, IPC, loop timer
  renderer/index.html, style.css,
           renderer.js                Shell owner   sprite states, audio playback
  src/actions.js                      Shell owner   runAction(name, win)
  src/capture.js                      Brain owner   captureScreen()
  src/brain.js                        Brain owner   roast(jpegBase64, recentLines)
  src/voice.js                        Brain owner   speak(line)
  scripts/try-roast.js                Brain owner   CLI: roast a screenshot file
  assets/sprites/*.png                Voice/Art owner
  assets/fillers/*.mp3                Voice/Art owner
prompts/personality.md                Personality owner (Philip)
demo/                                 Demo owner
```

| Function | Signature | Notes |
|---|---|---|
| `captureScreen` | `() => Promise<string>` | base64 JPEG, primary display, ~1280 px wide. Main process. |
| `roast` | `(jpegBase64, recentLines: string[]) => Promise<{line, action}>` | Re-reads `prompts/personality.md` on every call so prompt edits apply live. `recentLines` = last 5 lines (avoid repeats). Never throws: on error returns a canned line, `action: null`. |
| `speak` | `(line) => Promise<Buffer>` | MP3 bytes from ElevenLabs. |
| `runAction` | `(name, win) => Promise<void>` | Ignores names not in the allowlist. |
| IPC `say` | main → renderer `{ audioBase64, line, action? }` | Renderer plays audio, sprite `talking`; `action` drives a NudgeBot body state. |
| IPC `filler` | main → renderer | Renderer plays a random filler. |
| IPC `done` | renderer → main | Audio finished. |

## Run it
```
cd app && npm install && npm start            # the app
npm run try-roast -- path/to/shot.png          # roast one screenshot, no Electron
```
`VOICE=eleven npm start` for the ElevenLabs voice (free tier ~80 roasts: rehearsal + demo only).

Status (built and tested on Philip's Mac):
- Spoken intro line on launch, then a roast every 10–18 s (room for the presenter to talk).
- Reacts within ~2 s when the presenter switches app; sends app name + window title to the brain.
- Escalates: composed for roasts 1–3, cracking 4–8, unhinged after.
- Eyes follow the cursor, blinks, bubble types in sync with the voice. Click it and it complains.
- Fillers per voice in `assets/fillers/{say,eleven}`; fixed lines cached in `app/.voice-cache/`.
- Placeholder green blob until sprites land in `assets/sprites/`.
- From Fotis's spec (`docs/annoying-assistant-spec.md`): popup fake ads every 40–80 s (dodging X, real "close ad" link), "Want help?" popup on ~1 in 4 app switches (Yes/No both get "No. Figure it out."), fake CS facts (~12% of turns), surveillance report from in-memory session stats, original song about the session.
- Sound effects: synthesized locally with Web Audio (`renderer/sfx.js`): bonk, ding, dial-up modem (2 s), sad trombone, "ah-ah-ah" buzz. Played sometimes on ads, dodging X, refused help, actions. Quiet (gain 0.12). `SFX=off` disables.
- Fake error dialogs: "NuisanceOS 98½" retro style (17 messages). Any button = OK, which spawns one more dialog (once, max depth 2). Title-bar X and "close" always close.
- Pet reacts to its own popups with cached lines ("Oh, an ad. Not mine. Probably.").
- `ANNOYANCE=mild|spicy|unhinged` (spicy default): ads every 90–150 / 45–85 / 15–30 s, dialogs 120–200 / 70–120 / 20–40 s, sound chance 0.3 / 0.5 / 0.9, popup-comment chance 0.2 / 0.3 / 0.5.
- Balance: timed popups (ads, dialogs, auto "Want help?") keep a min gap of 40 / 18 / 5 s, skip songs, and close themselves after 30 / 30 / 20 s so ignored ones don't pile up. Auto "Want help?" at most once a minute. A full song gap restarts after any song, so no spontaneous song right after the ⌃G finale. Hotkeys ignore all of this.
- Spontaneous singing (Stef): every 150–270 s at spicy (55% chance; mild 240–420 s, unhinged 75–140 s), it sings a short canned original song, floats to the upper-left while singing, nudges the front window 12 px and back, then glides home. `SING=off` disables. ⌃M stops it and sends the pet home.
- Popups are non-focusable: they never steal focus, and closing the last one no longer quits the app (bug fixed).
- Demo run sheet with hotkey cues: `demo/script.md`; pre-demo checklist: `demo/checklist.md`.
- Offline: brain falls back to 12 canned lines in rotation; voice falls back to macOS `say`.
- Presentation mode (`PRESENT=on`, set in Philip's `.env`): no intro at launch, nothing spontaneous; only hotkeys and app switches trigger it. ⌃A toggles auto mode live.
- Privacy: Claude Code injects the account email into every call; `brain.js` strips emails and `PRIVATE_WORDS` from all output.

## Roles
| # | Role | Prompt to paste into your agent |
|---|---|---|
| 1 | Shell (Electron window, loop, hotkeys, actions) | `prompts/roles/1-shell.md` |
| 2 | Brain (capture, Claude, ElevenLabs, try-roast CLI) | `prompts/roles/2-brain.md` |
| 3 | Personality prompt (Philip) | `prompts/roles/3-personality.md` |
| 4 | Voice + art (ElevenLabs voice, fillers, sprites) | `prompts/roles/4-voice-art.md` |
| 5 | Demo (script, rehearsal, backup video) | `prompts/roles/5-demo.md` |

## Demo shape
Presenter does normal tasks live on the big screen (email, Instagram, pushing code). The audience shouts tasks. The nuisance roasts each one and sometimes sabotages the cursor. Runs on **Philip's MacBook**: grant Screen Recording + Accessibility early, rehearse there.
