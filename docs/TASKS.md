# Tasks

Owned by the coordinator. Status: todo · doing · review · done.

| ID | Task | Status |
| --- | --- | --- |
| T1 | Scaffold, types, state, stub AI layer | doing |
| T2 | Mock data and copy | todo |
| T3 | Persona + matching (pure functions) | todo |
| T4 | Home + Polychronis panel (text mode) + tool bus | todo |
| T5 | Dispatch flow: Coffin Match, Soil Sommelier, Checkout | todo |
| T6 | /api/verdict and /api/tts with live/cached/stub | todo |
| T7 | FaceScan in the browser (MediaPipe) + photo upload | todo |
| T8 | Match: Aunt Detector | todo |
| T9 | Hatch: Grandpa Resemblance | todo |
| T10 | ElevenAgents voice + Voice Design + cloning | todo |

---

## T1: Scaffold, types, state, stub AI layer

Build:
- Next.js App Router + TypeScript strict + Tailwind, npm. Scripts: `dev`, `build`, `lint`, `test` (Vitest), `e2e` (Playwright).
- `types/index.ts` with the shared types from AGENTS.md.
- `lib/state/`: a small store (React context or zustand) with `ceremony: Ceremony | null`, `respectMode: boolean`, `persona: Persona | null`, `cart: Item[]`. Exported pure reducer `reduce(state, action)` so it can be unit-tested.
- `lib/ai/mode.ts`: `getMode()` reads `AI_MODE`, default `"stub"`, unknown values → `"stub"`.
- Pastel theme in Tailwind config with the four colours from AGENTS.md.
- Home page `/` that shows "Polychronis" and three cards: Hatch, Match, Dispatch, linking to `/hatch`, `/match`, `/dispatch` (placeholder pages with the ceremony colour).
- A Respect Mode switch in the header, stored in state.

Acceptance checks:
1. `npm run build`, `npm run lint`, `npm test` all pass.
2. `/` shows the title "Polychronis" and three links named Hatch, Match, Dispatch.
3. Clicking Dispatch goes to `/dispatch`.
4. The header has a switch with accessible name "Respect Mode"; toggling it sets `aria-checked`.
5. `reduce` handles `setCeremony`, `toggleRespect`, `setPersona`, `addToCart`, `clearCart`; `addToCart` ignores an item already in the cart.
6. `getMode()` returns `"stub"` when `AI_MODE` is unset or invalid.

Tester: `tests/unit/state.test.ts`, `tests/unit/mode.test.ts`, `tests/e2e/home.spec.ts`. Import from `@/lib/state`, `@/lib/ai/mode`; the reducer is exported as `reduce` and the initial state as `initialState`.
