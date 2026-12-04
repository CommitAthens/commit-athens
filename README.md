# IntoTheFrayme

Two stick-figure assistants live on your desktop. **PATCH** (blue) wants to help. **GLITCH** (red) is the rogue sibling, and is not sorry.

They pop up at random, look at what you are doing, and argue about it. GLITCH steals files from your sandbox folder, roasts their names and tries to burn, shred or bin them. PATCH fights back. Sometimes PATCH loses.

Hackathon project. Theme: build the most ridiculous thing.

## The one rule

Everything happens inside a single sandbox folder that you choose in Settings. **No real file is ever deleted, moved, renamed, written or opened.** What GLITCH destroys is a drawing of your file.

This is enforced in code, not by good intentions:

- `src/main/sandbox.js` is the only module allowed to look at user files, and it can only list names and sizes. It contains no function that writes, deletes, renames or reads contents.
- Every path is resolved and must sit inside the sandbox. Symlinks are skipped. Home, Desktop, Documents, Downloads and system folders are refused as a sandbox.
- `npm test` runs traversal and symlink-escape tests, then `scripts/check-guardrail.js`, which fails the build if any other file imports `fs`, uses a destructive call, or if the native helper could post a click or key press.
- The language model has no tools. It returns lines of dialogue and nothing else.

## What they do

| Scene | GLITCH (rogue) | PATCH (good) |
|---|---|---|
| Heist | Steals a ghost file, roasts its name, carries it to a bin, fire or shredder | Chases, fights, and brings the file back. If PATCH loses, they still rescue it afterwards |
| Fight | Health bars, K.O. banner, and you can bet on the winner | Click PATCH for a high five (heals), click GLITCH to slap, shake the mouse to fling GLITCH |
| Fake dialogs | "Deleting System32… on a Mac", "Uploading browser history to your mom" and eleven more | Jumps up and tears every one in half |
| Graffiti | Sprays "skill issue" on your screen | Mops it off |
| Dark-web auction | Lists your files on the 0nion Bazaar. Top bid: one expired coupon | Has the bazaar seized by the Department of Being Nice |
| Loitering | Sits on your active window, or falls asleep on your pointer | Asks them to please get down |
| Tips and tidying | Heckles | Gives a real tip for the app you are in, tidies the sandbox and builds a fence around it |
| Mouse kick (opt-in) | Punts your pointer across the screen | Carries it back |

## Run it

Requires macOS, Node 20+ and the Xcode command line tools (for `swiftc`).

```sh
npm install
cp .env.example .env      # optional: add an API key for live lines
npm start                 # or: npm run demo
```

The first launch opens Settings so you can choose the sandbox folder. A ⚔︎ item in the menu bar has Run demo, single scenes, Settings and Panic quit.

**Panic key: `Cmd+Shift+Esc` quits instantly.**

To try it without choosing a folder: `npx electron . --demo --sandbox=sample-sandbox`

### Live lines

Dialogue comes from any OpenAI-compatible chat endpoint set in `.env` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`). The app sends the event, the front app name, the window title (switch that off in Settings) and sandbox file names. If the network is slow or down, a bank of 237 canned exchanges takes over within 4.5 seconds, so the show never stalls.

`.env` is gitignored. Never commit it.

### macOS permissions

- **None are required to run.** Window positions and app names need no permission.
- **Screen Recording** (System Settings → Privacy & Security) lets the characters read window *titles* for sharper commentary. Grant it to the app that launches IntoTheFrayme (your terminal during development). Without it they use app names only.
- **Mouse kick** only moves the pointer. It is off by default, never clicks or types, and never fires while a mouse button is held.

## How it is built

Electron draws one transparent, click-through, always-on-top window over the display, and everything is drawn on a single canvas. A small Swift helper reports window positions and moves the pointer. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```sh
npm test    # sandbox tests, brain tests, guardrail scan
```

MIT licence.
