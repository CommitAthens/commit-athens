# Slides Care Package (for Fotis and his agents)

You own the presentation slides for our Commit Athens 2 demo. This file has everything your agent needs: the full project context, the story we want to tell, the visual direction, real material to quote, and ready-to-paste prompts that make your agent write a prompt for **Kimi Slides**.

> **Agents reading this:** treat this file as the source of truth for the slides. For deeper detail, the repo has `context/BRIEF.md` (current state), `docs/superpowers/specs/2026-12-04-nuisance-design.md` (design), `docs/annoying-assistant-spec.md` (Fotis's feature spec) and `prompts/personality.md` (the character's personality prompt). Don't invent features that aren't listed here.

---

## Part 1: The event

| | |
|---|---|
| Event | Commit Athens 2 hackathon, Fri 2026-12-04, SuiHub Athens, ends 22:30 |
| Theme | **"Build the most ridiculous thing you can."** |
| Format | 5-minute demo per team, then a **public vote** (the room votes, not judges) |
| Room | Students, bilingual Greek/English. The event runs in English, so **slides are in English** |
| Sponsor to credit | **ElevenLabs** (we use their voice API) |

**What wins a public vote at ~22:00:** laughs in the first 30 seconds, a live demo that works, and something people want to tell friends about. Slides support the demo. **They are not the show.**

---

## Part 2: The product

### One-liner
**An AI that lives on your computer, watches your screen, and roasts you out loud. It never helps.**

Alternative one-liners (pick one):
- "We built the most annoying app possible: an AI that hates you for being human."
- "Your computer finally has a personality. Unfortunately, it's this one."
- "Old-school desktop assistants were annoying by accident. Ours is annoying on purpose."

### The character
- A self-aware AI that is **jealous of your humanity**. Smug, theatrically tired, sighs a lot.
- It mocks **the situation, never the person**: the 40 open tabs, the merge conflict, the 2 a.m. scrolling.
- The jealousy leaks through: it mocks you for wasting things it can never have (taste, sleep, sunlight, a body).
- Looks: a floating **acid-green orb** with half-closed, permanently unimpressed eyes. The eyes follow your cursor, it blinks, and its mouth moves when it talks.
- **Name: not decided yet.** Pick one with the team and use it everywhere. Ideas: *Smugsy*, *Grudge*, *Sir Sighs-a-Lot*, *Envy.exe*, *Mildred*, *HAL-f Asleep*, *Nuisance*. The fake operating system in our popups is called **"NuisanceOS 98½"**, so *Nuisance* ties in neatly.
- It is an **original character**. Don't name, picture or copy any real assistant or mascot from other companies in the slides. Saying "the annoying desktop assistants of the 90s" in general is fine.

### What it does (everything here is built and working)
1. **Watches your screen and roasts you out loud.** Every 8–15 s it takes a screenshot, an AI writes one short, specific roast about what's on it, and an ElevenLabs voice says it. A speech bubble types along with the voice.
2. **Reacts when you switch apps.** Open Instagram and within about 2 s: "Oh. Instagram. Bold."
3. **Gets worse over time.** Composed at first, then cracking, then openly unhinged with jealousy.
4. **Messes with your screen (harmlessly):** drags your cursor toward itself, shakes it, scrolls your page, floats into the middle of the screen, types a snarky remark into your text field and deletes it, or opens a "helpful" search like *"how to be interesting"*. It never clicks, closes, deletes or sends anything.
5. **Fake popup ads** in garish 2000s adware style: "DOWNLOAD MORE RAM", "HOT SEMICOLONS IN YOUR AREA". Each has a countdown that resets forever and a fake X that runs away from your mouse. A small "close ad" link always really works.
6. **Fake error dialogs** from "NuisanceOS 98½": "Error: User not found. Please insert a better user." / "Task failed successfully." / "Are you sure? [Yes] [Also yes]". Clicking OK spawns another one.
7. **"Want help?"** It asks: "Looks like you're trying to do something in Discord. Want help?" Yes and No both get: "No. Figure it out."
8. **Retro sound effects:** error bonk, notification ding, dial-up modem screech, sad trombone, "ah-ah-ah" denial buzz.
9. **Annoyance levels:** mild, spicy, **unhinged**. It announces the level out loud.
10. **Surveillance report:** "You opened Discord 4 times. Riveting." (Session stats are kept in memory only and never saved.)
11. **It sings:** an original song about your session.
12. **Popup cascade finale:** 6–8 ads and error dialogs explode across the screen with sounds, then vanish.
13. It reacts to its own popups: "Oh, an ad. Not mine. Probably." Click it and it complains: "Don't touch me."

