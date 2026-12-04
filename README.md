# Santa Blind

A party game in the browser. A host opens a room and shares the code. Each player secretly wishes for a gift (Phase 1), then gives every other player an emoji gift (Phase 2). See [docs/PRD.md](docs/PRD.md) for the full product requirements.

## Status

- **Done (M1, lobby):** create a room, join by code or invite link, live player list with online dots, host starts the game (3+ players), room locks at start, host can remove players or close the room, sessions that survive phone locks, refreshes and reopened tabs.
- **Next (M2):** Phase 1 (wish) and Phase 2 (give), the optional 2:00 timer and auto-fill.
- **Waiting on:** the emoji gift catalog from the catalog branch (PRD section 7).

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. To try it with several players, use different browsers or private windows (each browser is one player).

```bash
npm test          # unit tests (lobby rules, session restore, concurrency)
npm run typecheck
npm run build
```

## Storage

Rooms and sessions live in Redis when these variables are set, and in memory otherwise:

| Variable | Set by |
|---|---|
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis from the Vercel Marketplace |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | A direct Upstash setup |

Memory is fine for local development, but **production needs Redis**: serverless instances don't share memory, so rooms would vanish between requests.

## How sessions work

Creating or joining a room sets an `httpOnly` cookie (`sb_session`) that maps to the player's seat. It lasts as long as the room (2 hours without activity). Any visit to the site with that cookie goes straight back to the player's room and current phase, so locking the phone, refreshing, or closing and reopening the tab all land the player where they were.

## Layout

- `src/lib/lobby.ts`: game rules for rooms (create, join, view, start, leave, remove)
- `src/lib/store/`: storage interface with Redis and in-memory versions
- `src/app/api/rooms/`: HTTP endpoints
- `src/app/page.tsx`, `src/app/room/[code]/page.tsx`: pages
- `src/components/`: client components (forms, live room screen)
