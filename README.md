# Santa Blind

**Play it:** https://santa-blind.vercel.app

A party game in the browser. A host opens a room and shares the code. Each player secretly wishes for a gift (Phase 1). Every wish becomes an emoji gift in a shared pool, and each player guesses who wished for what by sending each gift to a player (Phase 2). One point per right guess. See [docs/PRD.md](docs/PRD.md) for the full product requirements.

## Status

- **Done (M1, lobby):** a landing page with just Join or Host; join by code, invite link or QR code (shown in the lobby), live player list with online dots, host starts the game (3+ players), room locks at start, host can remove players or close the room, sessions that survive phone locks, refreshes and reopened tabs.
- **Done (Phase 1, wish):** host picks a timer in the lobby (off, 1, 2, 3 or 5 minutes; 2 by default); each player privately writes a wish of up to 20 characters; drafts save as you type; Done shows ✅ to everyone; edit until the phase ends; the phase ends when everyone is done, when time runs out, or when the host ends it; drafts count and empty wishes become "🤐 (no wish)"; the timer freezes while the host is away.
- **Done (Phase 2, guess):** every wish becomes a gift in a shared pool (emoji from the gift matcher + the wish text); each player gets a copy without their own wish and gives each other player the gift they think that player wished for, using a menu per player, with an Available gifts list beside them (above them on phones); drafts save as you go; Done/Edit; ends when everyone is done, time runs out, or the host ends it; unplaced gifts are placed at random (🎲, never score).
- **Done (reveal and scores):** one player at a time (their wish and the gift each player sent them, ✅/❌/🎲); the host taps Next or Back; then the final page: the winner, and a table with a row per player and their wish, a column per player who sent gifts, and everyone's points; the host can Restart (same room and players, back to the lobby).
- **Next:** sharing results.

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
- `src/lib/game.ts`: in-game actions (timer settings, save wish, save picks, end phase, reveal step, restart)
- `src/lib/scoring.ts`: the scoring rule (one point per gift sent to the player who wished for it)
- `src/lib/gift-emoji/`: the gift → emoji matcher (`matchGift`), with curated synonyms in `synonyms.json`; `npm run gen:gift-emoji` regenerates its data from `scripts/gift_emoji.py`
- `src/lib/store/`: storage interface with Redis and in-memory versions
- `src/app/api/rooms/`: HTTP endpoints
- `src/app/page.tsx`, `src/app/room/[code]/page.tsx`: pages
- `src/components/`: client components (forms, live room screen); one file per phase in `src/components/room/`

Timer options, the default length, the wish and gift limits, the "no wish" text, the grace period and the gift matcher's settings (low-confidence message, threshold, fallback emoji) are all in `src/lib/config.ts`.
