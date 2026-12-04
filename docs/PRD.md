# Santa Blind: Product Requirements (Draft v0.5)

> Status: draft for discussion. Anything marked **[ASSUMPTION]** is my reading of the brief and needs a yes/no. **[OPEN]** marks a decision the team still has to make. Gifts in Phase 2 are typed and turned into an emoji by the gift matcher (D11, section 7), which replaces the emoji catalog picker.

## Decision log

| # | Topic | Decision (2026-12-04) |
|---|---|---|
| D1 | Reveal / what happens after Phase 2 | **A results page** (section 4.4), the same for everyone: points, then a table of every gift. |
| D2 | Scoring / matching wishes to gifts | **One point to the giver per correct guess.** Loose matching, never exact: same emoji (when the matcher is sure of both) or same wording (section 4.4). |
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
| D11 | Catalog contract | **Replaced by typed gifts.** Givers type a gift; the gift matcher turns it into one emoji (section 7). |
| D17 | Low-confidence matches | **Allowed.** The emoji is a best guess, shown with "Interesting choice of a gift, no guarantees". The giver can still submit or retype. |
| D18 | What a recipient sees | **Emoji + the typed word** (e.g. "🚲 bike"), once a reveal exists (D1). |
| D20 | After a game ends | **Players are free.** The start page stops routing them back to a finished game; they can host or join a new room from the same browser, with a link back to the results. |
| D19 | Offensive emojis | **Small blocklist** in the matcher (weapons, 💩, 🖕, …). The typed text itself is still unfiltered (D10). |

---

## 1. Summary

Santa Blind is a short party game in the browser. A host opens a room and shares a join code. Each player secretly writes down a gift they would want. Then every player gives each of the others a gift by typing it, and the game turns each typed gift into an emoji. When the game ends, everyone sees what each person wanted next to what the group thought they wanted.

**Why it exists:** to get people laughing together, and to let each person see how the others see them ("you all think I want a 🧦?").

## 2. Goals and non-goals

**Goals**
- G1: People laugh together.
- G2: Players learn how the others see them.
- G3: Joining is close to effortless: no account, just a code and a name.
- G4: A full round fits in about 10 minutes for 4 to 12 players.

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

### 4.3 Phase 2: Give (optionally timed)
- Each player gives **one gift to every other player** by typing it (up to 20 characters). The gift matcher (section 7) turns the text into one emoji, previewed as they type.
- **[ASSUMPTION]** Nobody gives a gift to themselves.
- The same emoji can be given to several people, and a player can receive the same emoji from several givers (D12).
- The phase ends when everyone is done or, if the timer is on, when it runs out (`GIVE_SECONDS`).

### 4.4 Results (D1, D2)
When Phase 2 ends, every player sees the same results page. Wishes and gifts are sent to browsers only now, never earlier.
- **Points:** a giver scores one point for each gift that matches what the recipient wished for. The scoreboard lists everyone, best first; the top scorer(s) get a 🏆. Nobody wins if nobody scored.
- **A gift matches a wish** when it turns into the same emoji and the matcher is sure of both ("a red bicycle" and "bike" are both 🚲), or when the wording is the same (ignoring case, accents and spacing). Matcher guesses ("no guarantees") never match on emoji alone. Gifts the game picked (🎲) and the "no wish" placeholder never score.
- **The gift table:** one row per recipient, showing their wish; one column per giver; each cell is the gift's emoji and typed text (D18). Correct guesses are highlighted with ✅, auto-picked gifts marked 🎲. A points row under the givers totals each column. On a phone the table scrolls sideways with the names column fixed.
- **Afterwards:** "Start a new game" takes the player to the start page (D20). The results stay reachable from there until the room expires.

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
- FR7a: **Picks are saved as they're made.** Every wish edit and every typed gift goes to the server immediately, so a player who comes back finds everything they had already picked. Auto-fill (FR17) only fills what is still missing.
- FR7b: The timer keeps running while a player is away; only the host being away pauses the room (FR21).
- FR7c: A session belongs to one browser. A player who switches to a different phone or browser can't get back into their seat. In the lobby, the host can remove the old seat (FR22) so they can join again; after the start, that player is out of luck. **[OPEN]** Is that acceptable?
- FR22: **In the lobby the host can remove a player** (for example someone who joined twice) and can **close the room**, which sends everyone out. Other players can leave the lobby. Nobody can leave after the game starts.

