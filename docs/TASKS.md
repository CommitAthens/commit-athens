# Tasks

Owned by the coordinator. Status: todo · doing · review · done.

Two tracks, so the two people never edit the same files:

- **Frontend (Anastaseiro):** `app/` pages (not `app/api/`), `components/`, styles, camera UI.
- **Backend (gribone):** `app/api/`, `lib/` (ai, vision scoring, match, state), `data/`, `public/cache/`.
- **Shared, coordinator only:** `types/`, `AGENTS.md`, `docs/`.

T1 is shared: it makes the skeleton both tracks build on. After T1 merges, both tracks run in parallel.

| ID | Task | Track | Needs | Status |
| --- | --- | --- | --- | --- |
| T1 | Scaffold, types, state, stub AI layer | shared | | done |
| **Backend** | | | | |
| B1 | Mock data and copy: 15 coffins, 10 soils, 10 venues, aunt and grandpa lines, with tags | back | T1 | done |
| B2 | Persona from face landmarks + matching (cosine), pure functions | back | T1 | done |
| B3 | Tool bus: `setCeremony`, `scanFace`, `showMatch`, `playVerdict`, `bookItem`, `setRespectMode` | back | T1 | done |
| B4 | `/api/verdict` (LLM → Verdict JSON), Respect Mode aware, live/cached/stub | back | B1 | done |
| B5 | `/api/tts` (Eleven v4 + audio tags) and `/api/sfx`, `/api/music` | back | T1 | done |
| B6 | `/api/voice-design` (Persona → voice) and `/api/clone` (30 s sample, opt-in) | back | B5 | done |
| B7 | Aunt score and grandpa resemblance, pure functions | back | B2 | done |
| B8 | ElevenAgents config: Polychronis prompt, client tool schemas, `/api/agent-token` | back | B3 | done |
| B10 | `/api/dialogue`: best man speech heckled by two relatives (Text to Dialogue) | back | B4, B5 | done |
| B11 | `/api/eulogy` + send-off song prompt: eulogy from 3 facts, Respect Mode aware | back | B4, B5 | done |
| N1 | Review fixes: B6 browser audio formats + all review nits | back | B1–B8 | done |
| A1 | Item images (generated pastel SVGs) + Polychronis avatar | design | B1 | done |
| V1 | Browser MediaPipe wrapper: camera/photo → landmarks → Persona, multi-face boxes | vision | B2 | done |
| N2 | B10/B11 review nits | back | B10, B11 | done |
| B9a | Demo script + recorder (dry run without keys) | back | B4–B11 | done |
| I1 | Integration: Polychronis panel + ElevenLabs voice agent + shared voice | integ | all B | done |
| I2 | Integration: Dispatch flow on real data, verdicts, eulogy, clone, send-off | integ | all B | done |
| I3 | Integration: Face-to-Voice, Aunt Detector, best man speech, Hatch | integ | all B, V1 | done |
| V2 | Vision fixes from browser test: elegance 0, double model load, SVG upload | vision | V1 | done |
| D2 | `/demo` stage autopilot page: one button per demo step | integ | B9a | done |
| C1 | Stub copy polish: offline verdicts, eulogies, speeches sound natural and funny | copy | B4, B10, B11 | done |
| P1 | PWA: manifest, icons, offline app shell and demo cache | integ | I1–I3 | done |
| V3 | Backup demo video: scripted recording of `/demo` with the real audio | integ | D2, B9 | done |
| B9 | Demo cache: record every demo step's audio and verdicts into `public/cache/` | back | B4–B8 | doing |
| **Frontend** | | | | |
| F1 | Design system: pastel theme, header, ceremony cards, Respect Mode switch, phone layout | front | T1 | done |
| F2 | Polychronis panel: chat bubbles, mic button, text fallback, audio player | front | F1 | done |
| F3 | Swipe Deck component (any `Item[]`) | front | F1 | done |
| F4 | FaceScan UI: camera, MediaPipe landmarks in the browser, photo-upload fallback; hands landmarks to B2 | front | F1 | done |
| F5 | Dispatch: Coffin Match (swipe), Soil Sommelier card + narration, Checkout "Forever Package" | front | F3, F4 | done |
| F6 | Match: Aunt Detector camera screen with boxes and score | front | F4 | done |
| F7 | Hatch: baby + two grandpas upload, verdict screen | front | F4 | done |
| F8 | Wire panel to ElevenAgents widget and client tools | front | F2, B8 | done |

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
- Next.js App Router + TypeScript strict + Tailwind, npm. Scripts: `dev`, `build`, `lint`. No test framework.
- `types/index.ts` with the shared types from AGENTS.md.
- `lib/state/`: a small store (React context or zustand) with `ceremony: Ceremony | null`, `respectMode: boolean`, `persona: Persona | null`, `cart: Item[]`. Exported pure reducer `reduce(state, action)` and `initialState`.
- `lib/ai/mode.ts`: `getMode()` reads `AI_MODE`, default `"stub"`, unknown values → `"stub"`.
- Pastel theme in Tailwind config with the four colours from AGENTS.md.
- Home page `/` that shows "Polychronis" and three cards: Hatch, Match, Dispatch, linking to `/hatch`, `/match`, `/dispatch` (placeholder pages with the ceremony colour).
- A Respect Mode switch in the header, stored in state.

Acceptance checks:
1. `npm run build` and `npm run lint` pass.
2. `/` shows the title "Polychronis" and three links named Hatch, Match, Dispatch.
3. Clicking Dispatch goes to `/dispatch`.
4. The header has a switch with accessible name "Respect Mode"; toggling it sets `aria-checked`.
5. `reduce` handles `setCeremony`, `toggleRespect`, `setPersona`, `addToCart`, `clearCart`; `addToCart` ignores an item already in the cart.
   Action shapes: `{ type: "setCeremony", ceremony }`, `{ type: "toggleRespect" }`, `{ type: "setPersona", persona }`, `{ type: "addToCart", item }`, `{ type: "clearCart" }`. `initialState` = `{ ceremony: null, respectMode: false, persona: null, cart: [] }`.