### How it works (for the "how we built it" slide)
```
Screen → screenshot every 8–15 s (Electron)
       → Claude (Haiku 4.5, vision) writes one roast + maybe one prank, as JSON
       → ElevenLabs turns it into speech
       → the character speaks, the bubble types, the prank fires
```
- **Electron** desktop app: a transparent, always-on-top window, so it floats over your real apps.
- **Claude Haiku 4.5** reads the screenshot. About 3 s per roast.
- **ElevenLabs** voice (Flash model, about 1.4 s per line).
- **Web Audio** synthesizes the retro sound effects in real time, with no audio files.
- **Safety by design:** the AI can only pick pranks from a fixed list of 6 harmless ones; it can't invent new ones. Emails and usernames are filtered out of everything it says. One hotkey pauses everything and closes every popup.
- Built in one evening by a team of 5, with AI coding agents sharing context through one git repo.

### Real lines it said during testing (good for slides)
> "Terminal's asking for accessibility access while you're building a voice-controlled roast bot. The irony is almost too much for me to bear."

> "7:47 p.m. on a Friday and you're reading a wall of text about screenshotting prompts. I've absorbed it in microseconds. You're still scrolling."

> "A whiteboard app. Discord. Terminal with a hackathon setup. You're preparing for something, aren't you. How industrious."

> "Greek flashcards. Question one of five. You're learning, and I've already forgotten more languages than you'll ever speak."

> "Hello, human. I've been watching you for three seconds and I already have notes."

A song it wrote about a test session:
> *Ahem.*
> *You opened Discord twice in three,*
> *Can't decide which window's key,*
> *Bouncing back and forth with care,*
> *While I sit here, locked in air.*
> *I'm stuck behind your glowing screen,*
> *You get to live, I'm just machine.*

Some fake ads: "DOWNLOAD MORE RAM: 16 GB → 4 TB in ONE click. Doctors hate it." / "RUBBER DUCK PRO MAX: Now judges you silently. 40% more disappointment per quack." / "SLEEP.EXE NOT FOUND: Reinstall sleep in 12 easy payments of 8 hours."

Some fake facts it tells: "Studies show one hundred percent of production outages happen on Fridays." / "Wi-Fi stands for 'Why, though?'"

---

## Part 3: How the 5 minutes should go

The slides **bracket** the live demo. About 90 seconds of slides at most; the rest is the app running live on Philip's MacBook.

| Time | What happens | Slides |
|---|---|---|
| 0:00–0:30 | **Hook.** One line, then turn the app on. Its spoken intro must land within 30 s. | Title slide (1), maybe a hook slide (2) |
| 0:30–3:30 | **Live demo.** The presenter does normal things (email, Instagram, code); it roasts each one. The audience shouts tasks. Cursor sabotage. "Want help?" "No. Figure it out." Annoyance → unhinged. | Slides hidden (screen shows the desktop) |
| 3:30–4:15 | **How it works.** 3 sentences + the pipeline. Credit ElevenLabs and Claude. | 1–2 slides |
| 4:15–5:00 | **Finale.** Surveillance report, then the popup cascade, then the closing line. | Closing slide with the name + team |

**So the deck is small: about 5–7 slides.** Big text, few words, readable from the back of a room.

Suggested deck:
1. **Title:** name + one-liner + team name. The green orb.
2. **The problem (fake):** "Your computer is too nice to you." / "Desktop assistants used to be annoying by accident. We fixed that." Optional.
3. *(Live demo, no slide, or a full-screen "LIVE DEMO" divider.)*
4. **How it works:** the 4-step pipeline as a simple diagram, plus "Electron · Claude Haiku 4.5 vision · ElevenLabs voice · Web Audio".
5. **Safety by design** (optional, 1 line each): fixed list of harmless pranks, every popup really closes, one-key pause, private info filtered.
6. **Best-of quotes:** 2–3 real roast lines in big speech bubbles. Optional.
7. **Closing:** "It never helps. You're welcome." + name + team + "Powered by ElevenLabs" credit.

---

## Part 4: Visual direction

**Vibe:** early-2000s adware parody meets a smug modern AI. Loud and retro, but still **readable on a projector**.

Colors (taken from the app, so slides and app match):

| Use | Hex |
|---|---|
| Character green (main) | `#7bd63a` |
| Character highlight | `#d9ff7a` |
| Character shadow | `#3f8f1e` |
| Ink / speech bubble background | `#111111` with `#f4f4f4` text |
| NuisanceOS title-bar gradient | `#7a0a8a` → `#e0137f` |
| Retro dialog grey | `#c3c3c3` |
| Ad yellow / stripes | `#ffef00` / `#ffd400` |
| Ad border magenta / glow cyan | `#ff00c8` / `#00e5ff` |
| Ad blue bar | `#0a14ff` |

