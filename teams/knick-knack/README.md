# ScanPlay

Film an object with your phone → it appears in 3D on the laptop → move and resize it with your bare hand → play a ring-fitting mini game.
Spec: [docs/SPEC.md](docs/SPEC.md).

## Run it

```bash
npm install          # also copies MediaPipe assets into public/mediapipe
npm run dev          # http://localhost:5173
npm run tunnel       # in a second terminal: prints https://<random>.trycloudflare.com
```

Open **http://localhost:5173** on the laptop. The QR code points phones at the tunnel automatically (refresh the page after starting the tunnel).

## How it fits together

- **Phone** `/capture?s=<id>`: record or pick a video, fake upload bar, then it sends 6 stills from it to `POST /api/sessions/:id/frames`. The video is never uploaded; the laptop always shows the cached paper cup.
- **Dashboard** `/`: QR → "Reconstructing…" (4 s) → 3D viewer + hand tracking + game.
- **3D model is cached**: a QR scan shows `public/models/library/paper-cup.glb`, our Polycam scan rebuilt in Blender with `scripts/blender/cup-lathe.py`, then its texture cleaned with `scripts/blender/cup-clean-texture.py` (flat paper colours; logo and sticker kept from the scan).
- **Laptop on localhost, phone through the tunnel**: the QR automatically uses the `npm run tunnel` URL. Open `http://localhost:5173`, not the tunnel link.
- `/?demo` skips the QR step; **New scan** button goes back to the QR.
- **My Room** (`/room`): beat an object's score to unlock it, then place it anywhere in a 3D room with the mouse: drag, resize, turn, remove (Kenney Furniture Kit, CC0). `/room?unlockall` for demos.
- **Shared contract** `src/shared/objectState.ts`: hands/mouse write `{x, y, scale}`, viewer/game read it.
  Mouse works too: drag = move, scroll = resize.

## Who owns what

| Person | Files                                                               |
| ------ | ------------------------------------------------------------------- |
| 1      | `src/pages/*`, `server/*` (QR, phone page, upload, processing)      |
| 2      | `src/features/viewer/*`, `src/features/hands/*` (3D, hand tracking) |
| 3      | `public/models/library/*`, `src/features/game/*`                    |

## Checks

- `npm run check:fast`: types + lint (seconds)
- `npm run check`: + unit tests + build
- `npm run e2e`: Playwright smoke test of the whole flow

## Tuning knobs

- Gesture: `SPREAD_CLOSED` / `SPREAD_OPEN` in `src/features/hands/gesture.ts`
- Smoothing: `ALPHA_POS` / `ALPHA_SCALE` in `src/features/hands/useHandControl.ts`
- Game: `ROUND_SECONDS`, tolerances in `src/features/game/logic.ts`