6. `getMode()` returns `"stub"` when `AI_MODE` is unset or invalid.

---

## Parallel backend batch 1: B1, B2+B7, B3, B5

Each task runs in its own agent, worktree and branch. **Only edit the folders listed for your task.** Never edit `types/`; if you need a new type, define it inside your own folder and export it. Do not run `git commit`: the coordinator commits for you. Done = `npm run build` and `npm run lint` pass, plus the checks below.

### B1: Mock data and copy (folder `data/` only)

Build:
- `data/dispatch.ts`: 15 coffins (`kind: "coffin"`) and 10 soils (`kind: "soil"`), `category: "dispatch"`.
- `data/match.ts`: 10 venues (`kind: "venue"`), `category: "match"`, plus `auntLines: string[]` (12 lines, each with one ElevenLabs audio tag like `[mischievously]`).
- `data/hatch.ts`: `grandpaVerdicts: string[]` (8 lines, `{winner}` placeholder for the grandpa's name) and `babyAt30Lines: string[]` (6 lines).
- `data/index.ts`: exports `allItems: Item[]`, `itemsBy(category: Ceremony, kind?: string): Item[]`, `itemById(id: string): Item | undefined`.
- Every Item has tags with exactly the keys `smile`, `elegance`, `drama`, `energy`, each in [0, 1], spread so different personas get different matches. `image` = `/images/<id>.png` (files come later). `price` in euros.
- Copy follows AGENTS.md tone: coffins and soils read like luxury travel and wine ("Cretan red clay, notes of oregano and stubbornness"). Jokes about rituals and relatives, never about death or grief.

Checks: 1) counts are exactly 15/10/10/12/8/6; 2) all ids unique, kebab-case; 3) all tag values in [0, 1] with exactly the 4 keys; 4) `itemsBy("dispatch","soil").length === 10`; 5) no line mentions corpses, dying, grief, skulls or blood.

### B2 + B7: Persona, matching, aunt score, grandpa resemblance (folders `lib/vision/`, `lib/match/` only)

Build (pure functions, no browser APIs, no MediaPipe import here):
- `lib/vision/persona.ts`: `personaFromLandmarks(landmarks: {x:number;y:number;z:number}[], blendshapes: Record<string, number>, ageBand = "unknown"): Persona`. Use MediaPipe Face Landmarker indices (468 points) and blendshape names (`mouthSmileLeft`, `mouthSmileRight`, `browInnerUp`, `browOuterUpLeft`, `eyeWideLeft`, …). `smile` from mouth smile blendshapes, `drama` from brow blendshapes, `energy` from eye openness, `elegance` from face proportions (face height / width, normalised). All outputs clamped to [0, 1]. Missing blendshapes count as 0. Fewer than 468 landmarks → throw `Error("need 468 landmarks")`.
- `lib/vision/aunt.ts`: `auntScore(p: Persona): number` in [0, 1] (drama and low smile weigh most; ageBand `"50s"`/`"60s"`/`"70+"` adds a bonus), and `auntMinutes(score: number): number` = minutes until "and when is YOUR turn?" (score 1 → 1 minute, score 0 → 120 minutes, monotonic).
- `lib/vision/resemblance.ts`: `resemblance(baby: Persona, grandpas: [Persona, Persona]): { winner: 0 | 1; scores: [number, number] }`, scores in [0, 1] (1 = identical), from the distance over smile, elegance, drama, energy. A tie goes to grandpa 0.
- `lib/match/index.ts`: `cosine(a: Record<string, number>, b: Record<string, number>): number` (missing keys = 0, zero vector → 0) and `topMatches(p: Persona, items: Item[], n = 3): Item[]` sorted by cosine of persona vs item tags, descending, ties by id ascending.
- `lib/vision/index.ts` re-exports all of the above.

Checks: 1) persona values always in [0, 1], even for extreme inputs; 2) a big smile blendshape gives smile > 0.7, none gives < 0.2; 3) `topMatches` returns the item whose tags equal the persona first; 4) `resemblance` picks the grandpa identical to the baby; 5) `auntMinutes` is monotonic and hits 1 and 120 at the ends.

### B3: Tool bus (folder `lib/state/` only)

Build:
- Extend `State` with `matchId: string | null`, `booked: string[]` (item ids), `cameraOpen: boolean`, and actions `setRespect { on: boolean }`, `setMatch { id: string | null }`, `book { id }` (ignore duplicates), `setCamera { open: boolean }`. Keep the existing actions working and the `initialState` shape extended with the new fields' defaults (`null`, `[]`, `false`).
- `lib/state/tools.ts`: `export type ToolName = "setCeremony" | "scanFace" | "showMatch" | "playVerdict" | "bookItem" | "setRespectMode";` and a pure `handleTool(state, name, args, lookup: (id: string) => Item | undefined): { state: State; event: ToolEvent | null; reply: string }`. `ToolEvent` = `{ kind: "openCamera" } | { kind: "showMatch"; item: Item } | { kind: "playVerdict"; text: string }`. `reply` is the short string sent back to the voice agent ("Opened the camera", "Booked The Riviera Suite", or an error like "Unknown item x").
  - `setCeremony { ceremony }` · `scanFace {}` → camera open + event · `showMatch { itemId }` · `playVerdict { text }` · `bookItem { itemId }` · `setRespectMode { on }`.
  - Bad args or unknown tool → state unchanged, event null, reply starts with `"Error:"`. Never throw.
- `lib/state/bus.ts`: `createToolBus(lookup)` with `getState()`, `dispatchTool(name, args): string` (returns reply), `subscribe(fn: (state, event) => void): () => void`. Framework-free, so the frontend can wrap it in React and ElevenLabs client tools can call `dispatchTool`.
- Update `components/app-state.tsx` only if the new State fields break the build (minimal change, note it in your summary).

Checks: 1) every tool's happy path changes state as described; 2) `showMatch`/`bookItem` with an unknown id reply `Error: …` and leave state unchanged; 3) `bookItem` twice books once; 4) subscribers get called with the event, and unsubscribe works; 5) Respect Mode via `setRespectMode {on:true}` sets `respectMode` true regardless of its previous value.

