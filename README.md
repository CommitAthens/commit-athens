# Hackathon App

Next.js + Supabase + Tailwind + shadcn/ui. Deploys on Vercel.

## Before the hackathon

1. Create a Supabase project at https://supabase.com/dashboard
2. Open Project Settings > API. Copy the Project URL and the publishable (anon) key.
3. Paste them into `.env.local`. Never use the secret (service_role) key here.
4. Optional: run `supabase/schema.sql` in the Supabase SQL Editor to get an example table.
5. Run `npm run dev` and open http://localhost:3000
6. Sign up, then confirm the email. The `/protected` page shows you are logged in.

## Deploy to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel, import the repo. Set Root Directory to `web` if the repo holds the parent folder.
3. Add the same 2 env vars in Vercel > Settings > Environment Variables.
4. In Supabase > Authentication > URL Configuration:
   - Site URL: the Vercel URL.
   - Redirect URLs: add `http://localhost:3000/**` and `https://<your-app>.vercel.app/**`.

## One Supabase project for local and prod

Local and prod use the same Supabase project, so they share the same keys, users and data.
Test sign-ups and test rows show up in prod too. Use clear test names, then delete them before the demo.

## Where things are

- `app/` pages. `app/protected/` needs login.
- `components/ui/` shadcn components. Add more: `npx shadcn@latest add <name>`
- `lib/supabase/client.ts` Supabase in browser components.
- `lib/supabase/server.ts` Supabase in server components and route handlers.
- `proxy.ts` keeps the login session fresh.
- Toasts: `import { toast } from "sonner"; toast("Saved")`

## The game: Escape the Cookie Banner

Every host page load makes a new room code. Only one host is active: a newer host closes the older one, and its phones show "This room is closed".

**It is a surprise.** The lobby looks like a calm live blog ("The Daily Scroll, live reading
session"). After START READING the article shows for 3.5 s, then the site turns evil and the
first banner slams in. Do not say "game" or "cookie" before the reveal.

The whole room controls one cursor with their phones. Goal: read one article in 3 minutes,
through 8 evil banners and a final boss. Built for a 3-4 minute demo: easy enough to laugh, not
to rage quit. Max 90 players (number 91 sees "room full").

- Big screen: open `/host` on the laptop. Players scan the QR code. The QR opens `/play?room=K7Q4`
  (random room code, kept in the host's sessionStorage, so a host reload keeps the room).
  A phone without a room code sees "Scan the QR code on the big screen".
- Phones: `/play` shows a joystick (move) and an A button (tap = vote to click).
- The cursor moves by the average of the joysticks that are pushed. A click happens when 25%
  of the players tap A within 1.5 s. With 1 to 4 players, one tap clicks. Taps older than the
  last click or level change are ignored. After a click wait 1.2 s; after a level change 1 s.
- Magnet: a click that misses but lands near a correct button (90 px) still hits it.
- A wrong click has no penalty: only a funny toast and a sound. A click on nothing is silent.
- Phone pop-up levels (banner 3 and 7) pause the game for 5 s: clock, cursor and clicks stop,
  the big screen shows "LOOK AT YOUR PHONE" with a countdown.
- START READING works only with SPACE or a real mouse click on the laptop.
- Phone hints never say "cookie" or "reject". The big screen shows the joke.

Host keys: SPACE start / play again, ESC lobby, D debug stats (off by default), M mute,
arrows + ENTER test without phones.

Extras:
- 9 levels. The last one is a boss (Lord Cookie, 3 HP, the weak spot moves after each hit, one pop-up at a time).
- No shield: every hit on the weak spot (150 px) does damage. Each hit gives a new boss line and the spot jumps a bit farther and faster.
- Boss pop-ups come every 6 s, max 1 at a time, and never repeat a text in one fight (10 different fake site pop-ups).
  3 more levels wait in `EXTRA_LEVELS` (each adds about 15 s).
- Sound effects and a narrator voice on the big screen (browser built-in, no files).
- Blame awards at the end (most helpful, biggest traitor, trigger happy, wrong-click champion,
  the ghost). Every phone also gets its own award.
- On banner 3 and banner 7, ALL phones get the same pop-up at the same time and the big screen
  pauses with "LOOK AT YOUR PHONE". The pop-up closes by itself after 5 s. Phones with a pop-up or troll
  open do not count for the cursor or the vote. Tapping its big button starts a short troll: a fake chat that "sends" messages, or a fake call (iPhone or Android
  look) with a voice. Nothing is really sent or called.

Phone test switches:
- `/play?test=popup` show a pop-up right away
- `/play?test=chat` or `/play?test=call` open a troll right away
- add `&os=ios` or `&os=android` to see the other call screen

Files:
- `app/host/page.tsx` game screen, cursor, votes, timer.
- `app/play/page.tsx` phone controller.
- `components/game/levels.tsx` the banners and the boss. Add, remove or reorder them in `LEVELS`.
- `components/game/news-page.tsx` the fake news site behind the banners.
- `components/game/phone-trolls.tsx` fake chat and fake call on the phone.
- `lib/game/sound.ts` sounds and narrator. `lib/game/awards.ts` blame awards.
- `lib/game/room.ts` settings: game length, penalty, cursor speed, message limits.

Free plan: phones send `state` with the Realtime REST send (`httpSend`), one HTTP call per
message, and do not join the input channel. A tap rides on the next state message, so a phone
sends at most once per `sendIntervalFor` (90 players = every 2.25 s, about 40 messages/second,
limit 100). Only the host listens on the input channel. The host sends `info` at most once per
max(1 s, players x 25 ms) except on a new level. The debug panel (D) shows the real number.
If a host channel breaks, it is rebuilt after 2 s and a red "reconnecting" badge shows.

Test with phones on any network: `cloudflared tunnel --url http://localhost:3000`
and open `/host` with the tunnel link, so the QR code uses it too.

Phone sounds: the controller plays small synth sounds (tap, correct, wrong, pop-up, pause, win, lose) from lib/game/phone-sound.ts.
A phone only plays sound after the first tap, and the speaker icon in the phone header mutes it (saved in sessionStorage).
