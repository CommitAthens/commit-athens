# Shared context — Commit Athens 2

This file is **tracked in git** and is the single source of truth that collaborators and agents read to stay on the same path. It is updated as project facts change. It lives alongside `CLAUDE.md` and `context/`.

> If you edit this file, keep it short and current. Outdated shared context is worse than none.

## Status

| Item | Value |
| --- | --- |
| Event | Hackathon 2026-12-04 |
| Demo | 5 minutes, public vote, ends 22:30 |
| Theme | Build the most ridiculous thing you can |
| Stack | Proposed: desktop browser web app — screen capture → vision model → ElevenLabs voice **(not final)** |
| Tracked context | `CLAUDE.md`, `context/BRIEF.md`, `context/DECISIONS.md`, `context/TASKS.md`, `context/log/` |
| Local agent workspace | `.kok/` (gitignored, never pushed) |

## Idea

AI assistant that watches your screen, roasts you out loud, and really doesn't want to help. Presenter shares screen on the big screen; the audience shouts tasks; the AI roasts each one instead of helping.

## Decisions (from `context/DECISIONS.md`)

- Idea: reluctant screen roaster — stronger theme fit, finishable core.
- Proposed roles: 2 build pipeline, 1 personality prompt, 1 ElevenLabs voice, 1 demo script + rehearsal.

## Open questions

- Which stack does the team commit to?
- What is the 30-second wow moment?
- What is the exact 5-minute demo script?
- Who owns which task in `context/TASKS.md`?

## What I'm working on (agent update log)

Most recent first. When I change direction or finish a slice, I append here.

- 2026-12-04 — Initialized repo basics: `README.md`, `.gitignore`, `.editorconfig`, `.gitattributes`, GitHub settings (private, squash merge, topics), and local `.kok/` agent workspace. Stack still TBD.
- 2026-12-04 (@kok) — Ported NudgeBot keyframes onto the green blob (kept the blob look): idle/hyper + action→body-state map; real sprites still take priority. Claimed task 4 in `context/TASKS.md`.
