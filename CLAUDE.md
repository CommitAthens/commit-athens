# AGENTS.md: rules for every agent on Polychronis

New here? Start with `docs/ONBOARDING.md`. Read `docs/PLAN.md` for the product. Read `docs/TASKS.md` for the current task and `docs/WORKFLOW.md` for how the agents work together. This file is the contract.

## Roles

| Role | Tool | Branch / folder | May edit |
| --- | --- | --- | --- |
| Coordinator | Claude Code | `main` | `docs/`, `AGENTS.md`, merges |
| Implementer | Codex | branch `impl`, worktree `../polychronis-impl` | everything except `tests/` and `docs/` |
| Tester | Antigravity | branch `tests`, worktree `../polychronis-tests` | `tests/` only (plus test config if the task says so) |
| Reviewer | Antigravity | `main`, read only | `docs/reviews/` only |

- Never edit a file outside what your role may edit. If you need a change there, write it in your report and stop.
- Never merge, rebase or push. Only the coordinator merges to `main`.
- Commit small, with messages like `T3: soil sommelier screen`.
- Before starting a task, run `git merge main` on your branch so you build on the latest code.
- When you finish a task, end your turn with a short summary: what you did, what you could not do, and how to check it. The coordinator reads your terminal.

## Stack

- Next.js (App Router) + TypeScript (strict) + Tailwind CSS. npm.
- Unit tests: Vitest (`npm test`). E2E: Playwright (`npm run e2e`).
- Vision: MediaPipe Tasks Vision (Face Landmarker), in the browser only.
- Voice: ElevenLabs (Agents, TTS v4, Voice Design, cloning, Dialogue, Music, SFX), called from server routes only. Keys live in `.env.local`, never committed.

## Modes for every AI call

Env var `AI_MODE` = `live` | `cached` | `stub` (default `stub`).
- `stub`: deterministic fake output, no network. Tests always use this.
- `cached`: read files from `public/cache/`.
- `live`: real API. Falls back to `cached`, then `stub`, on error.

## Shared types (in `types/index.ts`, do not change shapes without the coordinator)

```ts
export type Ceremony = "hatch" | "match" | "dispatch";
export type Persona = { smile: number; elegance: number; drama: number; energy: number; ageBand: string };
export type Item = { id: string; category: Ceremony; kind: string; name: string; tags: Record<string, number>; image: string; blurb: string; price?: number };
export type Verdict = { headline: string; tastingNote: string; badge: string };
```

All Persona and tag numbers are in [0, 1].

## Folders

```
app/            pages and api routes
components/     UI
lib/vision/     camera → Persona, pure scoring functions
lib/match/      matching
lib/ai/         ElevenLabs + LLM clients, mode switch
lib/state/      app state, tool bus, Respect Mode
data/           mock items and copy (JSON or TS)
types/          shared types
tests/unit/     Vitest
tests/e2e/      Playwright
docs/           plan, tasks, reviews
```

## Tone rules (reviewer checks these)

- Funny about rituals, relatives and bureaucracy. Never about death, grief or the dead.
- Dispatch reads like a luxury travel brand.
- Pastel only: Hatch `#BFE3FF`, Match `#F7D6E0`, Dispatch `#D9CCF2`, cream background `#FFF9F2`. No black backgrounds, no skulls.
- Respect Mode on → no jokes anywhere, in text or voice.
- Face images never leave the browser.

## Quality bar

- `npm run build`, `npm run lint` and `npm test` pass before you call a task done.
- Pure logic goes in `lib/` as plain functions so it can be unit-tested.
- Phone-first layout (390 px wide), works on desktop too.