### B5: Voice routes (folders `app/api/tts/`, `app/api/sfx/`, `app/api/music/`, `lib/ai/` only, plus `.env.example`)

Build:
- `lib/ai/elevenlabs.ts`: small fetch client for ElevenLabs text-to-speech, sound effects and music, key from `ELEVENLABS_API_KEY`. Model id from `ELEVENLABS_TTS_MODEL` (check the current ElevenLabs docs for the newest model that supports audio tags and use it as the default). Default voice from `ELEVENLABS_VOICE_ID`.
- `lib/ai/audio.ts`: `silentWav(ms: number): Uint8Array` (valid WAV header, used by stub mode), `cacheKey(parts: string[]): string` (sha1 hex), `stripAudioTags(text: string): string` (removes every `[tag]`), `respectful(text: string): string` = strip tags then prefix `[gently] `.
- `POST /api/tts { text, voiceId?, respectMode? }` → audio. Stub: silent WAV sized to the text length (60 ms per character, max 8 s), `audio/wav`. Cached: `public/cache/tts/<cacheKey>.mp3` if present, else stub. Live: ElevenLabs, on error fall back to cached then stub. When `respectMode` is true the text goes through `respectful()` first. Empty or > 1000-character text → 400 JSON `{ error }`.
- `POST /api/sfx { prompt, seconds? }` and `POST /api/music { prompt, seconds? }`: same three modes, caches under `public/cache/sfx/` and `public/cache/music/`.
- Every response sets header `x-ai-mode: live|cached|stub` (the mode actually used).
- `.env.example` with `AI_MODE=stub`, `ELEVENLABS_API_KEY=`, `ELEVENLABS_VOICE_ID=`, `ELEVENLABS_TTS_MODEL=` (with your default), `ANTHROPIC_API_KEY=`.

Checks (with `AI_MODE` unset): 1) `curl -X POST localhost:<port>/api/tts -d '{"text":"[gasps] Mahogany!"}'` returns `audio/wav` with `x-ai-mode: stub` and a valid RIFF header; 2) empty text → 400; 3) `respectful("[laughs] Ha [whispers] ok")` → `"[gently] Ha ok"` (single spaces); 4) sfx and music return audio in stub mode; 5) no API key or network is needed in stub mode.

---

## Parallel backend batch 2: B4, B8

Same rules as batch 1: only your folders, never `types/` or `docs/`, no `git commit` (the coordinator commits), verify with `npx next build --webpack` and `npm run lint`.

### B4: `/api/verdict` (folders `app/api/verdict/`, new files `lib/ai/verdict.ts` and `lib/ai/llm.ts`; you may add `@anthropic-ai/sdk` to `package.json`)

Build:
- `POST /api/verdict { persona: Persona, itemId: string, ceremony: Ceremony, respectMode?: boolean }` → `Verdict` JSON. Look the item up with `itemById` from `@/data`; unknown id or bad persona → 400 `{ error }`.
- `lib/ai/verdict.ts` (pure): `stubVerdict(item, persona, respectMode): Verdict` (deterministic, built from the item's name and blurb and the persona's strongest trait; Respect Mode → calm and plain, no jokes, no audio tags), `isValidVerdict(v): v is Verdict` (headline ≤ 12 words, tastingNote ≤ 25 words, badge ≤ 3 words, all non-empty strings), `verdictPrompt(item, persona, ceremony, respectMode): { system: string; user: string }` using the Polychronis voice and tone rules from docs/PLAN.md (Respect Mode → gentle, no jokes).
- `lib/ai/llm.ts`: Claude call with the official `@anthropic-ai/sdk`. Model from `ANTHROPIC_MODEL`, default `claude-opus-5-5`; `output_config: { effort: "low", format: <JSON schema for Verdict> }` for structured JSON (the deprecated `output_format` must not be used); do not send `thinking` or `temperature`. Also send the server-side refusal fallback: `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"` (on `client.beta.messages.create`). Check `stop_reason` before reading content; a refusal or any error falls back. 8 s timeout. Read the SDK's own types to get names right; do not guess.
- Modes (`getMode()`): stub → `stubVerdict`; cached → `public/cache/verdict/<cacheKey>.json` (use `cacheKey` from `lib/ai/audio.ts`) else stub; live → Claude, then cached, then stub if the call fails or the result is not `isValidVerdict`. Header `x-ai-mode` = mode actually used.
- Add `ANTHROPIC_MODEL=claude-opus-5-5` to `.env.example` (you may edit that file).

Checks (no key, `AI_MODE` unset): 1) a valid request returns a Verdict passing `isValidVerdict` with `x-ai-mode: stub`; 2) the same request twice returns the same Verdict; 3) unknown `itemId` → 400; 4) `respectMode: true` returns a Verdict with no `[tags]` and none of the stub's joke phrases; 5) `isValidVerdict` rejects a 13-word headline.

### B8: ElevenLabs voice agent config (new folder `lib/agent/`, `app/api/agent-token/`, `scripts/`)

Build:
- `lib/agent/prompt.ts`: `POLYCHRONIS_PROMPT` (the system prompt from docs/PLAN.md, with a `{{respect_mode}}` dynamic variable: when "true", no jokes, gentle and brief), `FIRST_MESSAGE` ("[warmly] Kalimera! I'm Polychronis. Which ceremony are we planning today?" or similar, under 20 words).
- `lib/agent/tools.ts`: `clientTools`, one entry per `ToolName` from `@/lib/state/tools` (import the type, do not redefine it), each with name, description written for the voice model (when to call it) and a JSON-schema `parameters` object matching the args `handleTool` expects. Export a compile-time check that every `ToolName` has exactly one entry.
- `scripts/setup-agent.mjs`: creates or updates the ElevenLabs conversational agent with the prompt, first message, client tools and `ELEVENLABS_VOICE_ID`, using `ELEVENLABS_API_KEY`; prints the agent id to put in `ELEVENLABS_AGENT_ID`. Check the current ElevenLabs Agents API docs for the endpoints and payload shape (you have network). Without a key it prints what it would send and exits 0. Add `"agent:setup": "node scripts/setup-agent.mjs"` to package.json scripts (only that line).
- `GET /api/agent-token`: live → fetch a conversation token (or signed URL, whichever ElevenLabs currently recommends for browser clients) for `ELEVENLABS_AGENT_ID` and return `{ mode: "live", token }` (or `signedUrl`); stub/cached or missing key → `{ mode: "stub", token: null }` with 200, so the frontend falls back to text chat. Never return the API key.
- Add `ELEVENLABS_AGENT_ID=` to `.env.example` (append only that line).

