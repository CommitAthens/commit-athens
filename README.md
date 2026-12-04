# Commit Athens 2

> An AI assistant that watches your screen, roasts you out loud, and really doesn't want to help.

Hackathon build — 2026-12-04. Theme: **build the most ridiculous thing you can**. Demo is 5 minutes with a public vote; event ends 22:30.

## The idea

The presenter shares their screen on the big screen. The audience shouts tasks for the presenter to try, and the AI roasts each one instead of helping. One core interaction, polished, working live.

**Proposed stack (not final):** desktop browser web app — screen capture → vision model → ElevenLabs voice.

Details and demo plan live in [`context/BRIEF.md`](context/BRIEF.md).

## Repository layout

| Path | Purpose |
| --- | --- |
| `CLAUDE.md` | Team/agent entry point — **read this first** |
| `context/BRIEF.md` | Theme, idea, demo plan |
| `context/DECISIONS.md` | Shared decision log |
| `context/TASKS.md` | Task board — claim a task before starting |
| `context/log/` | Per-person progress logs |
| `.gitignore` | Secrets, dependencies, build output, personal agent context |
| `.editorconfig` | Shared formatting rules |
| `.kok/` | Local-only personal agent workspace — gitignored, never pushed |

## Getting started

```bash
git clone https://github.com/SchooiCodes/commit-athens.git
cd commit-athens
git pull --rebase
```

Then read `CLAUDE.md` and the files under `context/`. Local install/run commands will be added here once the stack is locked in.

## Working together

- Claim a task in `context/TASKS.md` before starting; don't touch a task someone else claimed.
- Stay inside the files/folders your task owns. Ask before changing shared files.
- Record decisions affecting others in `context/DECISIONS.md` (one line: who, what, why).
- Append progress to `context/log/<your-name>.md` only — never edit another person's log.
- Commit and push small and often: `git pull --rebase && git push`.
- Keep context commits separate from code: `git commit -m "context: ..."`.
- On a conflict in `context/`, keep both sides.

## Rules

- No secrets in the repo. Keys go in `.env` (gitignored); share them out of band.
- Optimize for the demo: one working interaction beats scattered half-features.

## License

Not decided yet — add one before any public release.
