# Workflow: 4 agents on herdr

## Agents

| Role | Tool | herdr name | Folder | Branch | Writes |
| --- | --- | --- | --- | --- | --- |
| Coordinator | Claude Code | (main session) | `polychronis-commit-ath` | `main` | `docs/`, `AGENTS.md`, merges |
| Implementer | Codex | `implementer` | `../polychronis-impl` | `impl` | app code, never `tests/` or `docs/` |
| Tester | Antigravity (agy) | `tester` | `../polychronis-tests` | `tests` | `tests/` only |
| Reviewer | Antigravity (agy) | `reviewer` | `polychronis-commit-ath` (read only) | `main` | `docs/reviews/T<n>.md` only |

Contract for everyone: `AGENTS.md` (copied to `CLAUDE.md` and `GEMINI.md`). Task specs: `docs/TASKS.md`.

## Loop for each task

1. **Coordinator** writes task `T<n>` in `docs/TASKS.md` with a Build list, numbered acceptance checks and the test file names, commits to `main` and sends the task to the implementer and the tester.
2. **Implementer** runs `git merge main`, builds the task on `impl` and commits. Done when build, lint and test pass.
3. **Tester**, in parallel, runs `git merge main` and writes tests from the acceptance checks on `tests`, against the names given in the task.
4. **Coordinator** merges `impl` and `tests` into `main`.
5. **Tester** merges `main`, runs `npm test` and `npm run e2e`, and reports each failure as: check number, test, error, and whether the bug is in the code or the test.
6. **Reviewer** reviews the task's diff on `main` against the acceptance checks, `AGENTS.md` (tone, privacy, Respect Mode, folders) and code quality. Writes `docs/reviews/T<n>.md` with findings ranked as blocker, should-fix or nit.
7. **Coordinator** sends blockers and should-fix items to the implementer (or the tester, if a test is wrong). Repeat from step 4.
8. **Coordinator** marks the task `done` once tests pass and there are no blockers, then starts the next task.

## Rules

- One writer per folder. Implementer never edits tests; tester never edits app code.
- Only the coordinator merges. Agents never push, rebase or merge anything except `main` into their own branch.
- If tester and implementer disagree, the acceptance check in `docs/TASKS.md` decides. If the check is unclear, the coordinator rewrites it.
- An agent stuck for 10 minutes is interrupted, and the task is split or reassigned.
- All AI calls use `AI_MODE=stub` in tests, so nothing needs a key or the network.
- The human approves pushes to GitHub.

## Commands (coordinator)

```
hc ls --table                      who is working
hc read implementer                see a screen
hc send tester "<message>"         give an instruction
hc wait implementer                wait for it to finish
git -C polychronis-commit-ath merge impl tests
```
