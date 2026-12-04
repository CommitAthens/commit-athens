# Record the backup demo video

Install dependencies with `npm install`. Then build and start the production server in cached mode:

```sh
npm run vision:assets
npx next build --webpack
AI_MODE=cached npx next start -p 3473
```

With the server running, record from another terminal:

```sh
BASE_URL=http://localhost:3473 npm run demo:video
```

`BASE_URL` defaults to `http://localhost:3000`. The recorder opens `/demo` in headless Chrome at a 390 × 844 phone viewport and writes `out/polychronis-demo.mp4` with H.264 video and AAC audio. Allow at least 35 seconds for a full recording, plus the time needed to play the cached clips and encode the MP4.

If a step falls back to browser speech in stub mode, the recorder lists the affected steps. That speech is silent in the MP4. Re-record with `AI_MODE=cached` once the B9 audio cache is populated.

To re-record one step as a standalone clip, pass its step ID. For example:

```sh
BASE_URL=http://localhost:3473 npm run demo:video -- --step dispatch
```

That writes `out/polychronis-demo-dispatch.mp4`. Available IDs are `hook`, `face-to-voice`, `hatch`, `match`, `dispatch`, `respect-mode`, and `close`.

On first use, the recorder downloads Playwright's video encoder if needed. If npm skipped the separate muxer's install script, run `node node_modules/ffmpeg-static/install.js`.
