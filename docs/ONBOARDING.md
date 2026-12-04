# Onboarding: joining Polychronis

Read this first, then `AGENTS.md`, `docs/PLAN.md`, `docs/TASKS.md` and `docs/WORKFLOW.md`.

## Who owns what

| Person | Track | Folders you may edit | Tasks |
| --- | --- | --- | --- |
| gribone | Backend + coordinator | `app/api/`, `lib/`, `data/`, `public/cache/`, `types/`, `docs/` | T1, B1–B9 |
| Anastaseiro | Frontend | `app/` pages (not `app/api/`), `components/`, styles, `public/` images | F1–F8 |

Need a change in someone else's folder? Ask them, or open an issue. Never edit it yourself. Shape changes in `types/` go through the coordinator.

## Git rules

- `main` is protected by habit: nobody pushes to it directly except the coordinator.
- Each person works on their own branch: `front/<task>` (for example `front/F1-theme`) or `back/<task>`.
- Open a pull request into `main`. The title starts with the task ID: `F3: swipe deck`.
- Before opening a PR, run `git merge origin/main` and make sure `npm run build`, `npm run lint` and `npm test` pass.
- The coordinator merges PRs. Small PRs, often: at least one per task.

## Setup (once)

```bash
git clone https://github.com/kostaspl/polychronis-commit-ath.git
cd polychronis-commit-ath
npm install                    # after T1 has landed on main
cp .env.example .env.local     # only the backend needs real keys
npm run dev                    # http://localhost:3000
```

With no keys, `AI_MODE=stub` (the default) gives fake but deterministic AI answers, so the frontend works fully offline.

## Running your own agents (optional, same 4-role setup)

Each person can run their own team of agents on their track. Use one worktree per agent so they never share a folder:

```bash
git worktree add ../poly-impl  -b front/F1-theme     # implementer
git worktree add ../poly-tests -b front/F1-tests     # tester
```

Prompt template (paste into Codex, agy, Claude Code or Gemini):

```
Read AGENTS.md, docs/WORKFLOW.md and docs/TASKS.md first.
Role: <IMPLEMENTER | TESTER | REVIEWER> on the <frontend | backend> track.
Task: <ID> as written in docs/TASKS.md. Meet every acceptance check.
You may edit only: <folders from the table above; tester: tests/ only; reviewer: nothing but your summary>.
Commit small commits on branch <branch>. Never push, merge or rebase.
End with a short summary: what you did, what you could not do, how to check it.
```

You stay the coordinator of your own agents: merge their branches into your track branch, then open the PR to `main`.

## Working in parallel before the backend is ready

The frontend codes against the contracts at the bottom of `docs/TASKS.md`. If a backend function is not on `main` yet, write a local stub in your component with the same signature and a `// TODO(B<n>)` comment. Delete it once the real one lands.

## Daily sync (5 minutes)

1. Each person: what merged, what is next, what blocks you.
2. Coordinator updates statuses in `docs/TASKS.md`.
3. Anything not working 6 hours before the demo becomes a static screen.
