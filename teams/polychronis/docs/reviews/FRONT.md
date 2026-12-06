# Review: Frontend Merge (`fe4e0b2`)

**Diff reviewed:** `git diff c9df3de fe4e0b2`
**Build & runtime verification:**
- `npm run lint`: 0 errors, 1 warning (`astryx.config.mjs:1:1` `import/no-anonymous-default-export`).
- `npx next build --webpack`: passed (all routes compiled; static + dynamic routes built).
- `npx next start -p 3200` + `curl`: `/`, `/hatch`, `/match`, `/dispatch` all returned HTTP `200`.

---

## Part 1: Integration Map

| Frontend location | Current stub / fake / API call | Backend replacement on `main` | Shape / ID mismatches & notes |
| --- | --- | --- | --- |
| `components/stubs.ts:1-42` (`TODO(B1)`) | `COFFINS` (`c-trunk`, `c-gondola`, `c-olive`, `c-aegean`, `c-flatpack`), `COFFIN_TINT`, `SOIL` (`s-santorini`), `SOIL_LINES`, `STUB_VERDICT` | `data/index.ts:5-15` (`allItems`, `itemsBy`, `itemById`), `data/dispatch.ts:3-257` (`coffins`, `soils`), `/api/verdict` | **ID & shape mismatch:** stub IDs (`c-trunk`, `s-santorini`) do not exist in `data/dispatch.ts` (real IDs are kebab-case like `aegean-terrace`, `santorini-pumice`). Stub `SOIL.tags` only has 2 keys (`elegance`, `drama`) plus extra `notes`/`region` fields not on `Item`. |
| `components/DispatchLevel.tsx:11-18,79,133,143` | Imports `coffins, soils` from `data/dispatch.ts` (`line 11`), but slices `coffins.slice(0, 8)` (`line 16`), hardcodes `NOTES` (`line 18`), and imports `SOIL_LINES` from `components/stubs.ts:33-36` (`line 12, 143`) | `data/index.ts:7-11` (`itemsBy`), `lib/match/index.ts:17-31` (`topMatches`), `app/api/verdict/route.ts:41-69` (`POST /api/verdict`) | `SwipeDeck` shows a fixed slice instead of `topMatches(state.persona, coffins, 8)`. `Sommelier` narrates hardcoded `SOIL_LINES` instead of `/api/verdict`. |
| `components/CoffinCreator.tsx:62-73` | Generates synthetic `id: "custom-${finish.id}-${lining.id}-..."` | `data/index.ts:13-15` (`itemById`), `app/api/verdict/route.ts:48-49` | **ID mismatch:** synthetic `custom-*` IDs are not in `allItems`, so `/api/verdict` and `createToolBus(itemById)` (`showMatch` / `bookItem`) return `400 Unknown itemId` / `Error: Unknown item ...` for custom trunks. |
| `app/hatch/page.tsx:11-18,29` (`TODO(F4)`) | `personaFrom(seed)` deterministic FNV-1a hash from name + round; already calls `resemblance` (`lib/vision/resemblance.ts:3-20`) and `data/hatch.ts:1-19` | `lib/vision/persona.ts:19-41` (`personaFromLandmarks`) | Needs MediaPipe Face Landmarker output (`468` landmarks + blendshapes) passed to `personaFromLandmarks`. |
| `app/match/page.tsx:10-16,52-53` (`TODO(F4)`) | Hardcoded `GUESTS` array of 3 fixed `Persona`s and bounding boxes; already calls `auntScore`/`auntMinutes` (`lib/vision/aunt.ts:3-11`) and `data/match.ts:106-119` | `lib/vision/persona.ts:19-41` (`personaFromLandmarks`) | Needs MediaPipe Face Landmarker bounding boxes + landmarks from `<video>` / uploaded `<img>` fed into `personaFromLandmarks`. |
| `components/app-state.tsx:1-24` | React `useReducer(reduce, initialState)` | `lib/state/bus.ts:7-33` (`createToolBus`, `dispatchTool`), `lib/state/tools.ts:19-112` (`handleTool`) | Frontend does not wrap `createToolBus`, so `ElevenAgents` client tools cannot drive React state (`ceremony`, `respectMode`, `matchId`, `booked`, `cameraOpen`). |
| `components/PolychronisPanel.tsx:21-103` | UI component exists and is exported in `components/index.ts:5`, but is **not mounted** on any page | `app/api/agent-token/route.ts:5-31` (`GET /api/agent-token`), `lib/agent/tools.ts:18-75` (`clientTools`), `lib/agent/prompt.ts:1-7` | Needs to be mounted in `app/layout.tsx` (or pages), fetch `/api/agent-token`, and connect ElevenAgents client tools to `createToolBus`. |
| `components/voice.ts:5,48-67` (`TODO(B5)`) | Calls `POST /api/tts` with `{ text, respectMode }` | `app/api/tts/route.ts:5-21` | Request shape `{ text, respectMode }` matches `/api/tts`. However, in `stub` mode `/api/tts` returns `200` `audio/wav` (silent WAV), so `voice.ts` plays silence instead of falling back to `speechSynthesis`. |
| *(missing in frontend)* | No caller for `/api/verdict`, `/api/voice-design`, `/api/clone`, `/api/dialogue`, `/api/eulogy`, `/api/music`, `/api/sfx` | `app/api/verdict/route.ts`, `app/api/voice-design/route.ts`, `app/api/clone/route.ts`, `app/api/dialogue/route.ts`, `app/api/eulogy/route.ts`, `app/api/music/route.ts`, `app/api/sfx/route.ts` | Required for the 3-minute demo (`docs/PLAN.md:118-125`). Note `/api/clone` only accepts WAV (`audio/wav`) while browser `MediaRecorder` outputs `audio/webm` / `audio/ogg`. |

