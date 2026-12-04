# Santa Blind: Product Requirements (Draft v0.3)

> Status: draft for discussion. Anything marked **[ASSUMPTION]** is my reading of the brief and needs a yes/no. **[OPEN]** marks a decision the team still has to make. The emoji gift catalog is being built on another branch; section 7 sets out the contract between that work and this one.

## Decision log

| # | Topic | Decision (2026-12-04) |
|---|---|---|
| D1 | Reveal / what happens after Phase 2 | **Deferred.** Out of scope for this PRD. |
| D2 | Scoring / matching wishes to gifts | **No exact matching.** No automatic scoring. |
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
| D11 | Catalog contract | **Pending**, to be agreed with the catalog branch shortly. |

---

## 1. Summary

Santa Blind is a short party game in the browser. A host opens a room and shares a join code. Each player secretly writes down a gift they would want. Then every player gives each of the others a gift from a set of emoji. When the game ends, everyone sees what each person wanted next to what the group thought they wanted.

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
LOBBY ──host starts──▶ PHASE 1: WISH ──timer/all done──▶ PHASE 2: GIVE ──timer/all done──▶ (next step: deferred, D1)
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
- Each player gives **one emoji gift to every other player**, chosen from the emoji gift catalog (section 7).
- **[ASSUMPTION]** Nobody gives a gift to themselves.
- The same emoji can be given to several people, and a player can receive the same emoji from several givers (D12).
- The phase ends when everyone is done or, if the timer is on, when it runs out (`GIVE_SECONDS`).

### 4.4 After Phase 2 (deferred, D1)
What happens after Phase 2 is out of scope for this PRD. This draft only guarantees that, when Phase 2 ends, the server holds a complete set of wishes and gifts (auto-filled where needed) for whatever comes next.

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
- FR7a: **Picks are saved as they're made.** Every wish edit and every gift pick goes to the server immediately, so a player who comes back finds everything they had already picked. Auto-fill (FR17) only fills what is still missing.
- FR7b: The timer keeps running while a player is away; only the host being away pauses the room (FR21).
- FR7c: A session belongs to one browser. A player who switches to a different phone or browser can't get back into their seat. In the lobby, the host can remove the old seat (FR22) so they can join again; after the start, that player is out of luck. **[OPEN]** Is that acceptable?
- FR22: **In the lobby the host can remove a player** (for example someone who joined twice) and can **close the room**, which sends everyone out. Other players can leave the lobby. Nobody can leave after the game starts.

### 5.3 Wish input
- FR8: A strict limit of 20 characters (D9), enforced on both the client and the server. Implementation note: count with `Intl.Segmenter` so the client and server agree if someone types an emoji.
- FR9: Surrounding whitespace is trimmed. An empty wish is not allowed.
- FR10: Profanity filtering is deferred (D10).

### 5.4 Gift assignment
- FR11: The interface shows each other player with an emoji picker drawn from the catalog.
- FR12: A progress indicator shows how many of the N−1 players have a gift so far.
- FR13: The server checks that every emoji ID exists in the active catalog.

### 5.5 Timers
- FR14: The **server keeps the official time**. Clients count down from a server deadline (`phaseEndsAt`), not from their own clock.
- FR15: The timer is **optional** (D6). In the lobby the host turns it on or off. When it's on, each phase gets **2:00** by default (`WISH_SECONDS`=`GIVE_SECONDS`=120). When it's off, a phase ends only once everyone has submitted, and the host can press **End phase** to move on without the stragglers.
- FR16: The phase advances early once all connected players have submitted.
- FR17: **Auto-fill on timeout** (D5). A missing wish is stored as "🤐 (no wish)". Each missing gift is filled with a random catalog item and marked "🎲 auto-picked", so every player always ends up with a complete set of gifts.

### 5.6 Real-time sync
- FR18: All clients see lobby changes, phase changes and the "X of N done" count within about 1 s.
- FR19: Players who have submitted are marked ✅ for everyone, but their content stays hidden.

### 5.7 Device and host
- FR20: **Nice to have:** keep the screen on while a game is running, using the browser's Screen Wake Lock API. Request it again whenever the tab becomes visible (browsers drop it when the tab is hidden). If the browser doesn't support it, show a hint: "Keep this screen open until the game ends."
- FR21: **The host stays for the whole game** (D7). There's no host handoff. If the host's connection drops, the room pauses with "Waiting for host…" and the timer freezes until the host reconnects. Session restore (FR7) brings the host back.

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
  label: string;     // "Socks", used for accessibility and captions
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
Room   { code, hostPlayerId, phase: 'lobby'|'wish'|'give'|'done',
         phaseEndsAt, settings: { wishSeconds, giveSeconds, categoryId? }, createdAt }
Player { id, roomCode, name, sessionToken, connected, isHost }
Wish   { roomCode, playerId, text }                    // hidden from other players
Give   { roomCode, fromPlayerId, toPlayerId, giftId }  // unique (from, to)
```

## 9. Holes and risks

Resolved or deferred items are in the decision log at the top. These are the risks still live:

**H5. Auto-fill and the timer (resolved, D5/D6).** With the timer off, auto-fill only applies when the host presses **End phase**.

**H6. Phones locking mid-game (resolved, D7/D8).** A locked phone freezes the tab and drops its connection, and the page may reload on unlock. Because the session lives in the browser and picks are saved as they're made (FR7, FR7a), the player simply comes back to where they were. Only a host who stays away stalls the room (FR21).

**H15. Knowing when "everybody" has joined (resolved, D15).** The host checks the player list and presses **Start**.

**H11. Timing of the catalog dependency (pending, D11).** Until the contract is agreed, develop against a stub catalog of about 10 items that matches the section 7 shape, and swap it out once the contract is agreed.

**H12. Client clocks drift.** Countdowns based on the device clock disagree between phones by seconds. The server deadline (FR14) fixes this. Also allow a short grace period of about 1.5 s for submissions that arrive after the deadline.

**H14. Same room or remote (resolved, D14).** Both are supported. Each player's own screen shows everything, so remote players get the same experience as people in the room.

## 10. Open decisions (checklist)

- [ ] Catalog contract (D11)
- [ ] Switching devices mid-game (FR7c)
- [ ] Later: what happens after Phase 2 (D1), group size (D4), moderation (D10)

## 11. Proposed milestones

1. **M0, contract:** agree on the catalog type (section 7) and build a stub catalog.
2. **M1, lobby (done):** create a room and join with code and name, invite link, live player list with online status, session restore, host start/remove/close.
3. **M2, phases:** wish phase **done** (optional timer with 1/2/3/5-minute choices and 2:00 default, drafts that count, auto-advance, auto-fill, pause while the host is away); give phase next.
4. **M3, polish:** accessibility, mobile QA, swap in the real catalog.
5. **Later:** what comes after Phase 2 (D1).
