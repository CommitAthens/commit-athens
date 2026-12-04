# Role 1: Shell

You are building the Electron shell for our hackathon project. Work fast; it's a 3-hour hackathon, not production.

## First
1. `git pull --rebase`. Read `CLAUDE.md`, `context/BRIEF.md` (the contracts table is binding), and `docs/superpowers/specs/2026-12-04-nuisance-design.md`.
2. Claim task 1 in `context/TASKS.md` with your name, commit, push.

## You own
`app/package.json`, `app/main.js`, `app/preload.js`, `app/renderer/*`, `app/src/actions.js`. Don't edit other files; ask the owner.

## Step 1: scaffold first, push within 15 minutes (others are waiting on it)
- `app/package.json` with ALL deps up front so nobody else edits it: `electron`, `@electron/rebuild`, `@jitsi/robotjs`, `@anthropic-ai/sdk`, `@elevenlabs/elevenlabs-js`, `dotenv`. Scripts: `start` (electron .), `rebuild` (electron-rebuild), `try-roast` (node scripts/try-roast.js).
- `app/.env.example` with the three keys from the brief.
- Run `npm install && npm run rebuild`, confirm robotjs loads inside Electron, then commit and push.

## Step 2: the window
- Transparent, frameless, always-on-top (`setAlwaysOnTop(true, 'screen-saver')`), visible on all workspaces, no dock focus stealing. Bottom-right corner, ~260x300.
- Click-through everywhere except the character (`setIgnoreMouseEvents(true, { forward: true })`, toggle off when hovering the sprite).
- Renderer shows `assets/sprites/<state>.png` for `idle` / `talking` / `smug`. Until art lands, use a placeholder (a coloured circle with eyes in CSS is fine).
- Speech bubble showing the current `line` while audio plays.

## Step 3: the loop (main.js)
- Random 15–30 s timer. Each turn: send IPC `filler`, then `captureScreen()` → `roast(img, recentLines)` → `speak(line)` → IPC `say`. Wait for IPC `done` before scheduling the next turn. Keep the last 5 lines in `recentLines`.
- Until the Brain owner pushes `src/`, stub those three functions with fakes so you can test the shell alone.
- Action: if `action` is non-null and 90 s have passed since the last action, `await runAction(action, win)` after the audio ends.

## Step 4: actions (src/actions.js)
Allowlist exactly: `drag_cursor` (ease cursor toward the window over ~1.5 s), `shake_cursor` (~1 s jitter), `scroll` (3–6 notches down), `block_view` (animate window to screen centre, hold 5 s, return), `type_and_delete` (type a short remark like "lol no" char by char, pause 1 s, backspace it all, NEVER press Enter), `helpful_search` (`shell.openExternal` to a Google search for a passed-in or random snarky query like "how to be interesting"). Ignore anything else. No clicks, no key combos.

## Step 5: safety
`globalShortcut`: `Cmd+Shift+M` toggles mute + pause (stop audio, stop the timer), `Cmd+Shift+Q` quits.

## Done when
`npm start` shows the character in the corner, it speaks (fakes OK) on a timer, each action works when triggered by hand, both hotkeys work. Push small commits; log progress in `context/log/<you>.md`.
