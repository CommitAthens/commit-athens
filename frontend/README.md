# frontend

React app (Vite + TypeScript), run with bun.

```sh
bun install
bun dev
```

The app talks to the backend only through `src/api`. For now that is a mock (`src/api/mock.ts`).

Pictures are meme GIFs from Giphy. Copy `.env.example` to `.env.local` and set `VITE_GIPHY_API_KEY` (free key from https://developers.giphy.com), then restart `bun dev`.
