# Liar Liar Price on Fire: how the backend works

A briefing for building a presentation. Liar Liar Price on Fire is a browser game where you haggle out loud with a 3D market vendor. Live at https://bargain-io.rork.app.

---

## 1. The big picture in one paragraph

The whole game runs as **one Cloudflare Worker**. It serves the web pages and answers three small API endpoints. Every round of bargaining lives in its own **Durable Object**: a tiny, single-threaded mini-server with its own storage. It holds the real price, the vendor's patience and his **secret lowest price**. A **rules engine** in plain TypeScript decides every number. A **language model** is used for only two things: understanding what the player meant, and writing what the vendor says back. **ElevenLabs** models (reached through Rork's AI gateway) turn the player's voice into text and the vendor's words into speech. The camera and voice-tone analysis run **entirely in the browser**.

**Key idea for the deck:** *"The AI talks, the engine decides."*

---

## 2. Architecture

```mermaid
flowchart TD
  P[Player's browser] -->|"POST /api/round (words + voice cues)"| W[Cloudflare Worker]
  P -->|"POST /api/transcribe (audio clip)"| W
  P -->|"POST /api/speak (line number)"| W
  W --> DO[RoundRoom Durable Object - one per round]
  DO --> E[Rules engine: prices, patience, score]
  DO --> N[Rules parser: numbers, intent, arguments]
  DO -->|dialogue| G[Rork AI Gateway]
  W -->|speech-to-text / text-to-speech| G
  G --> LLM[openai/gpt-6-luna-fast]
  G --> TTS[elevenlabs/eleven-v4-turbo]
  G --> STT[elevenlabs/scribe-v2]
```

**The stack**

- **Frontend:** React 19 and TanStack Start (pages are rendered on the server first), Tailwind CSS, and three.js for the 3D stall.
- **Hosting:** Cloudflare Workers, the same deploy for pages and API.
- **State:** Cloudflare Durable Objects with SQLite-backed storage, one object per round.
- **AI:** Rork's AI gateway, a proxy in front of the Vercel AI Gateway. The secret key exists only on the server.
- **In the browser:** the Web Audio API for voice measurements, MediaRecorder for push-to-talk, and MediaPipe Face Landmarker for expressions.
- **No database of users, no login.** Finished rounds are saved in the player's own browser (localStorage).

---

## 3. The three API endpoints

### `POST /api/round`: the whole game

There is one endpoint with five actions, and every request is validated with zod.

- `start`: `{ roundId, itemId }` creates the round and returns the vendor's opening line and price.
- `turn`: `{ roundId, turnId, text, cues }` is one thing the player said, plus how they said it.
- `accept`: `{ roundId, actionId }` takes the current price.
- `walk`: `{ roundId, actionId }` starts to leave. The vendor calls you back once with a last offer.
- `state`: `{ roundId }` re-reads the round, for example after a reconnect.

The browser generates the IDs (UUIDs). The `cues` object is small labels only, for example:

```json
{ "source": "voice", "pace": "steady", "volume": "normal", "tone": "firm",
  "laugh": false, "longPause": false, "mood": "relaxed", "expression": "smiling" }
```

The response is the **public** round: current price, patience (0–5), every turn so far, and the receipt once it's over. **It never contains the vendor's floor price until the round ends.**

### `POST /api/transcribe`: voice to text

- **Request body:** the raw audio clip (webm/opus in Chrome, mp4 in Safari), at most 2 MB and about 20 seconds.
- **Headers:** `x-round-id` and `x-clip-id`.
- **Response:** the text plus per-word timings: `{ text, words: [{ text, start, end }], duration }`.
- **Storage:** the audio is passed straight to the model and **never stored**.
- **Abuse limit:** only works for a live round, and at most 45 clips per round.

### `POST /api/speak`: the vendor's voice

- **Request body:** `{ roundId, index }`. Note: **not text**. It speaks only a line the round already contains, so nobody can use it as a free text-to-speech service.
- **Response:** an MP3 file (`audio/mpeg`).
- **Abuse limit:** each line can be voiced at most 3 times (for the replay button).

---

## 4. What happens in one turn (the core loop)