Checks: 1) every ToolName has exactly one client tool (a missing one fails `tsc`); 2) each tool's required params match `handleTool`'s args; 3) `GET /api/agent-token` with no key → 200 `{ mode: "stub", token: null }`; 4) `node scripts/setup-agent.mjs` with no key exits 0 and prints the payload; 5) the prompt has the `{{respect_mode}}` variable and the tone rules.

---

## Backend batch 3: B6

### B6: Voice Design and cloning (folders `app/api/voice-design/`, `app/api/clone/`, new file `lib/ai/voices.ts`)

Same rules as before: only these paths, no `git commit`, verify with `npx next build --webpack`, `npm run lint` and `npx next start`.

Build:
- `lib/ai/voices.ts` (pure parts first): `describeVoice(p: Persona): string`, a Voice Design prompt (40–120 words) built from the persona ("a bright, theatrical voice in their 30s, quick to laugh…"); every trait maps to wording, deterministic. Plus fetch helpers for ElevenLabs Voice Design (create previews from a description, then save the chosen preview as a voice) and Instant Voice Cloning (upload a sample, get a voice id). Check the current ElevenLabs docs for endpoints and payloads (you have network). Use `elevenlabs.ts` helpers from B5 where they fit; do not change B5's files except to import from them.
- `POST /api/voice-design { persona, purpose?: "face" | "aunt" | "baby30" }` → `{ voiceId, previewUrl, description, mode }`. `purpose` tweaks the description (aunt = nosy, warm, a little loud; baby30 = the persona as a 30-year-old thanking a grandpa). Stub: `voiceId: "stub-<purpose>"`, `previewUrl` = `/api/tts`-compatible text preview is fine as `null`, description still real. Cached: `public/cache/voices/<cacheKey>.json`. Live: ElevenLabs, falling back to cached, then stub.
- `POST /api/clone` multipart with `sample` (audio file, 5 s to 2 min, max 10 MB) and `consent` = `"yes"` → `{ voiceId, mode }`. **Without `consent=yes` → 403**, wrong type or size → 400. Stub returns `voiceId: "stub-clone"`. Live: ElevenLabs Instant Voice Cloning; the sample is sent to ElevenLabs only, never written to disk or logged.
- Both set `x-ai-mode`.

Checks (no key): 1) `describeVoice` returns 40–120 words and differs for opposite personas; 2) voice-design returns 200 with `mode: "stub"` for each purpose; 3) clone without consent → 403; 4) clone with consent and a small WAV → 200 `stub-clone`; 5) bad persona → 400.

---

## Backend batch 4: B10, B11

Same rules: only your paths, no `git commit`, verify with `npx next build --webpack`, `npm run lint` and `npx next start`. Reuse B4's `lib/ai/llm.ts` and B5's `lib/ai/elevenlabs.ts`, `lib/ai/audio.ts` by importing them; do not edit them (if you must, say why in your summary).

### B10: Heckled best man speech (folders `app/api/dialogue/`, new file `lib/ai/dialogue.ts`)

Build:
- `lib/ai/dialogue.ts` (pure): `type Line = { speaker: "bestman" | "aunt" | "uncle"; text: string }`; `stubSpeech(keywords: string[], style): Line[]` (deterministic, 6–8 lines, best man speaks, aunt and uncle heckle at least once each, each line ≤ 25 words with one audio tag); `isValidSpeech(lines)`; `speechPrompt(keywords, style, respectMode)`. `style` = `"touching" | "standup" | "uncle-after-four-tsipouro"`. Respect Mode → only the best man, warm, no heckling, no tags.
- `POST /api/dialogue { keywords: string[] (1–3, each ≤ 20 chars), style, respectMode?, format?: "json" | "audio" }`. `json` (default) → `{ lines, mode }`; script from Claude (structured output, same pattern as B4) in live mode, else cached, else stub. `audio` → ElevenLabs Text to Dialogue with one voice per speaker (`ELEVENLABS_VOICE_BESTMAN`, `_AUNT`, `_UNCLE` env vars, add them to `.env.example`), check the current ElevenLabs docs for the endpoint; stub → silent WAV via `silentWav`. Header `x-ai-mode`. Bad input → 400.
- Tone: jokes about the couple, the relatives, the envelopes, never cruel about anyone's body or divorce.

Checks (no keys): 1) json stub returns 6–8 lines with both hecklers; 2) Respect Mode returns best man only, no `[tags]`; 3) audio stub returns `audio/wav`; 4) 4 keywords or an unknown style → 400; 5) same input → same stub output.

### B11: Eulogy and send-off song (folders `app/api/eulogy/`, new file `lib/ai/eulogy.ts`)

The user pre-plans their own send-off. The comedy is about their life, habits and family, never about death, dying or grief.

Build:
- `lib/ai/eulogy.ts` (pure): `stubEulogy(name, facts: string[], style): string` (deterministic, 60–110 words, 2–3 audio tags such as `[warmly]`, `[chuckles]`), `respectfulEulogy(name, facts)` (gentle, sincere, no jokes, no tags), `eulogyPrompt(name, facts, style, respectMode)`, `sendoffMusicPrompt(persona: Persona, facts: string[]): string` (an Eleven Music prompt for a 20-second upbeat send-off in a style derived from the persona: high energy → bouzouki dance, high elegance → string quartet, high drama → cinematic, else a laid-back acoustic tune).
- `style` = `"heartfelt" | "roast-lite" | "greek-epic"`.
- `POST /api/eulogy { name (1–40 chars), facts: string[] (exactly 3, each ≤ 80 chars), style, persona?, respectMode? }` → `{ text, musicPrompt, mode }`. Live: Claude (B4 pattern, plain text is fine, validate length), else cached, else stub. Respect Mode → `respectfulEulogy`, and the music prompt becomes a calm instrumental.
- The response is text only; the frontend sends `text` to `/api/tts` with the cloned `voiceId`, and `musicPrompt` to `/api/music`.