---

## Part 2: Findings

### Blocker
1. **Demo hero flows & `PolychronisPanel` not wired (`docs/PLAN.md:118-125`)**
   - `components/PolychronisPanel.tsx:21-103` is never rendered, and there is no UI calling `/api/voice-design` (Face-to-Voice, Aunt voice, Baby-at-30 voice), `/api/dialogue` (heckled best-man speech on `/match`), `/api/clone` + `/api/eulogy` + `/api/music` (cloned eulogy + send-off song on `/dispatch`), or `/api/verdict`.
   - **Suggested fix:** Mount `PolychronisPanel` wired to `/api/agent-token` + `createToolBus`, and add the missing stage/panel triggers for Face-to-Voice, Best Man Speech, and Clone + Eulogy + Send-off Music.

### Should-fix
1. **`components/voice.ts:53-55` — Stub `/api/tts` plays silent WAV instead of browser speech**
   - `POST /api/tts` returns `200 OK` with `content-type: audio/wav` and `x-ai-mode: stub` (a silent WAV). `voice.ts` only falls back to `speechSynthesis` on `!r.ok` or non-audio `content-type`, so stub mode is completely mute.
   - **Suggested fix:** Treat `r.headers.get("x-ai-mode") === "stub"` as a trigger for `fallback()` so offline/stub demos speak via `speechSynthesis`.
2. **`components/CoffinCreator.tsx:64` — Synthetic `custom-*` IDs break `itemById` / `/api/verdict` / `bookItem`**
   - **Suggested fix:** Either map custom configurations to a base catalog ID (e.g. from `data/dispatch.ts`) or allow `/api/verdict` / `bookItem` to accept custom items.
3. **`components/stubs.ts:1-42` & `components/DispatchLevel.tsx:12` — Leftover `stubs.ts` import**
   - `DispatchLevel.tsx:12` still imports `SOIL_LINES` from `components/stubs.ts` while `SOIL` already comes from `data/dispatch.ts`.
   - **Suggested fix:** Replace `SOIL_LINES` with `/api/verdict` (or move fallback copy out) and delete `components/stubs.ts` once `DispatchLevel` is wired.

### Nit
1. **`astryx.config.mjs:1:1` — Lint warning (`import/no-anonymous-default-export`)**
   - `npm run lint` reports 1 warning: `Assign object to a variable before exporting as module default`.
   - **Suggested fix:** `const config = { skills: { to: "skills" } }; export default config;`.
2. **`app/match/page.tsx:124` — Object URL not revoked**
   - `URL.createObjectURL(f)` is never revoked on photo replacement or unmount (unlike `components/PhotoSlot.tsx:17`).
   - **Suggested fix:** Add a `useEffect` cleanup calling `URL.revokeObjectURL(photo)`.
3. **`components/RespectSwitch.tsx:1-33` — Unused duplicate Respect Mode switch**
   - `components/header.tsx:26-43` renders its own Respect Mode switch directly, leaving `RespectSwitch.tsx` unused.
4. **`app/globals.css:7-44` — `oklch` palette tokens vs hex literals**
   - Pastel palette, cream background (`#FFF9F2` via `viewport.themeColor` and `--color-paper`), phone-first `max-w-[30rem]` layout (`app/layout.tsx:28`), Respect Mode joke suppression, and browser-only face handling all comply with `AGENTS.md`.
