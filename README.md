# Santa Blind

A party game in the browser. A host opens a room and shares the code. Each player secretly wishes for a gift (Phase 1), then gives every other player an emoji gift (Phase 2). See [docs/PRD.md](docs/PRD.md) for the full product requirements.

## Status

- **Done (M1, lobby):** a landing page with just Join or Host; join by code, invite link or QR code (shown in the lobby), live player list with online dots, host starts the game (3+ players), room locks at start, host can remove players or close the room, sessions that survive phone locks, refreshes and reopened tabs.
- **Done (Phase 1, wish):** host picks a timer in the lobby (off, 1, 2, 3 or 5 minutes; 2 by default); each player privately writes a wish of up to 20 characters; drafts save as you type; Done shows ✅ to everyone; edit until the phase ends; the phase ends when everyone is done, when time runs out, or when the host ends it; drafts count and empty wishes become "🤐 (no wish)"; the timer freezes while the host is away.
- **Next (Phase 2, give):** giving emoji gifts to each other player. After Phase 1, players currently see a holding screen with their locked-in wish.
- **In progress elsewhere:** the gift → emoji matcher (separate session/branch).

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

A custom prefix from the Marketplace (for example `STORAGE_KV_REST_API_URL`) is picked up too. Memory is fine for local development, but **production needs Redis**: serverless instances don't share memory, so rooms would vanish between requests.

**Check a deployment:** open `/api/health`. It returns `"store": "redis"` and `"reachable": true` when everything is wired up, and status 503 with a warning if production is running on memory or Redis can't be reached. It never shows secrets.

**Run the tests against Redis:** set `SB_TEST_REDIS_URL` (and `SB_TEST_REDIS_TOKEN`) to an Upstash REST endpoint and run `npm test`; the lobby suite then runs against both memory and Redis. Use a throwaway database: tests leave short-lived `sb:*` keys behind.

## How sessions work

Creating or joining a room sets an `httpOnly` cookie (`sb_session`) that maps to the player's seat. It lasts as long as the room (2 hours without activity). Any visit to the site with that cookie goes straight back to the player's room and current phase, so locking the phone, refreshing, or closing and reopening the tab all land the player where they were.

## Layout

- `src/lib/lobby.ts`: room rules (create, join, view, start, leave, remove)
- `src/lib/phases.ts`: clock-driven phase rules (timer, pause while the host is away, auto-fill)
- `src/lib/game.ts`: in-game actions (timer settings, save wish, end phase)
- `src/lib/store/`: storage interface with Redis and in-memory versions
- `src/app/api/rooms/`: HTTP endpoints
- `src/app/page.tsx`, `src/app/room/[code]/page.tsx`: pages
- `src/components/`: client components (forms, live room screen); one file per phase in `src/components/room/`

Timer options, the default length, the wish limit, the "no wish" text and the grace period are all in `src/lib/config.ts`.