Checks (no keys): 1) stub text is 60–110 words with 2–3 tags; 2) Respect Mode text has no tags and none of the stub's joke lines; 3) `sendoffMusicPrompt` gives four different styles for four opposite personas; 4) 2 facts or a 41-char name → 400; 5) no output mentions corpses, dying, coffins being lowered, grief or tears.

---

## N1: Review fixes (from docs/reviews/B1–B8)

May edit only the files named below. Same rules: no `git commit`, verify with `npx next build --webpack`, `npm run lint` and `npx next start`.

1. **Should-fix, B6** (`app/api/clone/route.ts`, `lib/ai/voices.ts`): accept `audio/webm`, `audio/ogg`, `audio/mpeg`, `audio/mp4` as well as WAV (types may carry `;codecs=…`). Keep the 10 MB limit and the consent check. Check duration only for WAV; for other types accept an optional `durationMs` form field and enforce 5 s–2 min when it is present. Send the real filename and type to ElevenLabs instead of the hardcoded `"sample.wav"`.
2. **B3** (`lib/state/tools.ts`): in Respect Mode, `playVerdict` keeps the caller's text but runs it through `stripAudioTags` (import from `@/lib/ai/audio`); fall back to the neutral line only when the stripped text is empty.
3. **B5** (`lib/ai/audio-route.ts`): trim `prompt` before `cacheKey` and `generate`.
4. **B4** (`app/api/verdict/route.ts`): the 400 response also sets `x-ai-mode`.
5. **B8** (`scripts/setup-agent.mjs`): the agent's TTS model comes from `ELEVENLABS_AGENT_TTS_MODEL` (default the current value); add that line to `.env.example`.
6. **B1, B2** (`data/*.ts`, `lib/vision/*.ts`, `lib/match/index.ts`): import types from `@/types`, not relative paths.

Checks: 1) clone with consent and a small `audio/webm;codecs=opus` file → 200 `stub-clone`, without consent → 403; 2) Respect Mode `playVerdict { text: "[gasps] Lovely" }` emits `"Lovely"`; 3) `/api/sfx` with `"  bells  "` and `"bells"` gives the same cache key; 4) the verdict 400 has `x-ai-mode`; 5) `grep -rn "\.\./types\|\.\./\.\./types" data lib` finds nothing.

---

## A1: Item images (paths `scripts/gen-images.mjs`, `public/images/`, and the `image` fields in `data/*.ts`)

No image API: generate clean, flat, pastel **SVG** illustrations with a deterministic script.

Build:
- `scripts/gen-images.mjs`: reads every item (import the compiled data or parse `data/*.ts`), writes `public/images/<id>.svg` (400×300) and is safe to re-run. Add `"images": "node scripts/gen-images.mjs"` to package.json scripts (only that line).
- Style per kind, colours from the item's tags and its ceremony palette (Hatch `#BFE3FF`, Match `#F7D6E0`, Dispatch `#D9CCF2`, cream `#FFF9F2`, soft accents only, never black backgrounds):
  - coffin: an elegant, friendly box shape like a luxury trunk or jewellery case, wood tone from `elegance`, a small gold handle when elegance > 0.6, a bow or ribbon when smile > 0.6. Cute, never macabre: no crosses, skulls, bodies, dark colours.
  - soil: a wine-tasting card: a glass or small jar with layered earth in a colour derived from the name (red clay, volcanic ash grey, forest loam brown, sand), plus a tiny landscape icon.
  - venue: a simple building or terrace silhouette with sea/sky gradient and string lights when energy > 0.6.
- `public/images/polychronis.svg` (256×256): the concierge avatar, a friendly older Greek host with a neat moustache, bow tie and a tiny golden key pin, flat pastel style.
- Change every item's `image` from `/images/<id>.png` to `/images/<id>.svg`.

Checks: 1) one SVG per item id, all valid XML (parse them in node); 2) every `image` path exists; 3) no `#000`/`black` fills, no text containing death words; 4) re-running the script gives byte-identical files; 5) `npx next build --webpack` and `npm run lint` pass.

## V1: Browser face scanner (paths `lib/vision/browser.ts`, `public/models/`, `app/dev/vision/`; may add `@mediapipe/tasks-vision` to package.json)

Build:
- Download MediaPipe's `face_landmarker.task` model into `public/models/` and load WASM files from the installed package (copy them to `public/models/wasm/` with a `postinstall`-free approach: a small `scripts/copy-mediapipe.mjs` plus a `"vision:assets"` npm script is fine). Everything runs in the browser; no image or landmark ever leaves it.
- `lib/vision/browser.ts` (client only, starts with `"use client"` safe code, dynamic-imports `@mediapipe/tasks-vision` so server builds never load it):
  - `createFaceScanner(opts?: { maxFaces?: number }): Promise<FaceScanner>` with
    - `scanImage(img: HTMLImageElement | HTMLCanvasElement | ImageBitmap): FaceResult[]`
    - `scanVideoFrame(video: HTMLVideoElement, timestampMs: number): FaceResult[]`
    - `close(): void`
  - `type FaceResult = { persona: Persona; box: { x: number; y: number; w: number; h: number } /* 0..1 of frame */; landmarks; blendshapes: Record<string, number> }`, persona from `personaFromLandmarks` (B2).
  - `startCamera(video: HTMLVideoElement): Promise<() => void>` (front camera, returns stop function; clear error message when permission is denied).
  - Uses blendshapes output (`outputFaceBlendshapes: true`), running mode switched between IMAGE and VIDEO as needed.
- `app/dev/vision/page.tsx`: a bare developer test page (not linked from the app) with a camera button, a photo-upload input, boxes drawn over each face, and the persona plus `auntScore` printed per face. It is a dev tool for the frontend team, minimal styling.

