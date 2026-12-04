# Polychronis

A voice concierge for every ceremony of your life: baptisms (Hatch), weddings (Match) and send-offs (Dispatch). You talk to Polychronis, he looks at your face, and he plans the ceremony out loud with a cast of AI voices.

New collaborator? Start with [`docs/ONBOARDING.md`](docs/ONBOARDING.md). Then read `docs/PLAN.md`, `AGENTS.md`, `docs/TASKS.md` and `docs/WORKFLOW.md`.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

With no keys, every AI call answers in **stub** mode: deterministic fake verdicts, silent audio that the browser speaks aloud instead, and a text chat in place of the voice agent. The whole app works offline this way.

Production build: `npm run build && npm start`. The build uses webpack (`next build --webpack`) because Turbopack's PostCSS workers fail inside sandboxes. `prebuild`/`predev` copy the MediaPipe WASM runtime from `node_modules` into `public/models/wasm/` (not committed).

## Go live

1. `cp .env.example .env.local` and fill in `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` (and the optional per-speaker voices for the best man speech).
2. `npm run agent:setup` creates the ElevenLabs voice agent; put the printed id in `ELEVENLABS_AGENT_ID`.
3. Set `AI_MODE=live`. Each call falls back to cached, then stub, if a provider fails.

## Record the demo for offline use

```bash
AI_MODE=live npm run build && AI_MODE=live npm start   # in one terminal
npm run demo:record                                    # dry run: lists all 15 calls
npm run demo:record -- --record                        # records into public/cache/
```

Commit `public/cache/`, then run the pitch with `AI_MODE=cached`. See `public/cache/README.md`.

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
