# Review: Integration Batch (`I1`, `I2`, `I3`), `V2`, and `D2`

**Diff reviewed:** `git diff 2ae580a^1 4715f85`
**Lint & verification:**
- `npm run lint`: passed with 0 errors, 0 warnings (`astryx.config.mjs` warning resolved).
- `V2` `elegance` check (`npx tsx`): normal `0.505`, long `0.688`, wide `0.343` (all in `[0.15, 0.85]`, long > wide).
- Client secret scan (`grep`): zero occurrences of `ELEVENLABS_API_KEY` or `ANTHROPIC_API_KEY` in client folders.

---

## Per-task verdicts & checks

### I1: Polychronis panel and voice agent — **pass**
- `app/layout.tsx:33` mounts `<ConciergeDock />` on every page.
- `components/concierge/ConciergeDock.tsx:47-53,88-154`: fetches `GET /api/agent-token`; in `live` mode starts ElevenLabs WebRTC session with `dynamicVariables: { respect_mode: String(...) }` and registers every tool from `clientTools` (`lib/agent/tools.ts`) calling `dispatchTool(name, args)` (`line 39`); in `stub` mode falls back to keyword text router (`chatReply`) spoken via `speak()`.
- Tool events: `setCeremony` navigates via `router.push`, `openCamera` navigates to `/#face`, `playVerdict` speaks via `speak()`.
- `components/voice.ts:57-60`: `speak()` accepts optional `{ voiceId }` and falls back to `speechSynthesis` when `mode === "stub"` (closing `FRONT.md` should-fix 1).
- `astryx.config.mjs:1-7`: fixed `import/no-anonymous-default-export` lint warning.

### I2: Dispatch, the final vacation — **pass**
- `components/DispatchLevel.tsx:9-16,36,81-94`: uses `itemsBy("dispatch", "coffin")` and `topMatches(persona, COFFINS, 8)` (closing `FRONT.md` `stubs.ts` should-fix; `components/stubs.ts` deleted).
- `components/CoffinCreator.tsx:64-73`: maps custom trunk stats to the nearest real catalog coffin via `topMatches(..., itemsBy("dispatch", "coffin"), 1)` (closing `FRONT.md` `custom-*` ID should-fix).
- `components/dispatch/VerdictCard.tsx:19,55` & `Sommelier.tsx:9-44`: calls `api.verdict` for matched coffin and chosen soil, with spoken narration via `speak()`.
- `components/dispatch/BoardingPass.tsx:57,87,96`: renders `"Departure date: TBD (hopefully never)"`, dispatches `bookItem` for coffin and soil, and mounts `<SendOff />`.
- `components/dispatch/SendOff.tsx:16-134` & `VoiceSample.tsx:17,82-95`: 3-fact eulogy form → `api.eulogy`; opt-in `VoiceSample` requires explicit consent checkbox (`disabled={!consent || busy}`) before `MediaRecorder` + `api.clone(blob, durationMs)`; plays eulogy over `prepareMusic` (synthesizing a quiet Web Audio instrumental in stub mode). Respect Mode suppresses jokes, confetti, and uses calm music.

### I3: Face-to-Voice, Aunt Detector, best man speech, Hatch — **pass**
- `app/page.tsx:43` & `components/face/FaceStage.tsx`: Face-to-Voice (`#face`) runs `startCamera` / photo upload → MediaPipe `scanImage`/`scanVideoFrame` → `dispatchAction({ type: "setPersona", persona })` → `api.voiceDesign({ persona, purpose: "face" })` → `playVoice` (`speechSynthesis` fallback in stub). Responds to `openCamera` tool event (`lines 45-47,86-90`).
- `app/match/page.tsx:17-18` & `components/match/BestManSpeech.tsx`: Aunt Detector (`<FaceStage aunt />`) draws boxes, computes `auntScore` and `auntMinutes`, triggers `api.voiceDesign({ persona, purpose: "aunt" })` + `auntLines`; Best Man Speech calls `api.dialogueJson` + `api.dialogueAudio` with pitch-alternating `say()` fallback in stub mode.
- `app/hatch/page.tsx:45-90`: scans 3 photos (baby + 2 grandpas) via `scanImage` → `resemblance` → `grandpaVerdicts` + `api.voiceDesign({ persona: child, purpose: "baby30" })` + `babyAt30Lines`.
- Privacy: all images and landmarks stay in the browser (`FaceStage.tsx:224`); only `Persona` numbers are sent to `/api/voice-design`.

### V2: Vision fixes — **pass**
- `lib/vision/persona.ts:23-39`: smooth `atan`-based normalization over height/width, cheekbone, and jaw ratios; verified `normal=0.505`, `long=0.688`, `wide=0.343`.
- `lib/vision/browser.ts:48-72`: uses a single `FaceLandmarker` (`runningMode: "IMAGE"`) for both `scanImage` and `scanVideoFrame` (no double graph).
- `app/dev/vision/vision-demo.tsx` & `components/face/media.ts:8-13`: `loadPhoto` uses `HTMLImageElement.decode()` fallback for SVG/PNG/JPG/WebP.

### D2: `/demo` stage autopilot — **pass**
- `app/demo/page.tsx:4-11` (`robots: { index: false, follow: false }`), `components/demo/StageDemo.tsx`, `components/demo/run-step.ts`: lists `demoSteps`, runs each step via `lib/client/api.ts`, shows `live`/`cached`/`stub` badges, falls back to `speechSynthesis` in stub mode, plays eulogy over `startMusic` at `0.18` volume, and shares `RespectSwitch` with the global store.

---

## Findings

### Blocker
None.

### Should-fix
None.

### Nit
1. **`components/ConciergeDock.tsx:147` — Dispatch text fallback ignores `respectMode` phrasing**
   - `chatReply` uses the same calm phrasing for Dispatch regardless of `respectMode` (already respectful, just not differentiated).
2. **`components/dispatch/SendOff.tsx:31` — Style selector resets when `respect` toggles**
   - `select` uses `key={String(respect)}` which is clean, though switching `respectMode` back to `false` resets the chosen style to `"heartfelt"`.
3. **`components/RespectSwitch.tsx:1-33` — Kept for `/demo` (`StageDemo.tsx:4`)**
   - No longer unused (`D2` uses it); `header.tsx` still renders its own switch styling, which is fine.

---

## Summary

All 5 tasks (`I1`, `I2`, `I3`, `V2`, `D2`) pass: every step of the 3-minute demo in `docs/PLAN.md` now has a working offline/stub-capable UI path, `Respect Mode` removes jokes across all screens, face images and landmarks stay in the browser, voice cloning requires an explicit consent checkbox, ElevenLabs client tools route through `dispatchTool`, and no API keys reach the client.
