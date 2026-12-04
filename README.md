# Santa Blind

A party game in the browser. A host opens a room and shares the code. Each player secretly wishes for a gift (Phase 1), then types a gift for every other player, which turns into an emoji (Phase 2). See [docs/PRD.md](docs/PRD.md) for the full product requirements.

## Status

- **Done (M1, lobby):** a landing page with just Join or Host; join by code, invite link or QR code (shown in the lobby), live player list with online dots, host starts the game (3+ players), room locks at start, host can remove players or close the room, sessions that survive phone locks, refreshes and reopened tabs.
- **Done (Phase 1, wish):** host picks a timer in the lobby (off, 1, 2, 3 or 5 minutes; 2 by default); each player privately writes a wish of up to 20 characters; drafts save as you type; Done shows ✅ to everyone; edit until the phase ends; the phase ends when everyone is done, when time runs out, or when the host ends it; drafts count and empty wishes become "🤐 (no wish)"; the timer freezes while the host is away.
- **Done (Phase 2, give):** each player types a gift (up to 20 characters) for every other player and sees the emoji it becomes as they type, with "Interesting choice of a gift, no guarantees" for weak matches; the server works out the emoji itself; drafts save as you type; a progress count; Done/Edit like wishes; the phase ends when everyone is done, when time runs out, or when the host ends it; missing gifts are picked at random (🎲 auto-picked).
- **Done (results):** everyone sees the same final page: points per giver (one per gift that matches the recipient's wish: same emoji or same wording, rules in `src/lib/results.ts`) and a table of every gift, rows = who received it with their wish, columns = who gave it. "Start a new game" frees the player for a new room.
- **Next:** a paced, one-player-at-a-time reveal; play again with the same group.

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
- `src/lib/results.ts`: end-of-game results and the scoring rule (when a gift counts as correct)
- `src/lib/game.ts`: in-game actions (timer settings, save wish, save gifts, end phase)
- `src/lib/gift-emoji/`: the gift → emoji matcher (`matchGift`), with curated synonyms in `synonyms.json`; `npm run gen:gift-emoji` regenerates its data from `scripts/gift_emoji.py`
- `src/lib/store/`: storage interface with Redis and in-memory versions
- `src/app/api/rooms/`: HTTP endpoints
- `src/app/page.tsx`, `src/app/room/[code]/page.tsx`: pages
- `src/components/`: client components (forms, live room screen); one file per phase in `src/components/room/`

Timer options, the default length, the wish and gift limits, the "no wish" text, the grace period and the gift matcher's settings (low-confidence message, threshold, fallback emoji) are all in `src/lib/config.ts`.
