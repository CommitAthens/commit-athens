# Ligbot: Presentation Script (final)

**Total: 4:45.** Fotis's 6-slide deck + the live app. Presenter view with timer: `demo/presenter.html` (press A for a slides-only audience window). Presenter: Philip, on his MacBook, mirrored to the projector. One teammate runs the timer and holds up fingers at 4:00 and 4:30.

**Golden rule:** when Ligbot talks, you stop talking. Look at it, let the room laugh, speak in the gaps.

**All hotkeys are ⌃ = Control** (just Control, no Option). Card next to the laptop: ⌃I intro · ⌃R roast now · ⌃M pause/resume + close popups · ⌃8 error dialog · ⌃1 grab cursor · ⌃5 type & delete · ⌃H "Want help?" · ⌃U annoyance up · ⌃P popup cascade · ⌃G song · ⌃A auto mode on/off · ⌃Q quit.

**Before you walk up:** Ligbot is already running in **presentation mode** (`PRESENT=on` in `app/.env`, then `VOICE=eleven npm start` in `app/`). It stays silent until you press a key or switch apps. Slides are open full-screen. Demo tabs (email draft, Instagram, code editor) are open behind the slides. Private apps are closed. Notifications are off. Full checklist: `demo/checklist.md`.

---

## Slide 1: Title (0:00–0:20)

> "Hi everyone, we're Leeg.das. Tonight's theme is 'build the most ridiculous thing you can'. So we built **Ligbot**: an AI that lives on your computer, watches your screen, and roasts you. It doesn't help you. It never helps you."

> "Ligbot, say hi."

**⌃I**: it says its intro line instantly. **Stop talking until it's done.** Want it to roast the slide too? **⌃R** (~4 s).

## Slide 2: "Your computer is too nice to you" + NuisanceOS (0:20–0:50)

> "Every computer is built to help you. Assistants, autocorrect, popups asking if you're okay. We thought computers were way too polite. So we built one that judges you instead."

> "It even comes with its own operating system: NuisanceOS 98½."

**⌃8**: a real error dialog pops up over the slide. Read it out loud, then click **OK**:

> "And clicking OK just gives you… another error."

Close the second one with **close** (small link, bottom right).

## Slide 3: LIVE DEMO (0:50–3:20)

Cmd+Tab to the browser. **Presentation mode:** it roasts every app switch by itself (~3 s); anything else is a key. Silence? **⌃R**.

1. **Email** (demo inbox): switching to it gets a roast. Type *"Dear professor, could I have an extension"*, then **⌃R**.
2. **Instagram** (demo account): the switch gets a roast. Scroll, then **⌃1**: it grabs your cursor. React like it's real.
3. **Code editor**: the switch gets a roast. Click into a file, **⌃5**: it types a remark and deletes it. Type `git push` in the terminal (no Enter), **⌃R**.
4. **⌃H**: "Want help?"
   > "Yes, please, Ligbot."

   Click **Yes**. It says no.
5. **Audience** (~2:30): "Shout something I should do." Do it, then **⌃R**.
6. **Set it free** (~3:00):
   > "This was the polite version. Let's set it free."

   **⌃U** (unhinged), then **⌃A** (auto mode): roasts, ads and dialogs now start on their own.

Close an ad with the small **close ad** link. The big X runs away, and that's the joke. Too much chaos? **⌃M** closes everything.

## Slide 4: How it works (3:20–3:45)

**⌃M** first: pauses it and closes all popups (otherwise switching back to the slides gets roasted). Back to the slides.

> "Every 10 to 18 seconds, Ligbot takes a screenshot. Claude Haiku 4.5 reads it and writes one roast, and sometimes picks a prank from a fixed list of six harmless ones: it can never click, delete or send anything. ElevenLabs turns the roast into its voice. Electron keeps it floating on top of everything, and the sound effects are synthesized live with Web Audio."

> "We built it tonight, five people, each with our own AI agent, all sharing one GitHub repo."

The slide says 8–15 s; the app runs 10–18 s. Say 10 to 18.

## Slide 5: Best of the roast (3:45–4:05)

> "Some of our favourite lines from testing:"

Read them dry, with a pause after each:

> "Terminal's asking for accessibility access while you're building a voice-controlled roast bot. The irony is almost too much for me to bear."

> "Hello, human. I've been watching you for three seconds and I already have notes."

> "It also sings about your session. We're sorry in advance."

## Slide 6: Closing (4:05–4:45)

> "One last thing. Ligbot doesn't like being turned off."

**⌃M** (resume), then **⌃P**: the popup cascade explodes over the slide and Ligbot blames itself. The popups vanish on their own after 10 s.

If the timer shows **before 4:15**, press **⌃G**: it sings about the session (~3 s to write, ~20 s to sing). If it's later than that, skip the song.

> "That's Ligbot. It never helps. You're welcome. Please vote for us, before it learns how to vote for itself."

**⌃Q** to quit.

---

## If something breaks

| Problem | Do / say |
|---|---|
| Silence for 10+ s | ⌃R. *"It's thinking of something mean."* |
| Wi-Fi dies | It falls back to canned lines and the Mac voice on its own. Keep going. Fully dead: play the backup video. |
| Popups pile up | ⌃M twice (closes everything, then resumes). |
| App crashes | Terminal: ↑ then Enter. *"It rage-quit."* |
| Something private on screen | ⌃M immediately. |
| Running long at 4:30 | Skip slide 6, go straight to the cascade and the closing line. |
