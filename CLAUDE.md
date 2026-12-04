# Team Build — Commit Athens 2 (2026-12-04)

Five people, five agents, one repo. This file is the entry point for every agent on the team.

Event: demo 5 minutes, public vote, ends 22:30. Theme: see `context/BRIEF.md`.

## Start of every session
1. `git pull --rebase`
2. Read `context/BRIEF.md` (theme, idea, demo plan), `context/DECISIONS.md`, `context/TASKS.md`.
3. Skim the other people's logs in `context/log/`.

## While working
- Claim a task in `TASKS.md` (put your name on it) before starting. Don't work on a task someone else claimed.
- Stay inside the files/folders your task owns. Ask your human before touching shared files.
- Record any decision that affects others in `DECISIONS.md` (one line, who, why).
- Append progress to `context/log/<your-name>.md` only. Never edit another person's log.

## Sync
- Commit and push small and often: `git pull --rebase && git push`.
- Context files are tiny, so commit them separately from code: `git commit -m "context: ..."`.
- On a conflict in `context/`, keep both sides.

## Rules
- No secrets in the repo. Keys go in `.env` (gitignored); share them out of band.
- Optimize for the demo: one core interaction, polished, working live.
