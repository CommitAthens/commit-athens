# Deploying Polychronis

## Vercel

1. Import the GitHub repo. Framework: Next.js. Keep the defaults, but set the **build command** to `npm run build`. That script runs `prebuild`, which copies the MediaPipe WASM runtime into `public/models/wasm/` (it isn't committed), then `next build --webpack`.
2. Add the environment variables from `.env.example`:
   - `AI_MODE`: `cached` for the pitch (recorded audio and verdicts, no API calls), `live` to talk to Claude and ElevenLabs, `stub` for a keyless demo.
   - For `live`: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_TTS_MODEL`, `ELEVENLABS_AGENT_ID` (from `npm run agent:setup`), and optionally `ELEVENLABS_VOICE_BESTMAN`, `_AUNT`, `_UNCLE`, `ELEVENLABS_AGENT_TTS_MODEL`.
   - Keys are only read on the server; none reach the browser.
3. Deploy. `public/models` is about 26 MB (face model plus WASM), well within Vercel's limits, and is served as static files.

Camera and microphone need HTTPS, which Vercel provides. On a phone, open the site and use "Add to Home Screen": the app installs as a standalone PWA (`app/manifest.ts`, icons in `public/icons/`).

## The pitch, fully offline on a laptop

1. Record the demo once with keys (see the README, "Record the demo for offline use") and commit `public/cache/`.
2. Build and start in cached mode:
   ```bash
   npm run build
   AI_MODE=cached npm start      # http://localhost:3000
   ```
3. Open the app once while online so the service worker caches the app shell, the face model and the recorded audio, then turn Wi-Fi off. The server keeps running locally; every AI call answers from `public/cache/`, and anything missing falls back to stub (the browser speaks the line).
4. `/demo` is the backup: one button per demo step, with a badge showing whether each answer came from live, cached or stub. Before going on stage, every badge should say **cached**.

## Service worker

`public/sw.js` registers in production only. It caches the app shell, `/_next/static/`, `/images/`, `/models/`, `/icons/` and `/cache/` (cache-first), fetches pages network-first with an offline fallback, and never caches `/api/` calls. Bump the cache version in `sw.js` when the cached assets change. To reset it, use Chrome DevTools > Application > Service Workers > Unregister, then clear Cache Storage.
