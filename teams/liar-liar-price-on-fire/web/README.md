# Liar Liar Price on Fire

A browser game where you haggle out loud with a 3D market vendor. You pick a market and an item, then push to talk (or type) to make offers and argue the price. The price moves on a trading-terminal chart, and you finish with Accept or Walk away. The receipt reveals the vendor's floor and lets you replay any turn.

No sign-in. Round history is kept in this browser (localStorage).

## Quickest demo path

1. Open the site and pick **Monastiraki Flea Market → Umbrella** (opening ask €30).
2. Hold **SPACE** (or the Hold to talk button) and say, or type in the box below it:
   *"That handle's scratched. I'll give you twelve."*
3. Kostas comes down to **€24**. The header shows **▼ €6.00 · 20.0% off start**.
4. Press **Accept €24.00**. The receipt shows Saved €6.00 / 20%, the revealed floor (€16) and your score.
5. Tap any point on the receipt chart to replay what you said, the voice and face cues, and his answer.

## Stack

- TanStack Start on Cloudflare Workers (`src/server.ts`, `wrangler.jsonc`), React 19 and Tailwind 4.
- three.js scene (`src/game/scene/*`), which loads on demand.
- The bargaining engine runs only on the server (`src/server/*`). A `RoundRoom` Durable Object holds each round, so the vendor's floor never reaches the browser before the receipt. Turns carry a turn id, so a retried request never applies a concession twice.
- API routes: `src/routes/api/round.ts` (start, turn, accept, walk), `speak.ts` (vendor voice), `transcribe.ts` (speech to text).
- Content is data. Markets, vendors, voices and items live in `src/game/catalog.ts`; add an entry there to add a market or item.

## Setup

```bash
cd web
bun install
rork checks --app web --json        # type check, lint, build, deploy to the dev preview
rork web publish web --json         # publish to https://bargain-io.rork.app
```

No keys are needed. AI calls go through Rork's AI gateway with the project's system key (`EXPO_PUBLIC_RORK_TOOLKIT_SECRET_KEY`, read only on the server).

## Provider options

Model ids are set in `src/server/` and can be changed in one place each:

- **Vendor dialogue:** `openai/gpt-6-luna-fast`. The model reads your offer and writes the vendor's line; the engine checks every number.
- **Vendor voice (TTS):** `elevenlabs/eleven-v4-turbo`, with one voice per vendor in `catalog.ts`.
- **Transcription (STT):** `elevenlabs/scribe-v2`.
- **Demo mode** (shown with a "Demo mode" badge) takes over when the AI services cannot be reached:
  - a rules-based vendor writes the replies;
  - the browser's own `speechSynthesis` speaks them;
  - Web Speech recognition transcribes, where the browser supports it;
  - typing always works.

## Privacy

- **Camera:** off by default. Frames go into MediaPipe Face Landmarker inside the browser. Only a label (Smiling / Raised eyebrows / Frowning / Neutral) goes with a turn.
- **Microphone:** pace, volume, pauses and tone are measured in the browser. The recording is uploaded only to be transcribed and is not stored. A notice appears before the mic is first used.

## Asset credits

- Vendors: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars and animations (MIT), converted with `scripts/assets/convert-avatars.cjs`.
- Props: [Poly Haven](https://polyhaven.com) models (CC0), fetched and compressed with `scripts/assets/fetch-props.cjs`.
- Market backdrops (`public/images/bg_*`) and item photos (`public/images/items/*`): AI-generated for this project.
- Face tracking: [MediaPipe Tasks Vision](https://developers.google.com/mediapipe) (Apache 2.0). The model and WASM load from Google's and jsDelivr's CDNs.
- Fonts: Archivo and IBM Plex Mono (SIL OFL).

## QA scripts

Playwright checks against a deployed URL (Chromium with fake media devices):

```bash
node scripts/dev/qa-flows.mjs <url> <screenshotDir> <hero|walk|markets|camera|denied|mic|voice|mobile|history>
FAKE_AUDIO=/path/to/line.wav node scripts/dev/qa-flows.mjs <url> <dir> voice   # spoken line through the fake mic
node scripts/dev/qa-smoke.mjs <url> <dir>
bun scripts/dev/engine-check.ts                                                 # engine rules without the network
```