Example: the player says *"That handle's scratched. I'll give you twelve."* to Kostas, who is asking €30 for an umbrella.

1. **The browser records** while SPACE is held. At the same time, it measures loudness 30+ times per second.
2. **Transcribe:** the clip goes to `/api/transcribe` and comes back as text with word timings.
3. **Voice cues (in the browser):** pace (words per second), volume (average loudness in dB), long pauses, laughter (short sound bursts or "haha"), filler words ("um", "uh"). These become the labels Pace · Volume · Tone and, only when several agree, "Sounds tense / relaxed · estimate".
4. **Send the turn:** the text and the cue labels go to `/api/round` with a fresh `turnId`.
5. **Inside the Durable Object:**
   1. **The rules parser** reads the sentence. It finds the number 12, even as words like "twelve" or "six fifty", and quantities ("two for forty"). It recognises arguments with patterns: *flaw*, *competitor*, *cash*, *budget*, *walk threat*, *compliment*, *final offer*.
   2. **Dry run:** the engine runs once on a copy, to know the vendor's likely mood ("willing to give a little").
   3. **The language model** gets the vendor's persona, the item's real flaws, the last 3 exchanges, how the player sounded, and that mood. It returns JSON: its reading of the sentence **plus three candidate lines**, one each for "lower the price", "hold" and "accept". It must write `{price}` instead of any number.
   4. **Merge:** the model's reading counts **only where the parser can confirm it**. An amount is accepted only if that number was actually said.
   5. **The engine applies the turn for real** and decides the new price.
   6. **Pick the line:** the engine's decision (concede, hold, accept…) chooses which of the model's three lines is used. The real price is then inserted. If the line has any digit or number word in it, it's rejected and a hand-written fallback line is used.
   7. **Save** the new state and return it.
6. **The browser** moves the price on the chart, then calls `/api/speak`. It plays the MP3 and animates the vendor's mouth from the audio.

The result: €30 → **€24**, shown as "▼ €6.00 · 20.0% off start".

---

## 5. The bargaining engine (the "game brain")

This is pure TypeScript functions with no AI. Each item has a **public** half (name, photo, opening price) and a **private** half that lives only on the server.

**The umbrella's private settings:**

- **Floor (lowest price):** €16
- **Patience:** 6
- **Base concession:** 30% of the remaining gap, shrinking by ×0.7 each time he gives in
- **Lowball line:** an offer under 30% of the opening price insults him
- **Walk-away:** gives up 45% of the gap once when you leave
- **Real flaws:** "scratch | handle | scuff | worn". Mentioning one works; inventing a flaw costs patience.
- **Argument values:** flaw +13%, walk threat +8%, competitor +6%, cash +4%, budget +4%, compliment +3%

**How the €24 is calculated:**

- gap = asking price − floor = 30 − 16 = **14**
- concession share = 30% (a fresh offer) + 13% (a real flaw) = **43%**
- drop = 14 × 0.43 ≈ **€6**, so the new price is **€24**

**Other rules:**

- Repeating the same offer with nothing new costs patience. At 0 patience he states a final price.
- After a final price, pushing twice more makes him end the round with no deal.
- Each argument counts only once per round.
- Buying several gives a bundle discount, but never below a bundle floor.
- **Delivery is only a nudge:**
  - **What it changes:** patience, by at most ±2 for the whole round.
  - **Laughing or hesitating:** a "final offer" that comes with a laugh or a hesitant pause gets **teased** instead of respected.
  - **Sounding firm:** a firm "final offer" earns a slightly bigger concession (+8% instead of +4%).
  - **Smiling:** a smile or a relaxed voice warms him once.
  - **What it never changes:** the price rules themselves.

**The score:** `100 × (opening − deal) / (opening − floor)`. €24 on the umbrella gives 100 × 6/14 = **43, grade C**. The receipt then reveals the €16 floor and the **€8 left on the table**.

---

## 6. Why a Durable Object per round?

