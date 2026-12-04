![Commit Athens 2 — The Desktop Nuisance](.github/assets/banner.svg)

# Commit Athens 2

> An AI assistant that watches your screen, roasts you out loud, and really doesn't want to help.

One night, one joke, one live demo. Built for **Commit Athens 2** (2026-12-04) — theme: *build the most ridiculous thing you can*. Five minutes on the big screen. Public vote. 22:30.

```
● LIVE    ROASTS EVERY 8–15s    ⌃⌥M MUTE    ⌃⌥Q QUIT
```

## The bit

- Every 8–15 seconds it looks at your screen and says one short line out loud.
- Sometimes it messes with you: drags your cursor, throws a fake ad, opens a fake error dialog, offers help and then refuses it.
- It escalates as the session goes on. No chat, no mic — you cannot reason with it.

> It mocks what you're doing, never who you are. No passwords, no private messages, nothing sensitive read aloud.

## Run it

Needs macOS, Node, and Claude Code logged in locally — that's the brain, so no API key is required for roasts.

```bash
git clone https://github.com/SchooiCodes/commit-athens.git
cd commit-athens/app
npm install
npm start
```

Grant **Screen Recording** and **Accessibility** when asked. For the good voice, copy `app/.env.example` to `app/.env`, add your ElevenLabs key and voice id, and run `VOICE=eleven npm start`. Without them it falls back to macOS `say`.

To roast a single screenshot without Electron: `npm run try-roast -- path/to/shot.png`.

## Controls

| Key | Does |
| --- | --- |
| `⌃⌥M` | Mute and pause everything, close all popups (again to resume) |
| `⌃⌥R` | Roast now |
| `⌃⌥Q` | Quit |
| `⌃⌥1`–`⌃⌥6` | Force an action: drag, shake, scroll, block, type-and-delete, helpful search |
| `⌃⌥7` / `⌃⌥8` | Fake ad / fake error dialog |
| `⌃⌥P` | Finale cascade — ads, dialogs, sounds, auto-close after 10 s |
| `⌃⌥H` | "Want help?" (it won't) |
| `⌃⌥U` | Cycle annoyance: mild → spicy → unhinged |
| `⌃⌥S` / `⌃⌥G` | Surveillance report / song |

## How it works

![The roast loop: screen → capture → Claude → voice → chaos, then repeat](.github/assets/loop.svg)

Screen capture goes to a local Claude Code CLI call, which returns one line plus an optional small act of sabotage. Voice is ElevenLabs when configured, otherwise macOS `say`. Private details are stripped from every line before it's spoken. Ships with a placeholder green blob until the real art lands in `app/assets/sprites/`.

## Repo map

| Path | Purpose |
| --- | --- |
| `CLAUDE.md` | Team and agent entry point — read this first |
| `context/BRIEF.md` | Theme, idea, contracts, demo plan |
| `context/DECISIONS.md` | Decisions that affect everyone |
| `context/TASKS.md` | Task board — claim before you start |
| `app/` | Electron shell, brain, voice, assets |
| `prompts/personality.md` | The character — edit here to change what it says |
| `docs/` | Design spec and the original nuisance spec |

## Working together

- Claim a task in `context/TASKS.md` before starting; don't touch someone else's.
- Stay in the files your task owns. Ask before changing shared files.
- Log decisions in `context/DECISIONS.md` and progress in `context/log/<your-name>.md`.
- Commit and push small and often: `git pull --rebase && git push`.

## Small print

No secrets in the repo — keys go in `.env` (gitignored). License not decided yet.