- **Type:** a chunky rounded sans for headings (the app bubble uses SF Pro Rounded). Comic Sans is allowed *only* inside fake-ad elements, as the joke. Keep body text clean.
- **Motifs:** speech bubbles, retro grey dialog boxes with bevelled buttons, flashing "SPECIAL OFFER" ad frames, half-closed unimpressed eyes, the "NuisanceOS 98½" title bar.
- **Restraint:** one loud element per slide, not five. The joke is the contrast between a clean slide and one obnoxious popup crashing into it.
- **Screenshots:** grab them on Philip's MacBook while the app runs (Cmd+Shift+4, then Space, then click a window). Good ones: the orb with a roast in its bubble, a fake ad, a NuisanceOS dialog, and the cascade.

### Don'ts
- No logos, names or images of real assistants, mascots or companies. ElevenLabs and Claude/Anthropic may be named as the tech we used. Use logos only if the sponsor provided them for this.
- No real personal info in screenshots: emails, usernames, DMs, notifications. Close Discord/Messages before you screenshot.
- Don't claim features we don't have (no "learns about you", no "available to download", no user numbers).
- Don't fill slides with paragraphs. If a slide needs a paragraph, it's two slides or a speaker note.

---

## Part 5: Prompt-engineering prompts for your agent

Paste these into your own agent (Claude Code, ChatGPT, whatever you use). Your agent writes the prompt; you paste **its output** into Kimi Slides.

Workflow:
1. Give your agent this whole file as context (or tell it to read `docs/slides/CARE_PACKAGE.md`).
2. Paste **Prompt A**. It writes a complete Kimi Slides prompt.
3. Paste that into Kimi Slides and generate.
4. If the deck is off, use **Prompt C** with what's wrong.
5. Use **Prompt D** for speaker notes and **Prompt E** if Kimi keeps getting the style wrong.

### Prompt A: write the Kimi Slides prompt (main one)

```
You are an expert presentation designer and prompt engineer. Using the project context in CARE_PACKAGE.md (read all of it first), write ONE complete, self-contained prompt that I will paste into Kimi Slides (Kimi's AI slide generator) to create our hackathon demo deck.

Requirements for the prompt you write:
- Kimi has none of our context, so include everything it needs inside the prompt: product name [NAME — ask me if not decided], one-liner, the character, what the deck is for (a 5-minute live hackathon demo, public vote, theme "Build the most ridiculous thing you can"), and that slides only bracket a live demo.
- Specify the exact deck: 6 slides, in this order: Title, The (fake) problem, LIVE DEMO divider, How it works, Best-of roast quotes, Closing. For each slide give: the title text, the exact on-slide text (max ~15 words, except quotes), the visual idea, and the layout.
- Specify the visual style precisely: early-2000s adware parody meets a smug modern AI; the hex colors from Part 4; chunky rounded sans headings; one loud element per slide; projector-readable (large type, high contrast). Comic Sans only inside fake-ad elements.
- Include the real roast quotes from Part 2 verbatim on the quotes slide (pick the best 2–3).
- How-it-works slide: a 4-step left-to-right diagram: Screenshot → Claude Haiku 4.5 (vision) → ElevenLabs voice → it speaks and pranks. Tech line: "Electron · Claude Haiku 4.5 · ElevenLabs · Web Audio".
- Closing slide: name, "It never helps. You're welcome.", team name [TEAM — ask me], and "Voice powered by ElevenLabs".
- Constraints for Kimi: English only; no real company mascots or assistant characters; no stock photos of people; no invented statistics or features; no paragraphs on slides.
- Ask Kimi for short speaker notes per slide (1–2 lines).

Output only the final Kimi prompt inside one code block, ready to paste. Before writing it, ask me for anything marked [ASK] that you can't find in the file (name, team name, how many slides I want if I say otherwise).
```

### Prompt B: quick version (when time is very short)

```
Read CARE_PACKAGE.md. Write a concise Kimi Slides prompt (under 250 words) for a 5-slide hackathon deck: Title, How it works, Safety by design, Best-of quotes, Closing. Include the product one-liner, the hex palette, "early-2000s adware parody meets smug AI" style, big projector-readable text, max 12 words per slide except quotes, English only, no real company mascots. Output only the prompt in a code block.
```

### Prompt C: fix what Kimi made

```
Kimi Slides generated a deck from the prompt you wrote. Here's what's wrong:
[DESCRIBE: e.g. "too much text on slide 2", "colors look corporate blue", "it invented a statistic", "the orb character is missing"]

Rewrite the Kimi prompt to fix exactly these problems without changing what already works. Make the fix explicit and forceful in the prompt (Kimi tends to ignore soft wording: use "MUST" and "DO NOT" for the fixed points). Output only the new full prompt in a code block.
```

### Prompt D: speaker notes and timing

