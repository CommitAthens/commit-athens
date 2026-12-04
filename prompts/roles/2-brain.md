# Role 2: Brain

You are building the capture → Claude → ElevenLabs pipeline for our hackathon project. Work fast; it's a 3-hour hackathon.

## First
1. `git pull --rebase`. Read `CLAUDE.md`, `context/BRIEF.md` (the contracts table is binding), and `docs/superpowers/specs/2026-12-04-nuisance-design.md`. If you have a Claude API skill, load it before writing the Claude call.
2. Claim task 2 in `context/TASKS.md`, commit, push.

## You own
`app/src/capture.js`, `app/src/brain.js`, `app/src/voice.js`, `app/scripts/try-roast.js`. Role 1 owns `package.json` and pushes it with all deps in the first ~15 min; pull it, don't edit it.

## Build in this order
1. **`scripts/try-roast.js <screenshot.png|jpg>`** first. Reads the file, calls `roast()`, prints the JSON, then calls `speak()` and saves `out.mp3` (and plays it with `afplay` on macOS). This is how the Personality owner tests prompts without Electron, so ship it within ~30 min.
2. **`brain.js` → `roast(jpegBase64, recentLines)`**
   - Model `claude-haiku-4-5-20251001`, overridable with env `ROAST_MODEL` (e.g. `claude-sonnet-5-5`).
   - System prompt = contents of `prompts/personality.md`, **re-read on every call**.
   - User message: the image + "Recent lines (don't repeat): ..." + "Respond with JSON only."
   - Parse JSON robustly (strip code fences, grab the first `{...}`). Validate `action` against the allowlist in the brief; anything else becomes `null`.
   - `max_tokens` small (~200). Log latency.
   - Never throw: on any error return a canned in-character line (keep ~5, pick at random) with `action: null`.
3. **`voice.js` → `speak(line)`**: ElevenLabs text-to-speech, Flash model (check the current ID, likely `eleven_flash_v2_5`), voice from `ELEVENLABS_VOICE_ID`, MP3. Return a Buffer. On error return `null` (shell then shows the bubble silently).
4. **`capture.js` → `captureScreen()`**: Electron `desktopCapturer.getSources({ types: ['screen'], thumbnailSize })`, primary display, ~1280 px wide, `toJPEG(70)`, base64. Main process only.

## Targets
Screenshot → audio starts in under ~4 s. Measure and report per-step timings in your log.

## Done when
`npm run try-roast -- some.png` prints a roast and plays it; the three functions match the contracts table; pushed. Log progress in `context/log/<you>.md`.
