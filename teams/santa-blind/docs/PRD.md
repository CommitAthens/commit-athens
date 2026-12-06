# Santa Blind: Product Requirements (Draft v0.6)

> Status: draft for discussion. Anything marked **[ASSUMPTION]** is my reading of the brief and needs a yes/no. **[OPEN]** marks a decision the team still has to make. Phase 2 plays **almost like charades**: every wish becomes a gift in a shared pool, shown only as an emoji (from the gift matcher, section 7), and players guess who wished for what. The words come out at the reveal.

## Decision log

| # | Topic | Decision (2026-12-04) |
|---|---|---|
| D1 | Reveal / what happens after Phase 2 | **Host-paced reveal, then a results page** (section 4.4): points, then a table of every gift. |
| D2 | Scoring | **One point per gift given to the player who wished for it.** Players only see emojis, so two wishes with the same emoji are interchangeable (either way round scores). Auto-placed gifts never score. Ties share the win; nobody wins with 0. |
| D3 | Wishes visible during Phase 2? | **Hidden.** Players don't know each other's wishes. |
| D4 | Phase 2 size in big groups | **Deferred.** |
| D5 | Missed submissions on timeout | **Auto-fill:** the game automatically picks a gift for anyone you didn't pick one for, shown visibly (FR17). |
| D6 | Timers | **Optional timer**, default **2:00** per phase (FR15). |
| D7 | Host leaving | **The host stays for the whole game.** No host handoff (FR21). |
| D8 | Phones locking mid-game | **The session never dies.** Going back to the browser puts the player back in their room and phase (FR7). Keeping the screen on is a nice extra (FR20). |
| D12 | Same emoji from several givers | **Allowed.** |
| D13 | Late join | **Not allowed.** The game starts only once everybody has joined, and then the room locks. |
| D15 | Starting the game | **The host presses Start** once they see everybody in the player list. |
| D16 | Editing a wish | **Allowed** until Phase 1 ends. |
| D14 | Same room or remote | **Both.** Every player's own screen shows everything; no shared screen is needed. |
| D9 | Wish length | **Strict 20-character limit.** |
| D10 | Moderation and hurt feelings | **Deferred.** |
| D11 | Catalog contract | **Replaced by the wish pool.** Each wish becomes a gift; the gift matcher gives it an emoji (section 7). |
| D17 | Low-confidence emojis | **Allowed.** When the matcher can only guess, the wish still gets its closest emoji, with no warning in Phase 2 (D18): a loose clue is part of the charades. |
| D18 | What the pool shows | **Only the closest emoji** in Phase 2: no wish text and no "no guarantees" note, and the text isn't even sent to the browser. Identical emojis are numbered (🧦 1, 🧦 2). The results page shows emoji + text. |
| D19 | Offensive emojis | **Small blocklist** in the matcher (weapons, 💩, 🖕, …). The wish text itself is still unfiltered (D10). |
| D20 | Pool rules | **The total pool, never deduplicated:** every wish is its own gift (two "socks" wishes = two 🧦). Your own wish isn't in your copy; one gift per other player. A missing wish stays in the pool as 🤐. No emoji preview while wishing. |
| D21 | Restart | **Host only, after the final scores:** same room, code and players go back to the lobby; wishes, guesses and scores are cleared. |
| D23 | Framing | **Almost like charades** (section 1). The emoji is the only clue in Phase 2; the wish text is the punchline at the reveal. Nobody sees their own wish as an emoji while writing it, so nobody can tune their clue. Copy, pacing and future features should keep the clue → guess → punchline rhythm. |
| D22 | After a game ends | **Players are free.** On the results page the start page stops routing them back; they can host or join a new room from the same browser, with a link back to the results. |

---

## 1. Summary

Santa Blind is a short party game in the browser. A host opens a room and shares a join code. Each player secretly writes down a gift they would want. Every wish then goes into a shared gift pool, shown **only as its closest emoji**, and each player sends each gift to the player they think wished for it. The reveal shows who wished for what and who guessed right; one point per correct guess, and the top scorer wins.

**It plays almost like charades (D23).** The emoji is the clue, and like a charade it is a loose stand-in for the real thing: "fuzzy socks" and "socks" both become 🧦, "a coffee mug" might come out as 🍶. Players read the clues, judge who in the room would want what, and commit to their guesses. The reveal is the punchline: the real words appear next to the emojis, and the room finds out both what everyone wished for and who read them right.