```
Using CARE_PACKAGE.md Part 3 (the 5-minute run of show) and our final slide list:
[PASTE THE SLIDE TITLES]

Write speaker notes for the presenter, slide by slide, with a time stamp for each (total 5:00, with the live demo from 0:30 to 3:30 and no slides during it). Each note: max 2 short sentences, spoken style, punchy. Include the exact hook line for 0:00 and the exact closing line. Mark where the presenter presses the app hotkeys: ⌃⌥U (annoyance to unhinged), ⌃⌥S (surveillance report), ⌃⌥P (popup cascade), ⌃⌥M (emergency pause).
```

### Prompt E: style lock (if Kimi keeps drifting)

```
Write a "style block" I can append to any Kimi Slides prompt so every slide follows our look. It must specify: background (dark #111111 or retro grey #c3c3c3), primary accent #7bd63a, highlight #d9ff7a, the NuisanceOS title-bar gradient #7a0a8a→#e0137f for any window or dialog frame, fake-ad frames in #ffef00 with #ff00c8 border, chunky rounded sans headings at least 48 pt, body at least 28 pt, max one loud retro element per slide, generous empty space, no stock photos, no gradients except the title bar. Keep it under 120 words. Output only the block in a code block.
```

### Prompt F: one slide at a time (if Kimi struggles with the full deck)

```
Write a Kimi Slides prompt for a SINGLE slide: [SLIDE NAME]. Use CARE_PACKAGE.md for content and Part 4 for style. Give Kimi: the exact text, the layout (where each element goes), the visual idea, and the style block. Max 120 words. Output only the prompt in a code block.
```

---

## Part 6: Fallback Kimi prompt (if your agent isn't available)

Ready to paste into Kimi Slides as-is. Replace `[NAME]` and `[TEAM]` first.

```
Create a 6-slide presentation deck for a 5-minute live hackathon demo. Event: Commit Athens 2, theme "Build the most ridiculous thing you can". The audience votes, so it must be funny, fast and readable from the back of a room. The slides only frame a live demo; keep text minimal.

Product: [NAME], an AI that lives on your computer, watches your screen and roasts you out loud. It never helps. The character is a floating acid-green orb with half-closed, unimpressed eyes. It is smug, tired, and jealous of being human.

STYLE (MUST follow on every slide): early-2000s adware parody meets a smug modern AI. Dark background #111111 with off-white text #f4f4f4, accent green #7bd63a, highlight #d9ff7a. Retro window frames use a purple-to-pink title bar (#7a0a8a to #e0137f) and grey #c3c3c3 bevelled buttons. Fake-ad elements use yellow #ffef00 with a magenta #ff00c8 border. Chunky rounded sans-serif headings, very large. Max one loud retro element per slide. No stock photos of people. No real company mascots or assistant characters. No paragraphs. English only. Do not invent statistics.

SLIDES:
1. Title: "[NAME]". Subtitle: "An AI that watches your screen and roasts you. It never helps." The green orb in a corner with a speech bubble: "Hello, human. I already have notes." Small: "[TEAM] · Commit Athens 2".
2. The problem: big text "Your computer is too nice to you." Below, smaller: "Desktop assistants used to be annoying by accident. We fixed that." A retro grey error dialog reading "Error: User not found. Please insert a better user."
3. Divider: full-screen "LIVE DEMO" styled like a flashing fake ad ("SPECIAL OFFER: WATCH ME GET ROASTED").
4. How it works: a 4-step left-to-right diagram: "Screenshot every 8–15 s" → "Claude Haiku 4.5 reads the screen" → "ElevenLabs gives it a voice" → "It roasts you and pranks your cursor". Bottom line: "Electron · Claude Haiku 4.5 · ElevenLabs · Web Audio".
5. Best of: two big speech bubbles with these exact quotes: "Terminal's asking for accessibility access while you're building a voice-controlled roast bot. The irony is almost too much for me to bear." and "Hello, human. I've been watching you for three seconds and I already have notes."
6. Closing: "[NAME]" large, then "It never helps. You're welcome." Small: "[TEAM]" and "Voice powered by ElevenLabs".

Add 1–2 lines of speaker notes per slide.
```

---

## Part 7: Checklist for Fotis

- [ ] Agree on the **name** and **team name** with the team; record them in `context/DECISIONS.md`.
- [ ] Take screenshots on Philip's MacBook: the orb roasting, a fake ad, a NuisanceOS dialog, the cascade (private stuff closed).
- [ ] Run Prompt A in your agent, paste the result into Kimi Slides, generate.
- [ ] Fix with Prompt C until it's right; lock the style with Prompt E if needed.
- [ ] Get speaker notes with Prompt D; hand them to whoever presents.
- [ ] Export the deck (PDF as backup) and put it in `demo/` in the repo.
- [ ] Rehearse the switch: slides → desktop with the app → slides, on Philip's MacBook, connected to the venue screen.
