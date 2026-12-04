# ScanPlay

Film an object with your phone → it appears in 3D on the laptop → move and resize it with your bare hand → play a ring-fitting mini game.
Spec: [docs/SPEC.md](docs/SPEC.md).

## Run it

```bash
npm install          # also copies MediaPipe assets into public/mediapipe
npm run dev          # http://localhost:5173
npm run tunnel       # in a second terminal: prints https://<random>.trycloudflare.com
```

Open the **trycloudflare.com** link on the laptop (not localhost) so the QR code works for phones.

## How it fits together

- **Phone** `/capture?s=<id>`: records a video, extracts 6 frames, `POST /api/sessions/:id/frames`.
- **Dashboard** `/`: QR → "Reconstructing…" (4 s) → 3D viewer + hand tracking + game.
- **3D model is cached**: `public/models/powerbank.glb`. Until it exists you see a grey placeholder box.
- **Shared contract** `src/shared/objectState.ts`: hands/mouse write `{x, y, scale}`, viewer/game read it.
  Mouse works too: drag = move, scroll = resize.

## Who owns what

| Person | Files                                                               |
| ------ | ------------------------------------------------------------------- |
| 1      | `src/pages/*`, `server/*` (QR, phone page, upload, processing)      |
| 2      | `src/features/viewer/*`, `src/features/hands/*` (3D, hand tracking) |
| 3      | `public/models/powerbank.glb`, then `src/features/game/*`           |

## Checks

- `npm run check:fast`: types + lint (seconds)
- `npm run check`: + unit tests + build
- `npm run e2e`: Playwright smoke test of the whole flow

## Tuning knobs

- Gesture: `SPREAD_CLOSED` / `SPREAD_OPEN` in `src/features/hands/gesture.ts`
- Smoothing: `ALPHA_POS` / `ALPHA_SCALE` in `src/features/hands/useHandControl.ts`
- Game: `ROUND_SECONDS`, tolerances in `src/features/game/logic.ts`
