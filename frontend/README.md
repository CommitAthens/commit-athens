# frontend

React app (Vite + TypeScript), run with bun.

```sh
bun install
bun dev
```

The app talks to the backend only through `src/api`. For now that is a mock (`src/api/mock.ts`).

Pictures are meme templates from Imgflip and work with no setup. To get meme GIFs from Giphy instead, copy `.env.example` to `.env.local`, set `VITE_GIPHY_API_KEY` (free key from https://developers.giphy.com) and restart `bun dev`.
