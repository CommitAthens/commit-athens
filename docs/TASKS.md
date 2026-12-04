# Tasks

Owned by the coordinator. Status: todo · doing · review · done.

Two tracks, so the two people never edit the same files:

- **Frontend (Anastaseiro):** `app/` pages (not `app/api/`), `components/`, styles, camera UI.
- **Backend (gribone):** `app/api/`, `lib/` (ai, vision scoring, match, state), `data/`, `public/cache/`.
- **Shared, coordinator only:** `types/`, `AGENTS.md`, `docs/`.

T1 is shared: it makes the skeleton both tracks build on. After T1 merges, both tracks run in parallel.

| ID | Task | Track | Needs | Status |
| --- | --- | --- | --- | --- |
| T1 | Scaffold, types, state, stub AI layer | shared | | doing |
| **Backend** | | | | |
| B1 | Mock data and copy: 15 coffins, 10 soils, 10 venues, aunt and grandpa lines, with tags | back | T1 | todo |
| B2 | Persona from face landmarks + matching (cosine), pure functions | back | T1 | todo |
| B3 | Tool bus: `setCeremony`, `scanFace`, `showMatch`, `playVerdict`, `bookItem`, `setRespectMode` | back | T1 | todo |
| B4 | `/api/verdict` (LLM → Verdict JSON), Respect Mode aware, live/cached/stub | back | B1 | todo |
| B5 | `/api/tts` (Eleven v4 + audio tags) and `/api/sfx`, `/api/music` | back | T1 | todo |
| B6 | `/api/voice-design` (Persona → voice) and `/api/clone` (30 s sample, opt-in) | back | B5 | todo |
| B7 | Aunt score and grandpa resemblance, pure functions | back | B2 | todo |
| B8 | ElevenAgents config: Polychronis prompt, client tool schemas, `/api/agent-token` | back | B3 | todo |
| B9 | Demo cache: record every demo step's audio and verdicts into `public/cache/` | back | B4–B8 | todo |
| **Frontend** | | | | |
| F1 | Design system: pastel theme, header, ceremony cards, Respect Mode switch, phone layout | front | T1 | todo |
| F2 | Polychronis panel: chat bubbles, mic button, text fallback, audio player | front | F1 | todo |
| F3 | Swipe Deck component (any `Item[]`) | front | F1 | todo |
| F4 | FaceScan UI: camera, MediaPipe landmarks in the browser, photo-upload fallback; hands landmarks to B2 | front | F1 | todo |
| F5 | Dispatch: Coffin Match (swipe), Soil Sommelier card + narration, Checkout "Forever Package" | front | F3, F4 | todo |
| F6 | Match: Aunt Detector camera screen with boxes and score | front | F4 | todo |
| F7 | Hatch: baby + two grandpas upload, verdict screen | front | F4 | todo |
| F8 | Wire panel to ElevenAgents widget and client tools | front | F2, B8 | todo |

## Contracts between the tracks

The frontend codes against these and uses stub data until the backend lands them.

```ts
// lib/vision (backend)   F4 passes MediaPipe output in, gets a Persona out
personaFromLandmarks(landmarks: {x:number;y:number;z:number}[], blendshapes: Record<string, number>): Persona
auntScore(p: Persona): number                       // 0..1
resemblance(baby: Persona, grandpas: [Persona, Persona]): { winner: 0 | 1; scores: [number, number] }

// lib/match (backend)
topMatches(p: Persona, items: Item[], n?: number): Item[]

// lib/state (backend)    tool bus, frontend subscribes
dispatchTool(name: ToolName, args: unknown): void

// HTTP (backend)
POST /api/verdict { persona, item, ceremony, respectMode } → Verdict
POST /api/tts     { text, voiceId?, respectMode }         → audio/mpeg
POST /api/voice-design { persona }                         → { voiceId, previewUrl }
POST /api/clone   multipart sample                         → { voiceId }
GET  /api/agent-token                                      → { token }
```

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
   Action shapes: `{ type: "setCeremony", ceremony }`, `{ type: "toggleRespect" }`, `{ type: "setPersona", persona }`, `{ type: "addToCart", item }`, `{ type: "clearCart" }`. `initialState` = `{ ceremony: null, respectMode: false, persona: null, cart: [] }`.
6. `getMode()` returns `"stub"` when `AI_MODE` is unset or invalid.

Tester: `tests/unit/state.test.ts`, `tests/unit/mode.test.ts`, `tests/e2e/home.spec.ts`. Import from `@/lib/state`, `@/lib/ai/mode`; the reducer is exported as `reduce` and the initial state as `initialState`.