Checks: 1) `npx next build --webpack` passes and the server bundle does not include mediapipe (dynamic import only); 2) `/dev/vision` serves 200 and the model and wasm files are served from `/models/`; 3) persona mapping goes through `personaFromLandmarks`, no duplicate logic; 4) camera stop function stops all tracks; 5) no network call sends image data anywhere (grep for fetch/XHR in browser.ts).

---

## N2: B10/B11 review nits (paths `app/api/eulogy/`, `app/api/dialogue/`, `lib/ai/dialogue.ts`, `lib/ai/eulogy.ts`, may add `lib/ai/providers.ts`)

1. `/api/eulogy` sets `x-ai-mode` on every response, 400s included.
2. `/api/eulogy` rejects empty or whitespace-only facts (400).
3. Move the duplicated Anthropic and ElevenLabs fetch code in `app/api/dialogue/route.ts` into small helpers (reuse `lib/ai/llm.ts` and `lib/ai/elevenlabs.ts` where they fit; a new `lib/ai/providers.ts` is fine). Behaviour unchanged.

Checks: 1) eulogy 400 has `x-ai-mode`; 2) `facts: ["a", " ", "c"]` → 400; 3) dialogue json/audio stub outputs are byte-identical before and after the refactor.

## B9a: Demo script and recorder (paths `data/demo.ts`, `scripts/record-demo.mjs`, `public/cache/` README only)

Build:
- `data/demo.ts`: `demoSteps`, the 3-minute demo from docs/PLAN.md as data. Each step: `{ id, title, calls: DemoCall[] }`, where `DemoCall` is one API request the demo makes: `{ route: "/api/verdict" | "/api/tts" | "/api/sfx" | "/api/music" | "/api/dialogue" | "/api/eulogy" | "/api/voice-design", body: object }`. Cover: hook greeting (tts of `FIRST_MESSAGE` from `lib/agent/prompt.ts`), face-to-voice (voice-design face + tts "what your face sounds like"), Hatch (grandpa verdict line from `data/hatch.ts` + baby-at-30 tts), Match (aunt line tts + heckled speech json and audio), Dispatch (coffin verdict, soil verdict, soil narration tts, eulogy, send-off music, checkout chime sfx), Respect Mode replay of the coffin verdict and eulogy. Use real item ids from `data/`. Include both `respectMode: false` and `true` where the demo flips it.
- `scripts/record-demo.mjs`: for every call, POSTs to a running server (`--base http://localhost:3000`) with `AI_MODE=live` on that server, and stores the result where the route's cached mode reads it (match each route's existing `cacheKey` usage exactly: read the route code). Default is `--dry-run`: print each call and the cache path it would write, exit 0. `--record` actually calls. Skips files that already exist unless `--force`. Prints a summary table.
- `npm` script `"demo:record": "node scripts/record-demo.mjs"` (only that line in package.json).
- `public/cache/README.md`: how to record (set keys in `.env.local`, `AI_MODE=live npm run build && npm start`, then `npm run demo:record -- --record`), and that cached files are committed so the demo works offline.

Checks: 1) every `itemId` in `demoSteps` exists; 2) `--dry-run` lists every call with a cache path and exits 0; 3) the cache path for each route equals what that route's cached mode reads (show the matching code lines in your summary); 4) `npx next build --webpack` and `npm run lint` pass.

---

## Integration batch: I1, I2, I3 (connect the frontend to the backend)

Source of truth for what is missing: `docs/reviews/FRONT.md` (integration map, blocker and should-fixes). The 3-minute demo in `docs/PLAN.md` is the target.

Shared layer already on main (use it, do not fork it):
- `lib/client/store.ts`: `getBus()`, `useBusState()`, `dispatchAction(action)`, `dispatchTool(name, args)`, `useToolEvents(handler)`. `useAppState()` in `components/app-state.tsx` now reads this same store.
- `lib/client/api.ts`: typed calls for every route (`api.verdict`, `api.tts`, `api.voiceDesign`, `api.dialogueJson/Audio`, `api.eulogy`, `api.clone`, `api.music`, `api.sfx`, `api.agentToken`) and `playBlob`.
- `lib/vision/browser.ts`: `createFaceScanner`, `startCamera` (V1). `data/`: `itemsBy`, `itemById`, aunt/grandpa/baby lines. `lib/match`: `topMatches`. `lib/vision`: `auntScore`, `auntMinutes`, `resemblance`.

Rules for all three: edit ONLY your files below (others are being edited in parallel). Keep Anastaseiro's look (theme, game HUD, components) and reuse their components; change behaviour, not style. Every flow must work with no API keys (stub mode): when `/api/tts` answers with `x-ai-mode: stub`, speak with the browser's speech synthesis instead of playing silence. Respect Mode (from the store) changes every line: no jokes, no audio tags. Faces never leave the browser. Do not run `git commit`. Verify with `npx next build --webpack`, `npm run lint`, and `npx next start` + curl; describe what a human should click to test it.

### I1: Polychronis panel and voice agent
Files: `app/layout.tsx`, `components/PolychronisPanel.tsx`, `components/voice.ts`, `components/Dialogue.tsx`, `components/header.tsx`, `components/RespectSwitch.tsx` (delete if unused), `astryx.config.mjs` (fix the lint warning), new `components/concierge/*`, `package.json` (add `@elevenlabs/react`).
- Mount `PolychronisPanel` on every page (layout), as a dock that opens and closes, in Anastaseiro's style.
- Voice: get `/api/agent-token`; live → start an ElevenLabs conversation with `@elevenlabs/react` (check its current docs for the hook and how to pass client tools and dynamic variables), registering one client tool per entry of `clientTools` from `lib/agent/tools.ts` that calls `dispatchTool(name, args)` and returns the reply; pass `respect_mode` as a dynamic variable. Stub → text chat fallback: a small keyword router (e.g. "wedding"/"match" → `setCeremony match`, "funeral"/"dispatch"/"send-off" → dispatch, "baptism"/"hatch" → hatch, "scan"/"smile" → `scanFace`, "respect" → `setRespectMode`) that replies in Polychronis's voice through `speak`.
- Tool events: `setCeremony` navigates to that page (Next router); `openCamera` navigates to where the face scan is (home `#face`, owned by I3; just navigate); `playVerdict` speaks the text.
- `components/voice.ts`: keep `speak(text, respectMode, events)` working for existing callers, add an optional 4th arg `{ voiceId?: string }` passed to `/api/tts`, and fall back to speech synthesis when the response mode is `stub` (FRONT.md should-fix 1).
- Header Respect Mode switch drives the store (it already uses `useAppState`, keep it so).

