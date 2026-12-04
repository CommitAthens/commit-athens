# Escape the Cookie Banner

**One shared cursor. Up to 90 phones. Zero privacy.**
A live game for a whole room, built for a hackathon with the theme "build the most ridiculous thing".

![Lord Cookie, Keeper of Consent, the final boss](docs/screenshots/final-boss.png)

## How it works

1. **Scan.** The big screen shows a calm live blog called *The Daily Scroll*. Everyone scans the QR code and their phone becomes a controller.
2. **Read.** The room starts reading one article together. Nothing bad happens. Yet.
3. **Surprise.** After a few seconds the site turns evil. Cookie banners and pop-ups slam in and block the article.
4. **Play together.** All phones steer ONE cursor with a joystick. Tap **A** to vote for a click. A click happens when 25% of the room taps within 1.5 seconds.
5. **Boss.** After 8 banners, Lord Cookie, Keeper of Consent, appears. Hit his weak spot 3 times. The "reject" button keeps moving.
6. **Awards.** The game ends with blame awards: Most helpful, Biggest traitor, and more. Every phone gets its own award.

You have 3 minutes to read one article.

| Lobby (big screen) | Phone (fake call prank) |
| --- | --- |
| ![The Daily Scroll lobby with QR code](docs/screenshots/lobby.png) | ![Fake iPhone call from Lord Cookie](docs/screenshots/phone.png) |

## Features

- One shared cursor, moved by the average of all joysticks.
- Up to 90 players. Player 91 sees "room full".
- A magnet helps: a click that lands within 90 px of the right button still hits it.
- 9 banners in 3 minutes, ending with a final boss (3 hits).
- Shared phone pop-ups pause the game for 5 seconds ("Look at your phone").
- Phone pranks: a fake chat and a fake phone call (iOS or Android look). A voice says "Hello? Can you hear me?". Nothing is really sent or called.
- A narrator voice and synth sounds on the big screen and on the phones. No sound files.
- Wrong clicks have no penalty. You only get a funny toast.
- Random room code for each host load. Only one host is active at a time.
- Blame awards at the end.

## The levels

| # | Level | The joke |
| --- | --- | --- |
| 1 | The cookie wall | "Accept all" is huge. "Reject" is tiny. Wrong clicks tell you how many partners know your shoe size. |
| 2 | Location request | Say no. The buttons swap. |
| 3 | The ad blocker guilt trip | Wait for the X, then close it. Turning the blocker off loads 40 ads. (Phone pop-up) |
| 4 | Scrolly the chatbot | The helper follows you. Every answer is "Let me transfer you". |
| 5 | The captcha | Prove you are human. The checkbox runs away. |
| 6 | The paywall | Read the small print. Every plan charges your card. |
| 7 | Rate us | Only one answer is right. Other stars get you a survey. (Phone pop-up) |
| 8 | The cookies are back | Same trick again. Accepting means the cookies are in charge. |
| 9 | Final boss: Lord Cookie | Three "accept" buttons, one moving "reject", and pop-ups from fake sites. |

The shared phone pop-ups fire on levels 3 and 7 (see `PHONE_POPUP_LEVELS` in `lib/game/room.ts`).

## Tech stack

- Next.js 16, React 19, TypeScript
- Tailwind CSS and shadcn/ui
- Supabase Realtime Broadcast
- Deploys on Vercel

### Architecture

- **The host screen (`/host`) runs the game loop.** It owns the cursor, the votes, the timer and the levels.
- **Phones (`/play`) only send input:** joystick direction and tap count. A tap rides on the next state message.
- **Realtime channels include the room code.** The channel names are `cookie-room-input-<code>` and `cookie-room-events-<code>`, so two rooms never mix. A shared control channel makes sure only one host is active.
- **Message budget.** The free Supabase plan allows 100 messages per second. Phones send over HTTP (`httpSend`) and do not join the input channel. Only the host listens. Each phone sends at most once per `max(150 ms, players x 25 ms)`. With 90 players that is every 2.25 s, about 40 messages per second in total.
- If a host channel breaks, it is rebuilt after 2 seconds and a red "reconnecting" badge shows.

## Run it locally

You need Node.js 20 or newer and a free [Supabase](https://supabase.com) project.

```bash
npm install
```

Create `.env.local` (copy `.env.example`) and add your own values. Use the publishable (anon) key. Never use the secret `service_role` key.

```bash
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

Then start the dev server:

```bash
npm run dev
```

1. Open `http://localhost:3000/host` on the laptop. This is the big screen.
2. Phones on the same network scan the QR code. It opens `/play?room=<code>`.
3. Press SPACE (or click START READING) to begin.

A phone without a room code sees "Scan the QR code on the big screen".

### Test switches (phone)

- `/play?test=popup` shows a pop-up right away.
- `/play?test=chat` or `/play?test=call` opens a prank right away.
- Add `&os=ios` or `&os=android` to see the other call screen.

### Host keys

| Key | Action |
| --- | --- |
| SPACE | Start, or play again |
| ESC | Back to the lobby |
| D | Show or hide debug stats (messages per second) |
| M | Mute |
| Arrows + ENTER | Test without phones (move and click) |

## Run a demo on any network

Phones on mobile data cannot reach `localhost`. Use a production build and a tunnel.

```bash
npm run build
npm run start -- -H 0.0.0.0
```

In a second terminal:

```bash
cloudflared tunnel --url http://localhost:3000
```

Open `/host` with the tunnel link, so the QR code uses it too.

Tips:

- Keep the host tab in front. Browsers slow down hidden tabs.
- A host refresh makes a new room code. Scan the new QR code.
- Press D to check the real message rate before you go live.

## Deploy to Vercel

1. Push the repo to GitHub.
2. Import it in Vercel. If the repo holds a parent folder, set the Root Directory to `web`.
3. Add the two environment variables from `.env.local` in Settings > Environment Variables.
4. Deploy, then open `/host` on the production URL.

## Tweak the game

Key settings live in `lib/game/room.ts`:

| Constant | What it does | Default |
| --- | --- | --- |
| `GAME_SECONDS` | Game length | 180 |
| `CLICK_VOTE_SHARE` | Share of players that must tap for a click | 0.25 |
| `TAP_WINDOW_MS` | How long a tap counts as a vote | 1500 |
| `CURSOR_SPEED` | Cursor speed in pixels per second | 350 |
| `MAX_PLAYERS` | Room size | 90 |
| `PAUSE_MS` | Pause for a shared phone pop-up | 5000 |

The levels live in `components/game/levels.tsx`. Add, remove or reorder them in the `LEVELS` array. A few spare levels wait in `EXTRA_LEVELS`.

Other files: `app/host/page.tsx` (game screen), `app/play/page.tsx` (phone controller), `components/game/phone-pranks.tsx` (fake chat and call), `lib/game/sound.ts` (sounds and narrator), `lib/game/awards.ts` (blame awards).

## Credits

Built at [hackathon name] by Thanos Sarafoglou and Nick Delis.

This project is a parody of cookie banners. No real cookies were harmed, and no real consent was given.