- **One source of truth:** the price lives in one place on the server. The browser can't edit it.
- **Secret stays secret:** the floor price is in server memory and storage, never in a response until the receipt.
- **No double discounts:** turns are processed one at a time, in order. Every turn has an ID; if the browser retries after a network error, the same ID returns the same result and **the vendor never concedes twice**.
- **Self-cleaning:** each round sets an alarm and deletes itself after 24 hours.
- **Scales automatically:** a thousand players means a thousand independent little objects, with no shared database to bottleneck.

---

## 7. The AI layer and its guard rails

All calls go through one server function (`src/server/ai.ts`):

- **Endpoint:** Rork's gateway at `/v2/vercel/...`, OpenAI-compatible for chat and the AI SDK format for speech and transcription.
- **Secret key:** read only on the server.
- **Timeouts:** 7 s for dialogue, 12 s for speech, 15 s for transcription.
- **Retries:** at most 2, and only on rate limits (429) or server errors (5xx), respecting `Retry-After`.
- **Idempotency key:** for example `roundId:turnId`, so a retry is billed once.

**The rules that keep the AI from breaking the game:**

1. **The model never sets a price.** It writes `{price}`, and the engine fills in the number.
2. **Lines with numbers are thrown away.** Any digit, number word or currency sign means a fallback line is used.
3. **The model's reading must match what was said.** It can't invent an offer amount.
4. **The model is told the item's real flaws**, so the vendor reacts correctly to true and invented complaints.

**Graceful degradation ("Demo mode", clearly labelled in the UI):**

- **AI dialogue down:** a bank of hand-written lines per vendor personality, in four styles: wry, warm host, fast talker, relaxed.
- **Speech down:** the browser's built-in voice (`speechSynthesis`).
- **Transcription down:** the browser's built-in speech recognition, where supported.
- **Mic denied or broken:** typing always works and runs through the exact same engine.

---

## 8. What runs in the browser (privacy by design)

- **Facecam (off by default):** Google's MediaPipe Face Landmarker runs locally and gives about 50 facial "blendshape" scores (smile, brow raise, frown…). The game turns them into one label: Smiling / Raised eyebrows / Frowning / Neutral. **No camera image ever leaves the device**; only that one word is sent with a turn.
- **Voice measurements:** loudness, pace, pauses and laughter are computed locally from the microphone signal. **The recording is uploaded only to be transcribed and is not stored.** A notice explains this before the mic is first used.
- **Lip-sync:** the speech service returns audio without mouth timings. The browser turns the line's letters into a sequence of mouth shapes (visemes), spreads them over the parts of the audio that have sound, and scales mouth opening by live loudness. This is an approximation, built so real timings can be plugged in later.
- **History:** finished rounds are kept in localStorage, on the player's device only.

---

## 9. Content is data

Markets, vendors and items are plain data files:

- `src/game/catalog.ts` (public): 4 markets × 3 items.
  - Monastiraki, Athens (Kostas)
  - Grand Bazaar, Istanbul (Mehmet)
  - Raohe Night Market, Taipei (Ah-Wei)
  - Waterfront Market, Lisbon (Rui)
- `src/server/private.ts` (server only): floors, patience, personalities and voices.

Adding a market or item means adding entries there. The game loop doesn't change.

---

## 10. Numbers worth a slide

- **3** API endpoints, **1** Worker, **1** Durable Object per round
- **3** AI models: dialogue, speech-to-text, text-to-speech
- **4** markets, **12** items, **4** vendor personalities and voices
- About **2.3 s** to generate a vendor voice line
- **0** accounts, **0** camera images uploaded, **0** prices decided by the AI

---

## Suggested slide outline

1. **Title:** Liar Liar Price on Fire, haggle out loud with a 3D market vendor
2. **The problem / idea:** practise negotiating in a game that listens to *how* you talk
3. **Demo:** the umbrella, €30 → €24 with one sentence
4. **Architecture:** the diagram in section 2
5. **One turn, step by step:** section 4
6. **"The AI talks, the engine decides":** sections 5 and 7
7. **Reading the player:** voice cues and facecam, all on the device (section 8)
8. **Reliability:** Durable Objects, idempotent turns, demo-mode fallbacks (sections 6 and 7)
9. **Privacy:** what leaves the browser and what never does
10. **What's next:** leaderboards, more vendors per market, true lip-sync timings