### I2: Dispatch, the final vacation
Files: `app/dispatch/**`, `components/DispatchLevel.tsx`, `components/CoffinCreator.tsx`, `components/SwipeDeck.tsx`, `components/swipe.ts`, `components/stubs.ts` (remove it when nothing imports it), new `components/dispatch/*`.
- Replace stub items with `itemsBy("dispatch","coffin")` / `"soil"` and their images (`item.image`). Match = `topMatches(persona, items)` with the persona from the store (a pleasant default persona when none is set yet).
- CoffinCreator custom ids: map the user's creation to the nearest real coffin via `topMatches` so `/api/verdict` and `bookItem` work (FRONT.md should-fix 2).
- Verdict card from `api.verdict` for the matched coffin and the chosen soil; soil narration spoken with `speak`.
- Boarding pass / checkout: a short form (name + exactly 3 facts + style) → `api.eulogy`; an opt-in "use my own voice" step: consent checkbox, record about 30 s with `MediaRecorder`, `api.clone(blob, durationMs)`; then play the eulogy via `/api/tts` with the cloned `voiceId` (or the default voice) over `api.music({ prompt: musicPrompt, seconds: 20 })` at lower volume; `dispatchTool("bookItem", { itemId })` for coffin and soil; checkout line "Departure date: TBD (hopefully never)". Respect Mode: calm text, calm music prompt (the API already does it).

### I3: Face-to-Voice, Aunt Detector, best man speech, Hatch
Files: `app/page.tsx`, `app/match/**`, `app/hatch/**`, `components/PhotoSlot.tsx`, `components/LifeMap.tsx`, `components/LifeLine.tsx`, new `components/face/*`, `components/match/*`, `components/hatch/*`.
- Face-to-Voice on the home page (section with id `face`): camera (`startCamera` + `scanVideoFrame`) or photo upload (`scanImage`) → `dispatchAction({ type: "setPersona", persona })` → `api.voiceDesign({ persona, purpose: "face" })` → play "This is what your face sounds like" with that `voiceId` via `api.tts` (stub → speech synthesis) and show the description. Opening it also responds to the `openCamera` tool event (`useToolEvents`).
- Aunt Detector (`/match`): live camera, boxes from the scanner for every face, `auntScore` per face, "asks in N minutes" from `auntMinutes`; the top aunt above a threshold triggers once: `api.voiceDesign({ persona, purpose: "aunt" })` then speaks a random `auntLines` line with that voice. A photo-upload fallback for the stage.
- Best man speech (`/match`): 3 keywords + style → `api.dialogueJson` shown as lines, `api.dialogueAudio` played (stub → speak each line with speech synthesis, alternating pitch per speaker).
- Hatch (`/hatch`): three photos (baby, two grandpas) scanned with `scanImage` → `resemblance` → a `grandpaVerdicts` line with `{winner}` → the baby-at-30 voice: `api.voiceDesign({ persona: babyPersona, purpose: "baby30" })` + a `babyAt30Lines` line.

---

## V2: Vision fixes from the coordinator's browser test (paths `lib/vision/persona.ts`, `lib/vision/browser.ts`, `app/dev/vision/`)

Found in Chrome on `/dev/vision` with a frontal cartoon face: persona `{ smile: 0.53, elegance: 0, drama: 0.31, energy: 0.14 }`.
1. `elegance` came out exactly 0: the face-proportion normalisation range is off. Re-derive it from MediaPipe landmark geometry (face height = landmark 10 to 152, width = 234 to 454, plus jaw and cheekbone ratios) so typical real faces land roughly in 0.2–0.8 and the value is never pinned at 0 or 1 for normal photos. Keep the function pure and deterministic; keep the B2 checks passing.
2. The MediaPipe graph initialises twice per photo upload (two "Sets FaceBlendshapesGraph acceleration" logs). Cache one scanner per running mode (or switch modes on one instance) so a scan never creates a second graph; `createFaceScanner` may return a shared instance.
3. SVG uploads fail with "The source image could not be decoded": decode images via an `HTMLImageElement` drawn to a canvas when `createImageBitmap` fails, so PNG, JPG, WebP and SVG all work.
Do not change exported names or signatures in `browser.ts` (I3 uses them in parallel). Checks: 1) node script: elegance for a set of synthetic but plausible landmark sets falls in 0.15–0.85 and differs between a long and a wide face; 2) B2 checks still pass; 3) build and lint pass; 4) describe what a human should upload on `/dev/vision` to confirm 2 and 3.

## D2: `/demo` stage autopilot (paths `app/demo/**`, `components/demo/*`)

A backup for the stage when the voice agent, camera or Wi-Fi misbehaves. Not linked from the main navigation.
- Lists `demoSteps` from `data/demo.ts` in order, one big button per step with its title; pressing it runs that step's calls through `lib/client/api.ts` (verdict cards rendered as cards, audio played in order with `playBlob`, dialogue lines shown as a script, eulogy text shown while its audio plays over the music at lower volume).
- When a route answers `x-ai-mode: stub` with silent audio, speak the text with the browser's speech synthesis instead (strip `[tags]`).
- A Respect Mode toggle on the page that uses the shared store (`useBusState` / `dispatchAction` from `lib/client/store.ts`) and re-runs steps with `respectMode: true`.
- Shows a small badge per step with the mode that answered (live / cached / stub), so we can see before the pitch that everything is cached.
- Phone-first, using the existing theme (Tailwind classes and colours from `app/globals.css`); keep it simple and big-buttoned.
Rules: edit only those paths, no `git commit`, verify with `npx next build --webpack`, `npm run lint`, `npx next start` + curl `/demo`, and say what to click.