**Why it exists:** to get people laughing together, and to let each person see how the others see them ("you all think I want a 🧦?").

## 2. Goals and non-goals

**Goals**
- G1: People laugh together.
- G2: Players learn how the others see them.
- G3: Joining is close to effortless: no account, just a code and a name.
- G4: A full round fits in about 10 minutes for 4 to 12 players.
- G5: It feels like charades: clue, guess, punchline. Phase 2 shows only the emoji clue; the words wait for the reveal (D18, D23).

**Non-goals (v1)**
- Accounts, profiles, history across sessions.
- Real gifts, money or purchases.
- Matchmaking with strangers or public rooms.
- A native mobile app (a mobile-friendly web page is enough).

## 3. Roles

| Role | Description |
|---|---|
| **Host** | Creates the room and gets the join code. Starts the game. **[ASSUMPTION]** The host also plays. |
| **Player** | Joins with the code and a display name, then plays both phases. |
| **Spectator** | None in v1. Nobody joins after the start (D13), and no shared screen is needed (D14). |

## 4. Game flow

```
LOBBY ──host starts──▶ PHASE 1: WISH ──timer/all done──▶ PHASE 2: GIVE ──timer/all done──▶ RESULTS
```

### 4.1 Lobby
- The host creates a room and the system issues a **room code** (see 5.1).
- Players enter the code and a display name.
- Everyone sees a live list of who has joined.
- The host presses **Start** once everybody is in the room and there are at least `MIN_PLAYERS` players. The host decides when everybody is in (D15).

### 4.2 Phase 1: Wish (optionally timed)
- Each player privately types **a gift they would want**, up to **20 characters**.
- Other players cannot see wishes (D3). In Phase 2, players guess based on how well they know each other.
- The phase ends when every player has submitted or, if the timer is on, when it runs out (`WISH_SECONDS`).
- A player can edit their wish until the phase ends (D16).

### 4.3 Phase 2: Who wished for what? (optionally timed)
- **Almost like charades (D23):** players read each wish only through its emoji, the clue, and guess whose it is. The words come out at the reveal as the punchline. Screen copy: "Each emoji is someone's wish. Give each player the one you think they wished for."
- When Phase 1 ends, every wish becomes a gift in a **shared pool**, never deduplicated: the closest emoji from the gift matcher and a random ID. Whose wish it is, and the wish text, stay on the server.
- Every player gets **their own copy** of the pool: every other player's wish, duplicates kept, **leaving their own wish out**, and **gives each other player one gift**: the one they think that player wished for (D20). Gifts show **only their emoji** (D18).
- Each player row has a "Choose a gift…" menu; picking a gift another player has moves it over (swapping if needed). An **Available gifts** list shows the pool and where each gift has gone: beside the players on wide screens, above them on phones.
- Picks save as they're made; Done needs every player to have a gift; Edit until the phase ends.
- The phase ends when everyone is done, when time runs out, or when the host ends it. Unplaced gifts go to random players, marked 🎲, and never score.

### 4.4 Reveal and results (D1, D2)
- After Phase 2, every screen shows **one player at a time**: their wish, then the gift each other player gave them, ✅ when it was their wish, ❌ when not, 🎲 when auto-placed. The **host taps Next** (or Back); everyone follows within about a second.
- Then the **results page**, the same for everyone: "🎉 Who got what"; a **Points** card, best first, 🏆 for the winner(s) ("Nobody guessed a wish this time" when nobody scored); and an **Everyone's gifts** table: rows are recipients with their wish, columns are givers, each cell the gift's emoji and text (green with ✅ when it was the wish, 🎲 when auto-placed), a Points row under the givers, a sticky name column and sideways scroll on phones.
- The host can **Restart** (D21); anyone can **Start a new game** (D22). The game counts as finished only on the results page.
- The server only sends players already revealed, and the scores only on the results page, so nobody can peek ahead.

## 5. Functional requirements

### 5.1 Rooms and codes
- FR1: The code is 4 to 6 characters from an alphabet without look-alikes (no `0/O`, `1/I/L`). It is easy to read aloud.
- FR2: A code expires when the room ends, or after `ROOM_TTL` (proposed: 2 h) without activity.
- FR3: A room holds at least `MIN_PLAYERS`=3 players. A maximum is deferred (D4).
- FR4: The room locks when the game starts. New players cannot join (D13). Players who were already in can always come back (FR7).
- FR5: Join attempts are rate-limited so nobody can guess codes by brute force.