### 5.3 Wish input
- FR8: A strict limit of 20 characters (D9), enforced on both the client and the server. Implementation note: count with `Intl.Segmenter` so the client and server agree if someone types an emoji.
- FR9: Surrounding whitespace is trimmed. An empty wish is not allowed.
- FR10: Profanity filtering is deferred (D10).

### 5.4 Gift assignment
- FR11: The interface shows each other player with a text field (20-character limit, like FR8) and a live preview of the emoji the gift matcher picks. A weak match shows the low-confidence message under the emoji (D17).
- FR12: A progress indicator shows how many of the N−1 players have a gift so far.
- FR13: The server runs the matcher again on the submitted text and stores both the text and the resulting emoji. It never trusts an emoji sent by the browser, and storing the emoji at submit time means later synonym edits can't change gifts already given.

### 5.5 Timers
- FR14: The **server keeps the official time**. Clients count down from a server deadline (`phaseEndsAt`), not from their own clock.
- FR15: The timer is **optional** (D6). In the lobby the host turns it on or off. When it's on, each phase gets **2:00** by default (`WISH_SECONDS`=`GIVE_SECONDS`=120). When it's off, a phase ends only once everyone has submitted, and the host can press **End phase** to move on without the stragglers.
- FR16: The phase advances early once all connected players have submitted.
- FR17: **Auto-fill on timeout** (D5). A missing wish is stored as "🤐 (no wish)". Each missing gift is filled with a random entry from the matcher's curated gift list and marked "🎲 auto-picked", so every player always ends up with a complete set of gifts.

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

## 7. Gift matcher (typed gift → emoji)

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
Give   { roomCode, fromPlayerId, toPlayerId, text, emoji, confident, autoPicked }  // unique (from, to); hidden from other players
// As built: room.gives[giverId] = { gifts: { [recipientId]: Gift }, done }
```

## 9. Holes and risks

Resolved or deferred items are in the decision log at the top. These are the risks still live:

**H5. Auto-fill and the timer (resolved, D5/D6).** With the timer off, auto-fill only applies when the host presses **End phase**.

**H6. Phones locking mid-game (resolved, D7/D8).** A locked phone freezes the tab and drops its connection, and the page may reload on unlock. Because the session lives in the browser and picks are saved as they're made (FR7, FR7a), the player simply comes back to where they were. Only a host who stays away stalls the room (FR21).

**H15. Knowing when "everybody" has joined (resolved, D15).** The host checks the player list and presses **Start**.

**H11. Catalog dependency (resolved, D11).** Typed gifts and the gift matcher replace the catalog, so there is no cross-branch dependency.

**H16. Typing is slower than tapping.** In a 12-player game each person types 11 gifts; with the 2:00 timer that is about 11 s each. Watch this in playtests; options are a longer Give timer or a cap on recipients (D4).

**H12. Client clocks drift.** Countdowns based on the device clock disagree between phones by seconds. The server deadline (FR14) fixes this. Also allow a short grace period of about 1.5 s for submissions that arrive after the deadline.

**H14. Same room or remote (resolved, D14).** Both are supported. Each player's own screen shows everything, so remote players get the same experience as people in the room.

## 10. Open decisions (checklist)

- [x] Catalog contract (D11): replaced by typed gifts
- [ ] Switching devices mid-game (FR7c)
- [x] Results page with points (D1, D2)
- [ ] Later: group size (D4), moderation (D10)

## 11. Proposed milestones

1. **M0, gift matcher (done):** typed gift → emoji module and tests.
2. **M1, lobby (done):** create a room and join with code and name, invite link, live player list with online status, session restore, host start/remove/close.
3. **M2, phases (done):** wish phase (optional timer with 1/2/3/5-minute choices and 2:00 default, drafts that count, auto-advance, auto-fill, pause while the host is away) and give phase (a typed gift per other player with a live emoji preview, emoji worked out on the server, drafts that count, progress count, Done/Edit, auto-advance, auto-pick on timeout, host can end it). After Phase 2 everyone sees the results page: points per giver and the table of every gift (D1, D2).
4. **M3, polish:** accessibility, mobile QA (including emoji rendering on older phones), synonym tuning from playtests.
5. **Later:** a paced, one-player-at-a-time reveal (H13), play again with the same group.