---

## C1: Stub copy polish (paths `lib/ai/verdict.ts`, `lib/ai/eulogy.ts`, `lib/ai/dialogue.ts`, and only their stub/template functions)

If the stage has no Wi-Fi or no keys, the demo speaks the **stub** output, so it must sound like Polychronis, not like a template. Today `stubEulogy` says things like: We were invited to remember “loves bouzouki”, “never on time”, … (facts pasted in quotes).

Rewrite the stub generators so they read naturally and are actually funny, staying deterministic (same input → same output) and within the existing length/tag rules:
- `stubVerdict`: headline ≤ 12 words, tastingNote ≤ 25 words, badge ≤ 3 words, built from the item name, its blurb and the persona's strongest trait, in the luxury-concierge voice ("Mahogany with gold handles. Strong CEO energy."). 3–4 templates per ceremony, chosen by a hash of the input.
- `stubEulogy`: weave the 3 facts into sentences (e.g. "never on time" → "Giorgos, who arrived late to his own baptism and never saw a reason to change"), never quote them verbatim in quotes; 60–110 words; 2–3 audio tags; jokes about the person's life and family, never about death, dying, grief or the body. One template per style (`heartfelt`, `roast-lite`, `greek-epic`).
- `stubSpeech` (dialogue): 6–8 lines that use the keywords naturally, aunt and uncle each heckle at least once, one audio tag per line, ≤ 25 words per line.
- Respect Mode variants stay calm and sincere with no jokes and no tags.
Do not change function signatures, the route files, or validation. Checks: 1) all existing B4/B10/B11 acceptance checks still pass (re-run them against `npx next start`); 2) for 5 sample inputs per function, print the outputs in your summary so the coordinator can read them; 3) no output contains the input facts wrapped in quotes; 4) build and lint pass.

## P1: Installable phone app (paths `app/manifest.ts`, `public/icons/`, `public/sw.js`, `components/ServiceWorker.tsx`, one line in `app/layout.tsx` to mount it, `scripts/gen-icons.mjs`; plus `docs/DEPLOY.md`)

- `app/manifest.ts` (Next metadata route): name Polychronis, short name, `display: "standalone"`, theme and background colours taken from the current `app/globals.css` theme, icons 192/512 and a maskable one.
- Icons generated by `scripts/gen-icons.mjs` from `public/images/polychronis.svg` (SVG icons are fine, plus PNG via a pure-node approach if possible without new native deps; if PNG is not possible, say so and ship SVG icons).
- `public/sw.js`: cache-first for the app shell, `/_next/static/`, `/images/`, `/models/` (MediaPipe model and wasm), and `/cache/` (recorded demo audio); network-first for pages; never cache `/api/` POST responses; versioned cache name; clean old caches on activate.
- `components/ServiceWorker.tsx`: registers `/sw.js` in production only. Mount it in `app/layout.tsx` with a single line (do not change anything else there).
- `docs/DEPLOY.md`: deploying to Vercel (build command, that `prebuild` copies the MediaPipe wasm, env vars from `.env.example`, `AI_MODE` choice for the pitch), the size of `public/models`, and how to run the pitch fully offline on a laptop (`npm run build && AI_MODE=cached npm start`).
Rules: only those paths, no `git commit`, verify with `npx next build --webpack`, `npm run lint`, and `npx next start` + curl (`/manifest.webmanifest`, `/sw.js`, icons). Say what a human should check in Chrome DevTools > Application.

---

## V3: Backup demo video (paths `scripts/record-video.mjs`, `package.json` scripts and devDependencies, `docs/VIDEO.md`; you may add `data-*` hooks to `components/demo/*` only if needed)

The plan promises a backup video in case the camera or Wi-Fi fails on stage. Make it one command: `npm run demo:video`.
- Drive the `/demo` page (D2) with Playwright (add `playwright` as a devDependency; use the installed Google Chrome via `channel: "chrome"` so no browser download is needed, falling back to `npx playwright install chromium` only if that fails). Phone viewport 390×844, device scale 2.
- Press each step's button in order, wait until that step's audio has finished (expose a reliable signal, e.g. a `data-state="done"` attribute set by the demo component, or listen for the audio element's `ended`), pause ~1 s, then the next step. Flip Respect Mode once during Dispatch, as in the demo script in `docs/PLAN.md`.
- Playwright's video has **no sound**. So also record what audio played and when: intercept the `/api/*` audio responses (or instrument `playBlob`) and save each clip with its start offset relative to the video start. Then mux: use `ffmpeg-static` (devDependency; there is no system ffmpeg) to place each clip at its offset over the video and write `out/polychronis-demo.mp4` (H.264 + AAC). `out/` is gitignored.
- Works against any running server: `BASE_URL` env (default `http://localhost:3000`). In `stub` mode the browser speaks via speechSynthesis, which cannot be captured: detect that (the step badges say stub) and print a clear warning that the video will be silent for those steps and should be re-recorded after B9 with `AI_MODE=cached`.
- `docs/VIDEO.md`: how to record (start the server in cached mode, run the command), how long it takes, where the file lands, and how to re-record one step.
Checks: 1) against `AI_MODE=stub npx next start` it produces a playable mp4 (ffprobe from ffmpeg-static shows a video stream, duration > 30 s) and prints the silent-steps warning; 2) the audio-offset muxing is verified with a fake: serve a known tone (e.g. generate a 1 s WAV) through a temporary local route or by routing `/api/tts` with Playwright's `page.route`, and show the mp4 has an audio stream with the tone at the expected offset; 3) build and lint pass. No `git commit`.

### B9 status (2026-12-04)

Recorded live into `public/cache/`: hook, Face-to-Voice (voice design + preview), both Hatch lines, aunt line, soil narration, reservation chime (8 of 16). Still missing: dialogue script + audio, verdicts, eulogy (need `ANTHROPIC_API_KEY`) and send-off music (key needs Music Generation permission). Re-run `npm run demo:record -- --record` once both are in; it skips what exists.
