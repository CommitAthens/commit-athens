# Santa Blind: Product Requirements (Draft v0.1)

> Status: draft for discussion. Anything marked **[ASSUMPTION]** is my reading of the brief and needs a yes/no. **[OPEN]** marks a decision the team still has to make. The emoji gift catalog is being built on another branch; section 7 sets out the contract between that work and this one.

---

## 1. Summary

Santa Blind is a short party game in the browser. A host opens a room and shares a join code. Each player secretly writes down a gift they would want. Then every player gives each of the others a gift from a set of emoji. When the game ends, everyone sees what each person wanted next to what the group thought they wanted.

**Why it exists:** to get people laughing together, and to let each person see how the others see them ("you all think I want a 🧦?").

## 2. Goals and non-goals

**Goals**
- G1: People laugh together. Most of the fun comes from the reveal.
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
| **Spectator** | **[OPEN]** Can someone join after the game starts, or watch on a shared screen (a TV in the room)? |

## 4. Game flow

```
LOBBY ──host starts──▶ PHASE 1: WISH ──timer/all done──▶ PHASE 2: GIVE ──timer/all done──▶ REVEAL ──▶ END / PLAY AGAIN
```

### 4.1 Lobby
- The host creates a room and the system issues a **room code** (see 5.1).
- Players enter the code and a display name.
- Everyone sees a live list of who has joined.
- The host presses **Start** once there are at least `MIN_PLAYERS` players.

### 4.2 Phase 1: Wish (timed)
- Each player privately types **a gift they would want**, up to **20 characters**.
- Other players cannot see wishes. **[ASSUMPTION]** If wishes were visible, Phase 2 would be trivial.
- The phase ends when every player has submitted or the timer (`WISH_SECONDS`) runs out.
- A player can edit their wish until the phase ends. **[OPEN]**

### 4.3 Phase 2: Give (timed)
- Each player gives **one emoji gift to every other player**, chosen from the emoji gift catalog (section 7).
- **[ASSUMPTION]** Nobody gives a gift to themselves.
- **[OPEN]** Can the same emoji go to several people, or must each player's choices be distinct?
- The phase ends when everyone is done or the timer (`GIVE_SECONDS`) runs out.

### 4.4 Reveal ("the game proceeds"), **[OPEN, the biggest gap]**
The brief stops at "then the game proceeds". This draft proposes:
- Players are revealed **one at a time**, so the whole room reacts together.
- For each player, the screen shows their **wish** (text) next to **every emoji they received**, optionally with who gave each one.
- **[OPEN]** Do givers stay anonymous, or is each gift labeled with who gave it? Named gifts get bigger laughs ("who gave me a 🪨?!"). Anonymous gifts are safer for teams that don't know each other well.
- **[OPEN]** Is there scoring or a winner? See section 9, hole H2.

### 4.5 End
- A summary of all players, then **Play again** (same room and players, new round) or **Leave**.

## 5. Functional requirements

### 5.1 Rooms and codes
- FR1: The code is 4 to 6 characters from an alphabet without look-alikes (no `0/O`, `1/I/L`). It is easy to read aloud.
- FR2: A code expires when the room ends, or after `ROOM_TTL` (proposed: 2 h) without activity.
- FR3: A room holds `MIN_PLAYERS`=3 to `MAX_PLAYERS`=12 players (proposed; see H4).
- FR4: The room locks when the game starts. **[OPEN]** Can players join late?
- FR5: Join attempts are rate-limited so nobody can guess codes by brute force.

### 5.2 Identity
- FR6: A display name has 1 to 20 characters and must be unique within the room (case-insensitive).
- FR7: The player's session lives in a token (cookie or localStorage), so **refreshing or reconnecting puts them back** in their seat and doesn't create a duplicate player.

