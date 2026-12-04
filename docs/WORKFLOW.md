# Workflow: 3 agents on herdr

## Agents

| Role | Tool | herdr name | Folder | Branch | Writes |
| --- | --- | --- | --- | --- | --- |
| Coordinator | Claude Code | (main session) | `polychronis-commit-ath` | `main` | `docs/`, `AGENTS.md`, merges |
| Implementers | Codex, one per task | `b1`, `b2`, … | `../poly-<task>` | `back/<task>` | only the folders its task lists |
| Reviewer | Antigravity (agy) | `reviewer` | `polychronis-commit-ath` (read only) | `main` | `docs/reviews/T<n>.md` only |

Contract for everyone: `AGENTS.md` (copied to `CLAUDE.md` and `GEMINI.md`). Task specs: `docs/TASKS.md`.

## Parallel tasks

Tasks whose dependencies are done run at the same time, one agent per task, each in its own worktree and branch and limited to the folders its spec lists. The coordinator commits for Codex agents (their sandbox cannot write git), merges each branch into `main` when it is done, and tells the reviewer to review it.

## Loop for each task

1. **Coordinator** writes task `T<n>` in `docs/TASKS.md` with a Build list and numbered acceptance checks, commits to `main` and sends it to the implementer.
2. **Implementer** runs `git merge main`, builds the task on `impl`, checks every acceptance check by hand in `npm run dev`, and commits. Done when `npm run build` and `npm run lint` pass.
3. **Coordinator** merges `impl` into `main`.
4. **Reviewer** reviews the task's diff on `main` against the acceptance checks, `AGENTS.md` (tone, privacy, Respect Mode, folders) and code quality, and runs the app to confirm the checks. Writes `docs/reviews/T<n>.md` with findings ranked blocker, should-fix or nit.
5. **Coordinator** sends blockers and should-fix items to the implementer. Repeat from step 3.
6. **Coordinator** marks the task `done` when there are no blockers, then starts the next task.

## Rules

- One writer per folder. The reviewer writes only `docs/reviews/`.
- Only the coordinator merges. Agents never push, rebase or merge anything except `main` into their own branch.
- If the reviewer and the implementer disagree, the acceptance check in `docs/TASKS.md` decides. If the check is unclear, the coordinator rewrites it.
- An agent stuck for 10 minutes is interrupted, and the task is split or reassigned.
- AI calls default to `AI_MODE=stub`, so nothing needs a key or the network.
- The human approves pushes to GitHub.

## Commands (coordinator)

```
hc ls --table                      who is working
hc read implementer                see a screen
hc send reviewer "<message>"       give an instruction
hc wait implementer                wait for it to finish
git -C polychronis-commit-ath merge impl
```