### 5.2 Identity
- FR6: A display name has 1 to 20 characters and must be unique within the room (case-insensitive).
- FR7: **The session never dies** (D8). The player's session is kept in the browser (a cookie or localStorage token tied to their seat). Locking the phone, switching apps, refreshing or closing the tab and opening the link again all put the player straight back into **their room, in the current phase**, with no code to re-enter and no duplicate player. The session lasts as long as the room (FR2).
- FR7a: **Picks are saved as they're made.** Every wish edit and every gift placement goes to the server immediately, so a player who comes back finds everything they had already picked. Auto-fill (FR17) only fills what is still missing.
- FR7b: The timer keeps running while a player is away; only the host being away pauses the room (FR21).
- FR7c: A session belongs to one browser. A player who switches to a different phone or browser can't get back into their seat. In the lobby, the host can remove the old seat (FR22) so they can join again; after the start, that player is out of luck. **[OPEN]** Is that acceptable?
- FR22: **In the lobby the host can remove a player** (for example someone who joined twice) and can **close the room**, which sends everyone out. Other players can leave the lobby. Nobody can leave after the game starts.

### 5.3 Wish input
- FR8: A strict limit of 20 characters (D9), enforced on both the client and the server. Implementation note: count with `Intl.Segmenter` so the client and server agree if someone types an emoji.
- FR9: Surrounding whitespace is trimmed. An empty wish is not allowed.
- FR10: Profanity filtering is deferred (D10).

### 5.4 Gift assignment
- FR11: The interface lists the player's copy of the pool (emoji + wish text, "no guarantees" badge for weak emoji matches), shown as emojis only (numbered when repeated) in an Available gifts panel, with a gift menu per other player.
- FR12: A progress indicator shows how many of the N−1 gifts are sent so far.
- FR13: The server checks every pick: the gift must be in the player's copy of the pool, the recipient another player, and each gift used once. Wish emojis are worked out on the server when Phase 1 ends.

### 5.5 Timers
- FR14: The **server keeps the official time**. Clients count down from a server deadline (`phaseEndsAt`), not from their own clock.
- FR15: The timer is **optional** (D6). In the lobby the host turns it on or off. When it's on, each phase gets **2:00** by default (`WISH_SECONDS`=`GIVE_SECONDS`=120). When it's off, a phase ends only once everyone has submitted, and the host can press **End phase** to move on without the stragglers.
- FR16: The phase advances early once all connected players have submitted.
- FR17: **Auto-fill on timeout** (D5). A missing wish is stored as "🤐 (no wish)" and stays in the pool. Each unplaced gift goes to a random player still without one, marked "🎲 auto-picked"; auto-picked gifts never score.

### 5.6 Real-time sync
- FR18: All clients see lobby changes, phase changes and the "X of N done" count within about 1 s.
- FR19: Players who have submitted are marked ✅ for everyone, but their content stays hidden.

### 5.7 Device and host
- FR20: **Nice to have:** keep the screen on while a game is running, using the browser's Screen Wake Lock API. Request it again whenever the tab becomes visible (browsers drop it when the tab is hidden). If the browser doesn't support it, show a hint: "Keep this screen open until the game ends."
- FR21: **The host stays for the whole game** (D7). There's no host handoff. If the host's connection drops, the room pauses with "Waiting for host…" and the timer freezes until the host reconnects. Session restore (FR7) brings the host back.

## 6. Non-functional requirements
- Works on a phone browser, since most people will join from their phones.
- No personal data beyond the display name. Rooms and their contents are deleted when they expire.
- Accessible emoji: every gift emoji is labelled with the typed text for screen readers and tooltips.
- Handles at least 12 players per room and many rooms at once.

## 7. Gift matcher (wish → emoji)

Replaces the catalog contract (D11). The module is `src/lib/gift-emoji/`, ported from a colleague's Python reference (`scripts/gift_emoji.py`).

```ts
matchGift(text: string): { emoji: string; confident: boolean; message: string | null }
```