### 5.3 Wish input
- FR8: At most 20 characters, **counted as visible characters (graphemes), not bytes or UTF-16 code units**. "👨‍👩‍👧" counts as 1, not 8. The server enforces the same rule.
- FR9: Surrounding whitespace is trimmed. An empty wish is not allowed.
- FR10: **[OPEN]** Profanity filter: none, light, or a host toggle.

### 5.4 Gift assignment
- FR11: The interface shows each other player with an emoji picker drawn from the catalog.
- FR12: A progress indicator shows how many of the N−1 players have a gift so far.
- FR13: The server checks that every emoji ID exists in the active catalog.

### 5.5 Timers
- FR14: The **server keeps the official time**. Clients count down from a server deadline (`phaseEndsAt`), not from their own clock.
- FR15: Proposed defaults: `WISH_SECONDS`=60, `GIVE_SECONDS`=max(60, 15 × (N−1)). The host can change them in the lobby.
- FR16: The phase advances early once all connected players have submitted.
- FR17: **Timeout behavior** (see H5). Proposed: a missing wish shows as "🤐 (no wish)", and a missing gift is a random catalog item labeled "🎲 auto-picked".

### 5.6 Real-time sync
- FR18: All clients see lobby changes, phase changes and the "X of N done" count within about 1 s.
- FR19: Players who have submitted are marked ✅ for everyone, but their content stays hidden.

## 6. Non-functional requirements
- Works on a phone browser, since most people will join from their phones.
- No personal data beyond the display name. Rooms and their contents are deleted when they expire.
- Accessible emoji: every catalog item has a text label for screen readers and tooltips.
- Handles at least 12 players per room and many rooms at once.

## 7. Contract with the emoji catalog (other branch)

So that the two branches don't block each other, this proposes a shape for the catalog. The colleague owns the content.

```ts
type GiftCategory = {
  id: string;        // "food", "pets", "travel"
  label: string;     // "Food & Drink"
};

type Gift = {
  id: string;        // stable ID, e.g. "gift_socks"; never key on the raw emoji
  emoji: string;     // "🧦"
  label: string;     // "Socks", used for accessibility and the reveal caption
  categoryId: string;
};

export const GIFT_CATALOG: { categories: GiftCategory[]; gifts: Gift[] };
```

Questions for the colleague:
- Is it **one category per game** (the host picks "Food" and everyone gives food) or **all categories** in one picker?
- How many items? Under about 12, gifts repeat constantly. Over about 60, the picker gets slow on a phone.
- Will the emoji render the same on iOS, Android and Windows? Newer emoji show up as empty boxes on older devices.

## 8. Proposed data model (sketch)

```ts
Room   { code, hostPlayerId, phase: 'lobby'|'wish'|'give'|'reveal'|'end',
         phaseEndsAt, settings: { wishSeconds, giveSeconds, categoryId? }, createdAt }
Player { id, roomCode, name, sessionToken, connected, isHost }
Wish   { roomCode, playerId, text }                    // hidden until reveal
Give   { roomCode, fromPlayerId, toPlayerId, giftId }  // unique (from, to)
```

## 9. Holes and risks

Ranked by how much each one could hurt the game.

**H1. The brief never says what happens after Phase 2.** "Then the game proceeds" is where the game's whole payoff should be. Without a defined reveal there's no punchline. *Decision needed:* adopt the reveal in 4.4 or propose a different one.

**H2. Free-text wishes and emoji gifts can't be compared automatically.** A player wishes for "a nap on a beach" and receives 🏖️, 😴 and 🧦. A person can tell 🏖️ is close, but code can't, so there's **no automatic scoring**. Options:
- (a) **No scoring.** The reveal is just for laughs. Simplest, and arguably fits G1 best.
- (b) **Wishes also come from the catalog**: pick an emoji plus an optional 20-character caption. Scoring becomes exact ("3 of 5 people gave you 🏖️"). This makes Phase 1 depend on the catalog too.
- (c) **The group votes** during the reveal on the gift that came closest. The best guesser wins. This adds another phase and more time.
- *Recommendation:* ship (a) first and add (c) if people ask for a winner.

