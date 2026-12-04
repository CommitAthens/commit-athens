# Polychronis

A voice concierge for every ceremony of your life: baptisms (Hatch), weddings (Match) and send-offs (Dispatch). You talk to Polychronis, he looks at your face, and he plans the ceremony out loud with a cast of AI voices.

New collaborator? Start with [`docs/ONBOARDING.md`](docs/ONBOARDING.md). Then read `docs/PLAN.md`, `AGENTS.md`, `docs/TASKS.md` and `docs/WORKFLOW.md`.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

With no keys, every AI call answers in **stub** mode: deterministic fake verdicts, silent audio that the browser speaks aloud instead, and a text chat in place of the voice agent. The whole app works offline this way.

Production build: `npm run build && npm start`. On npm 11+, install scripts need approval; `ffmpeg-static` (for the backup video) is pre-approved in `package.json`. The build uses webpack (`next build --webpack`) because Turbopack's PostCSS workers fail inside sandboxes. `prebuild`/`predev` copy the MediaPipe WASM runtime from `node_modules` into `public/models/wasm/` (not committed).

## Go live

1. `cp .env.example .env.local` (git-ignored) and fill in:
   - `ELEVENLABS_API_KEY`: ElevenLabs → Developers → API Keys. The key needs these permissions: Text to Speech, Voices (read and write), Voice Generation, Sound Effects, **Music Generation**, ElevenLabs Agents, User (read).
   - `ELEVENLABS_VOICE_ID` (Polychronis) and optionally `ELEVENLABS_VOICE_BESTMAN`, `_AUNT`, `_UNCLE` for the best man speech. Any voice ID from the ElevenLabs Voices page works.
   - `ANTHROPIC_API_KEY`: writes the verdicts, eulogies and speech scripts. Without it those stay in stub mode while ElevenLabs still voices them.
2. `npm run agent:setup` creates the ElevenLabs voice agent; put the printed id in `ELEVENLABS_AGENT_ID`. Without it the Polychronis panel takes typed messages.
3. Set `AI_MODE=live` and restart. Each call falls back to cached, then stub, if a provider fails. The `x-ai-mode` response header says which one answered.

## Record the demo for offline use

```bash
npm run build && AI_MODE=live npm start              # terminal 1
npm run demo:record                                  # dry run: lists all 16 calls
npm run demo:record -- --record                      # records into public/cache/ (skips files it already has)
```

Re-run `--record` if a call fails (ElevenLabs sometimes refuses a burst); `--force` re-records everything. Commit `public/cache/`, then run the pitch with `AI_MODE=cached`. See `public/cache/README.md`.

## Backup video

```bash
npm run build && AI_MODE=cached npm start            # terminal 1
BASE_URL=http://localhost:3000 npm run demo:video    # terminal 2 → out/polychronis-demo.mp4
```

It drives `/demo` at phone size in Chrome and lays the real audio over the screen recording. Steps still in stub mode come out silent (the script warns). Details in [`docs/VIDEO.md`](docs/VIDEO.md).

## Pages

| Path | What |
| --- | --- |
| `/` | Life map, Face-to-Voice |
| `/hatch` | Grandpa versus grandpa, the baby at 30 |
| `/match` | Aunt Detector, heckled best man speech |
| `/dispatch` | The final vacation: coffin match, soil sommelier, eulogy, checkout |
| `/demo` | Stage autopilot: one button per demo step (backup) |
| `/dev/vision` | Face scanner test page for developers |

Deploying or running the pitch offline: see [`docs/DEPLOY.md`](docs/DEPLOY.md).

## API routes

`/api/verdict`, `/api/tts`, `/api/sfx`, `/api/music`, `/api/voice-design`, `/api/clone` (opt-in, needs consent), `/api/dialogue`, `/api/eulogy`, `/api/agent-token`. Every response says which source answered in the `x-ai-mode` header (`live`, `cached` or `stub`).

## Privacy

Face processing runs in the browser (MediaPipe); no image or landmark leaves the device. Voice cloning is opt-in, only of your own voice, and the sample goes to ElevenLabs only. Respect Mode turns every joke off, in text and voice.