- **Always returns an emoji** and never throws. Empty input returns 🎁, not confident.
- Pipeline: normalize (lowercase, fold accents, strip punctuation, simple singulars) → exact curated synonym → exact Unicode emoji name or name word → typo of a curated word (similarity ≥ 0.75) → closest match over everything. That last step is confident only at ≥ 0.75; otherwise `message` is "Interesting choice of a gift, no guarantees".
- A typed emoji is used as the gift. Gifts of several words match the whole phrase first, then the best word (ties go to the last word: "red bike" → 🚲).
- Only real (RGI) emojis are returned. Plain symbols and blocked emojis (D19) never are.
- Settings (message, threshold, fallback, show/hide message) are in `src/lib/config.ts`. Synonyms are in `synonyms.json`. Results are drawn only by `GiftEmoji.tsx`.

Known limits:
- Non-Latin text (e.g. Greek) falls back to 🎁 with the message until synonyms in that language are added.
- Matching one word of a Unicode name counts as confident even when the meaning is off ("finger" → 🤫). Fix specific words by adding curated synonyms.
- The emoji table is pinned to the Unicode version it was generated with (15.1). Newer emojis need `npm run gen:gift-emoji`.
- Newer emojis may show as empty boxes on older phones. Still to check in mobile QA (M3).

## 8. Proposed data model (sketch)

```ts
Room   { code, hostPlayerId, phase: 'lobby'|'wish'|'give'|'done',
         phaseEndsAt, settings: { wishSeconds, giveSeconds }, createdAt }
Player { id, roomCode, name, sessionToken, connected, isHost }
Wish   { roomCode, playerId, text }                    // hidden from other players
PoolGift { id, ownerId, text, emoji, confident }  // one per wish, shuffled; ownerId never sent before the reveal
Guesses  { [playerId]: { picks: { [recipientId]: { giftId, autoPicked? } }, done } }  // hidden from other players
```

## 9. Holes and risks

Resolved or deferred items are in the decision log at the top. These are the risks still live:

**H5. Auto-fill and the timer (resolved, D5/D6).** With the timer off, auto-fill only applies when the host presses **End phase**.

**H6. Phones locking mid-game (resolved, D7/D8).** A locked phone freezes the tab and drops its connection, and the page may reload on unlock. Because the session lives in the browser and picks are saved as they're made (FR7, FR7a), the player simply comes back to where they were. Only a host who stays away stalls the room (FR21).

**H15. Knowing when "everybody" has joined (resolved, D15).** The host checks the player list and presses **Start**.

**H11. Catalog dependency (resolved, D11).** Typed gifts and the gift matcher replace the catalog, so there is no cross-branch dependency.

**H16. Picking is a long menu in big rooms.** In a 12-player game each person places 11 emojis from an 11-gift pool; with the 2:00 timer that is about 11 s each. Watch this in playtests; options are a longer Give timer or a cap on recipients (D4).

**H17. Clues that are too loose or too alike (D23).** Charades only works if the clue is readable. A weak match ("a coffee mug" → 🍶) can mislead, and common wishes collide (three 🧦). Some of that is the fun, and the scoring already forgives identical emojis (D2), but a room full of 🎁 fallbacks would be no game. Watch the share of low-confidence matches in playtests and tune the synonyms (section 7); a later option is letting a player see and reroll their own emoji clue, at the cost of the surprise.

**H12. Client clocks drift.** Countdowns based on the device clock disagree between phones by seconds. The server deadline (FR14) fixes this. Also allow a short grace period of about 1.5 s for submissions that arrive after the deadline.

**H14. Same room or remote (resolved, D14).** Both are supported. Each player's own screen shows everything, so remote players get the same experience as people in the room.

## 10. Open decisions (checklist)

- [x] Catalog contract (D11): replaced by the wish pool
- [ ] Switching devices mid-game (FR7c)
- [x] After the final scores: host Restart (D21)
- [ ] Share the results?
- [ ] Later: group size (D4), moderation (D10)

## 11. Proposed milestones

1. **M0, gift matcher (done):** text → emoji module and tests (now used to turn wishes into pool gifts).
2. **M1, lobby (done):** create a room and join with code and name, invite link, live player list with online status, session restore, host start/remove/close.
3. **M2, phases (done):** wish phase (optional timer with 1/2/3/5-minute choices and 2:00 default, drafts that count, auto-advance, auto-fill, pause while the host is away) and the guessing phase (shared wish pool with emojis, a gift menu per player and an Available gifts panel, drafts that count, Done/Edit, auto-advance, random placement on timeout, host can end it). Then a host-paced reveal with ✅/❌, the final results table and scores, and Restart (D1, D2, D21).
4. **M3, polish:** accessibility, mobile QA (including emoji rendering on older phones), synonym tuning from playtests.
5. **Later:** sharing results.