**H3. It's unclear whether Phase 1 wishes are visible during Phase 2.** If they are, Phase 2 is just a matching exercise. If they aren't, players are guessing based on how well they know each other, which is the stated goal. This draft assumes hidden. Please confirm.

**H4. Phase 2 grows quadratically.** Each player makes N−1 picks, for N×(N−1) in total. With 12 players that's 11 picks each inside a time limit. With 20 it's tedious. Mitigations: cap players at 12; or give each player a random subset of K people (for example 3) to gift, in which case not everyone receives the same number of gifts.

**H5. Timeout behavior is undefined.** What if someone doesn't submit a wish or gives only 4 of 7 gifts? Options include skipping them, filling in random picks, or showing a "forgot to shop" gag. This draft proposes a visible auto-fill (FR17) so the reveal never has gaps.

**H6. Disconnects, refreshes and phones going to sleep.** Phones lock in the middle of a game. Without session restore (FR7), players come back as duplicates. Also: if the **host** leaves, does the room die? Proposed: the host role passes to the player who has been in the room longest.

**H7. The 20-character limit breaks with emoji.** JavaScript's `.length` counts "🎅🏽" as 4. Use grapheme counting (`Intl.Segmenter`) on both the client and the server, or limits will look random to players.

**H8. Offensive free text.** Twenty characters is plenty for something hurtful, and the reveal shows it on everyone's screen. This matters in workplace settings. Decide on filtering or a host "hide" button.

**H9. Hurt feelings from the gifts themselves.** "How others see you" can sting, for example when five people give you 🧹. Named givers make this worse. Consider a light curation pass on the catalog (no body or appearance emoji) and anonymous mode as the default for workplace use.

**H10. Small rooms give away who gave what.** With 3 players, "anonymous" gifts can be worked out by elimination. Either drop the claim of anonymity, or set the minimum higher (4 or more) when anonymous mode is on.

**H11. Timing of the catalog dependency.** If the catalog branch's shape differs from section 7, merging will hurt. Agree on the type before either branch builds UI on it, and develop against a stub catalog of about 10 items in the meantime.

**H12. Client clocks drift.** Countdowns based on the device clock disagree between phones by seconds. The server deadline (FR14) fixes this. Also allow a short grace period of about 1.5 s for submissions that arrive after the deadline.

**H13. Who runs the reveal?** If it advances automatically, the room loses the moment of reacting together. If the host clicks through, the host controls the pacing. Proposed: the host clicks "Next" while everyone watches one shared timeline.

**H14. The play setting is unclear.** Are people in the same room (a shared TV plus phones) or remote (each person on their own screen, maybe on a video call)? This changes whether the reveal needs a "big screen" view.

## 10. Open decisions (checklist)

- [ ] H1: Reveal format (accept 4.4?)
- [ ] H2: Scoring: none / catalog wishes / voting
- [ ] H3: Wishes hidden during Phase 2? (assumed yes)
- [ ] Can a player receive the same emoji from several givers? (assumed yes) Must each giver's choices be distinct?
- [ ] Anonymous or named givers at the reveal
- [ ] Player count limits (3 to 12?)
- [ ] Timer defaults and whether the host can change them
- [ ] Behavior on timeout
- [ ] Late join / spectators
- [ ] Moderation of free text
- [ ] Catalog: one category per game or all categories; item count
- [ ] Same room vs remote play

## 11. Proposed milestones

1. **M0, contract:** agree on the catalog type (section 7) and build a stub catalog.
2. **M1, lobby:** create a room and join with code and name, live player list, session restore.
3. **M2, phases:** wish and give phases with server timers, auto-advance and timeout handling.
4. **M3, reveal:** reveal stepped by the host, summary, play again.
5. **M4, polish:** moderation, accessibility, mobile QA, swap in the real catalog.
