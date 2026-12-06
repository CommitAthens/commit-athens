# Spontaneous meme creation — implementation plan

> Proposal for review (by Phil). Original ask: *"very occasionally, the bot will generate dank memes, or pull them off reddit, and drag them onto the screen in a window, dragging by the titlebar."*

## Interpretation (locked from a quick sync)

- **Source:** local-first. A bundled pool of original templates + captions is the guaranteed result; an opportunistic Reddit fetch is used only when it succeeds within a short timeout. No API key, no image-generation service.
- **Generation:** a dank caption drawn over a template (Impact-style top/bottom text). Captions come from a fixed pool in `lines.js` — deliberately **no `claude -p` call per meme**, so it stays fast and works offline.
- **Window:** **no new `BrowserWindow`.** The existing pet window temporarily *becomes* the meme window: it resizes, shows a fake retro titlebar + meme image/caption, and is programmatically glided in from off-screen as if the bot were dragging it by that titlebar. It then glides back to the corner and restores the pet. The titlebar can also be grabbed by the human during the meme. (If you'd rather have a separate meme window, say so — see open question below.)
- **Trigger:** rare annoyance-scaled timer + `⌃⌥T` hotkey for the stage. `MEME=off` disables spontaneous fires; the hotkey still works unless `MEME=off` (same convention as `SING`).

## Flow (mirrors `surpriseSong` in `app/main.js:112`)

1. `scheduleMeme()` sets a long random timer; on fire, roll `memeChance`, skip if `paused || busy || singing || memeing`.
2. `surpriseMeme({ manual })`: manual fires wait out `busy`; set `memeing = true`, `clearTimeout(timer)` so roasts pause, count `stats.count('memes')`.
3. Build meme via `await memes.next()` — always resolves to a meme object, never throws.
4. `win.webContents.send('meme', payload)` → renderer swaps pet for meme view; resize window to ~460×420, enable mouse, send `moving: true`.
5. `memeFloat(win, ~1600ms)` glides from the corner toward upper-centre with an eased path and a small settle/wobble at the end (the "drag released" feel). Hold ~6–8 s; say one fixed reaction line via `sayFixed(lines.meme(), { cache: true })` (bubble hidden while meme is active).
6. `finally`: glide home, restore 380×380, send `meme-end`, restore click-through, `memeing = false`, `schedule(1500)`, `scheduleMeme()`.
7. `⌃⌥M` calls `stopMeme()` (cancels the glide + restores pet/size/mouse) and clears `memeTimer`; `⌃⌥U` calls `scheduleMeme()`; shared `floatToken` ensures a meme and a song can never move the window at once.

## File-by-file changes

**New — `app/src/memes.js`**

- `next()` → `Promise<{ image: string|null, template: string, caption: string, title: string, source: 'local'|'reddit' }>`; never throws, hard timeout on every network path.
- `localMeme()`: pick from ~4 original SVG/CSS templates in `assets/memes/` (two buttons, distracted, "it's fine", blob) × ~12 captions; avoid repeating the last caption/template.
- `redditMeme()`: `fetch('https://www.reddit.com/r/dankmemes/hot.json?limit=25&raw_json=1', { headers: { 'User-Agent': 'nuisance-demo/0.1' }, signal: AbortSignal.timeout(3000) })`. Filter `over_18`, `is_video`, `post_hint !== 'image'`, and require an image URL on `i.redd.it` / `preview.redd.it`; GET with a 4 s abort and a ~5 MB cap; return base64 data URL (or `null` on any error → local). Keep a short in-memory cache of the last good ones; no disk writes.
- Add `MEME_REDDIT=off` to skip the fetch entirely. Never use post titles/alt text as spoken text or caption (untrusted input). CSP already allows `data:` for `img-src`.

**`app/src/actions.js`**

- Export `memeFloat(win, durationMs)` and `stopMemeFloat(win)` built on the existing `glide()` / `floatToken` helpers; same cancellation semantics as `singFloat`/`stopFloat`. Keep them out of `ACTION_NAMES` so the brain cannot trigger memes.

**`app/src/annoyance.js`**

- Add `meme: [min, max]` and `memeChance` to each level — suggested mild `[360, 600] / 0.25`, spicy `[180, 300] / 0.5`, unhinged `[90, 180] / 0.75` ("very occasionally"). `annoyance.delay('meme')` works unchanged.

**`app/src/lines.js`**

- Add `MEME_LINES` (~6 short in-character lines, e.g. "I made this. You're welcome. You're also the punchline.") and export `meme()`. Reuse the existing `pick()`.

**`app/src/stats.js`**

- Add `memes: 0` to `counts`, one line in `summary()` and optionally `report()` for the surveillance bit.

**`app/main.js`**

- Imports, `MEME_ON`, `MEME_REDDIT`, `memeTimer`, `memeing`; `scheduleMeme()`, `surpriseMeme()`, `stopMeme()` following the `surpriseSong` pattern.
- Guard the `mouse` IPC handler with `memeing` so the renderer cannot re-enable click-through while the human is dragging the titlebar; `moving` stays true for the whole meme so pokes are ignored.
- Hotkey `Control+Alt+T`; extend the `⌃⌥M`, `⌃⌥U` and `ACTION_TEST` branches (`ACTION_TEST=meme`).
- On launch, start `scheduleMeme()` alongside `scheduleSing()`.

**Renderer — `app/renderer/index.html`, `meme.css` (new) or `style.css`, `renderer.js`**

- Add `<div id="meme" class="hidden">` with a fake NuisanceOS titlebar (3 dots, `meme_final_FINAL_v7.jpg`, grab grip), the image or template layer, and the caption; CSS caps it to the window with `text-shadow`/`-webkit-text-stroke` Impact styling and a "grabbed" wiggle on entry.
- `.meme-active` hides `#character`, `#bubble`, `#help`; `.meme-active #bubble { display: none }` keeps `sayFixed` audio working without a bubble overlay.
- `window.nuisance.on('meme', ...)` sets `img.src`/template class and `caption.textContent` (never `innerHTML`), toggles the layer; `on('meme-end', ...)` restores the pet and `setAppState('idle')`. Preload's generic `on()` needs no change.
- Titlebar only: `-webkit-app-region: drag` while meme is active; everything else click-through.

**Config & docs**

- `app/.env.example`: `MEME=on`, `MEME_REDDIT=on` (with a comment that the local fallback always works).
- `README.md`: controls table (`⌃⌥T`), "the bit" list, run notes. `context/BRIEF.md`: config line, hotkey table, status bullet. `context/DECISIONS.md`: one dated line (decision + why: demo reliability). `context/TASKS.md`: claim a new task before coding. `SHARED_CONTEXT.md` + `context/log/<your-name>.md`: short update. Commit context separately as `context: ...` per `CLAUDE.md`.

## Safety / guardrails

- No clicks, key combos, close/delete/send — only window movement and a resize, matching the existing allowlist philosophy.
- Reddit content: HTTPS only, host allowlist, NSFW/video filter, size + time caps, no spoken titles, `textContent` only. Any failure silently becomes a local meme.
- Never overlaps a roast/song (`busy`, `singing`, `memeing` guards + shared `floatToken`); always restores size, position, mouse and renderer state in `finally`, including on `⌃⌥M`.

## Verification

- `ACTION_TEST=meme npm start`: caption + titlebar visible, glide-in/hold/glide-home, voice line plays, pet restored.
- Offline / `MEME_REDDIT=off`: local meme still appears; no unhandled rejection, no >3 s stall.
- `⌃⌥T` during a roast queues instead of cutting it off; `⌃⌥M` mid-flight stops and homes the window; `⌃⌥U` reschedules; `⌃⌥G` song and meme never move the window at the same time.
- Confirm the human can drag by the fake titlebar and that hover/poke work again after the meme. Re-run `npm run try-roast` once to confirm the brain path is untouched.

## Out of scope

No image-generation API, no persistent saved memes, no mic/chat, no changes to the action allowlist.

## Open questions for review

1. **Window model:** reuse the pet window (recommended here) vs. a separate meme `BrowserWindow`. Separate window matches "a window, dragging by the titlebar" more literally but adds cleanup complexity; say the word and I'll switch.
2. **Reddit on demo Wi-Fi:** keep `MEME_REDDIT=on` with silent local fallback, or ship `off` for the live demo?
3. **Cadence:** are the suggested annoyance ranges too rare for a 5-minute slot given the `⌃⌥T` hotkey exists?
4. **Ownership:** claim as task 6 on `context/TASKS.md` under which name, given your own uncommitted changes are in progress on `fix/click-while-floating`?

## Review answers (Phil, 2026-12-04)

1. **Window model: separate window.** Build the meme as its own popup kind in `app/src/popups.js` (e.g. `KINDS.meme`), not by reshaping the pet window. You get for free: non-focusable (closing it can't quit the app), `closeAllPopups()` on ⌃⌥M, the `pending` cancel logic, and a real close button. Glide it in with `setPosition` as if dragged by the title bar; it's fine if the human can't drag it themselves. The pet stays visible and says one line from `lines.meme()`.
2. **Reddit: local only.** No network fetch. Drop `redditMeme()` and `MEME_REDDIT` entirely. Reason: unpredictable content on a projector during a public vote, venue Wi-Fi, and Reddit blocking unauthenticated requests.
3. **Art: original only.** Our own art (the green blob, NuisanceOS frames, simple shapes) with Impact-style top/bottom captions. No redrawn copies of famous meme images. Meme *formats* as ideas are fine.
4. **Cadence:** your ranges are fine; the demo uses ⌃⌥T.
5. **Hotkeys changed:** all app hotkeys are now plain Control (no Option). Use `Control+T` for memes, not ⌃⌥T.
6. **Ownership:** claim it as task 6 under your name. Push to a branch; Phil's agent reviews, tests and merges.
