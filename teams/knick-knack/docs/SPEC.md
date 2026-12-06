# ScanPlay — spec

Hackathon: Commit Athens. Team of 3. MVP in ~2 hours.

## Goal

Film a real object with your phone, see it appear as a 3D model on the laptop, then control it with your bare hand through the webcam and play a short mini game with it.

## Users

- The presenter (holds the phone, then plays with their hand in front of the laptop).
- Judges watching the laptop/projector screen.

## Core flow

1. Laptop opens the dashboard. It shows a QR code for a new session.
2. Phone scans the QR, opens `/capture?s=<id>`, taps "Record video" (or picks one from the gallery) and films the paper cup.
3. Phone shows a fake upload bar (~3 s). The video is never uploaded: the phone grabs 6 small stills from it (best effort, 6 s max, empty list if it fails) and sends only those.
4. Dashboard shows "Processing your object…" with fake stages (receiving video → frames → features → mesh → textures) and the frames for ~4 s, then loads the cached paper-cup scan whatever was filmed.
   The paper cup is hidden from the "…or pick an object" library until a scan finishes; it then stays there until the tab is closed (sessionStorage `scanplay:scanned`). Reloads never skip the QR.
5. Webcam hand tracking (one hand, no pinch needed): the object sits between your thumb and index tip and follows your hand; opening/closing thumb–index resizes it. No hand = object stays put. Model slowly auto-spins.
6. "Play" starts the mini game: a target ring appears; move the object into it and match its size; hold 1 s to score; next ring. 60 s round, score + end screen.

## Scope

In:

- QR pairing, phone capture page, frame upload, processing screen.
- Pre-made `.glb` of the power bank, loaded after processing (cached demo — say so if asked).
- Hand control (move + resize) with smoothing; mouse fallback (drag + wheel).
- Mini game with timer and score.

Out:

- Real video→3D reconstruction at demo time.
- Accounts, persistence, database, multiple objects, gesture rotation, mobile dashboard.

## Architecture decisions

- React + TypeScript + Vite + Tailwind: fast to build, team-familiar default.
- No separate backend: a Vite plugin adds `/api/*` routes to the dev server; one process, one port to tunnel.
- State in memory (Map of sessions): demo only, restart = reset is fine.
- Frames uploaded as base64 JSON: avoids multipart parsing deps; 6 small JPEGs.
- cloudflared quick tunnel for public HTTPS: phones reach the laptop even on wifi with client isolation; no account.
- Plain three.js (no react-three-fiber): one canvas, imperative control from the hand loop.
- MediaPipe Hand Landmarker in the browser: no API key, runs locally at ~30 fps.
- Shared contract `src/shared/objectState.ts`: hand tracking and mouse write `{x, y, scale}`; viewer and game read it. Lets the game be built before hands work.
- Demo screen unknown: layout must work from 1280×720 to 1920×1080.

## Data model

```ts
type SessionStatus = "waiting" | "processing" | "ready";
interface Session {
  id: string;
  status: SessionStatus;
  frames: string[];
  modelUrl: string | null;
  createdAt: number;
}
// objectState (screen-normalised): x, y in 0..1, scale 0.3..3
```

## API

- `POST /api/sessions` → `{ id }`
- `GET /api/sessions/:id` → `Session`
- `POST /api/sessions/:id/frames` body `{ frames: string[] }` (data URLs, max 8) → status `processing`, becomes `ready` after 4 s with `modelUrl: '/models/library/paper-cup.glb'`

## External services

- cloudflared (CLI, quick tunnel, no account).
- MediaPipe wasm + hand model served from `public/mediapipe/` (copied/downloaded by `scripts/setup-assets.mjs` on `npm install`); falls back to Google's CDN for the model.

## Risks

- Power bank scan looks bad → use a downloaded CC-licensed model as backup.
- Hand jitter → smoothing + generous target tolerance.
- Venue wifi → phone hotspot; screen recording of a working run as last resort.
- Camera permission blocked → mouse fallback keeps the game playable.

## Milestones

1. Skeleton + contracts (this setup).
2. Phone flow: QR → capture → upload → processing → model shown. (Person 1)
3. Viewer + hand tracking writing objectState, smoothing. (Person 2)
4. Mini game reading objectState, mouse first. (Person 3, after scanning the model)
5. Integrate, test on real phones, rehearse twice.

## End-to-end acceptance test

1. `npm run dev` and `npm run tunnel`; open the tunnel URL on the laptop.
2. Dashboard shows a QR code and "Waiting for phone".
3. Scan the QR with an iPhone and an Android; capture page opens.
4. Record ~10 s of the power bank; page says "Uploaded".
5. Dashboard shows 6 frames + "Processing…", then the 3D power bank within ~5 s.
6. Raise a hand: move it → object follows; open/close thumb–index → object resizes, without visible jitter.
7. Press Play: rings appear, filling one scores points, the timer ends at 0 and shows the score.
   Automated smoke (Playwright): create session via the dashboard, POST frames to the API, dashboard reaches "ready" and shows the viewer canvas.

## Voice lines

One ElevenLabs MP3, cut into `public/sounds/01..19.m4a` (script order). Played by `src/features/voice/voice.ts`, mouth lip-synced from loudness.

- 01–03 idle (no movement 7 s) · 04–07 ring scored · 08–10 ring not filled in 6 s · 11–13 shaken fast · 14–15 shrunk tiny · 16–18 game over · 19 hello when the object appears.
- Sound starts after the first click/tap/key (browser rule); earlier lines wait for it.

## My Room (unlocks)

- Each library object has an `unlockScore` (600–1600, `src/shared/library.ts`). Reaching it in one round while playing with that object unlocks it (toast during play, link on the end screen).
- Dashboard library cards show a small 🔓 Unlocked / 🔒 Score N line. A × on hover removes an object from the library after an inline warning (Cancel / Remove); it also leaves My Room. Saved in localStorage `scanplay:removed`; "Restore removed objects (n)" brings them back, and scanning brings the cup back.
- `/room`: 3D room built from Kenney Furniture Kit (CC0) by `scripts/blender/build-room.py` → `public/models/room.glb` (its old `spot_*` nodes are unused).
- Mouse only (no hand tracking). Pick an unlocked object, click any flat surface (floor, bed, shelves, desk) to drop it; a see-through preview follows the mouse. Click a placed object to select it: drag to move, mouse wheel or the Size slider to resize (40–300%), Turn buttons, Remove button or Delete key. Placed objects get blinking faces.
- Progress (unlocked + placements, `{pos, scale, rot}` per object) is kept in sessionStorage key `scanplay:room:v2`: it survives moving between pages in the tab, but a page refresh or closing the tab locks everything and empties the room. `/room?unlockall` unlocks everything for demos.
