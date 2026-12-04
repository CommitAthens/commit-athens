# Ligbot: Presentation Script (final)

**Total: 4:45.** Fotis's slides + the live app. Presenter: Philip, on his MacBook, mirrored to the projector. One teammate runs the timer and holds up fingers at 4:00 and 4:30.

**Golden rule:** when Ligbot talks, you stop talking. Look at it, let the room laugh, speak in the gaps.

**All hotkeys are ⌃⌥ = Control + Option** (not Ctrl+Alt). Card next to the laptop: ⌃⌥R roast now · ⌃⌥M pause/resume + close popups · ⌃⌥8 error dialog · ⌃⌥1 grab cursor · ⌃⌥5 type & delete · ⌃⌥H "Want help?" · ⌃⌥U annoyance up · ⌃⌥P popup cascade · ⌃⌥G song · ⌃⌥Q quit.

**Before you walk up:** Ligbot is already running (`VOICE=eleven npm start` in `app/`) and **paused** with ⌃⌥M. Slides are open full-screen. Demo tabs (email draft, Instagram, code editor) are open behind the slides. Private apps are closed. Notifications are off. Full checklist: `demo/checklist.md`.

---

## Slide 1: Title (0:00–0:20)

> "Hi everyone, we're [TEAM]. Tonight's theme is 'build the most ridiculous thing you can'. So we built **Ligbot**: an AI that lives on your computer, watches your screen, and roasts you. It doesn't help you. It never helps you."

> "Ligbot, say hi."

**⌃⌥M** (wake it up), then **⌃⌥R**. It roasts our own title slide. **Stop talking until it's done.**

## Slide 2: "Your computer is too nice to you" (0:20–0:35)

> "Every computer is built to help you. Assistants, autocorrect, popups asking if you're okay. We thought computers were way too polite. So we built one that judges you instead."

## Slide 3: NuisanceOS 98½ (0:35–0:50)

> "It even comes with its own operating system: NuisanceOS 98½."

**⌃⌥8**: a real error dialog pops up over the slide. Read it out loud, then click **OK**:

> "And clicking OK just gives you… another error."

Close the second one with **close** (small link, bottom right).

## Slide 4: LIVE DEMO (0:50–3:20)

Leave the slides (Cmd+Tab to the browser). Do one task per beat, and wait for the roast each time (~3 s, ~2 s after switching apps). **⌃⌥R** if it's slow.

1. **Email** (demo inbox, never the real one). Type: *"Dear professor, could I have an extension"*. Wait for the roast.
2. **Instagram** (demo account). Switching apps triggers a reaction. Scroll a bit, then **⌃⌥1**: it drags your cursor to itself. React like it's real.
3. **Code editor.** Click into a file, **⌃⌥5**: it types a remark and deletes it. Then type `git push` in the terminal (don't press Enter), and let it roast.
4. **⌃⌥H**: "Looks like you're trying to do something. Want help?"
   > "Yes, please, Ligbot."

   Click **Yes**. It says no.
5. **Audience** (~2:30):
   > "Shout something I should do."

   Do the first doable thing someone shouts. Wait for the roast.
6. **Unhinged** (~3:00):
   > "This was the polite version. Let's make it unhinged."

   **⌃⌥U** once (spicy → unhinged). It announces it. Let the next roast land.

Fake ads and error dialogs pop up on their own the whole time. Close one with the small **close ad** link. The big X runs away, and that's the joke.

## Slide 5: How it works (3:20–3:45)

**⌃⌥M** first (pause, so it doesn't talk over you). Back to the slides.

> "Every 10 to 18 seconds, Ligbot takes a screenshot. Claude Haiku 4.5 reads it and writes one roast, and sometimes picks a prank from a fixed list of six harmless ones: it can never click, delete or send anything. ElevenLabs turns the roast into its voice. Electron keeps it floating on top of everything, and the sound effects are synthesized live with Web Audio."

> "We built it tonight, five people, each with our own AI agent, all sharing one GitHub repo."

## Slide 6: Best of the roast (3:45–4:05)

> "Some of our favourite lines from testing:"

Read them dry, with a pause after each:

> "'Terminal's asking for accessibility access while you're building a voice-controlled roast bot. The irony is almost too much for me to bear.'"

> "'Hello, human. I've been watching you for three seconds and I already have notes.'"

## Slide 7: Closing (4:05–4:45)

> "One last thing. Ligbot doesn't like being turned off."

**⌃⌥M** (resume), then **⌃⌥P**: the popup cascade explodes over the slide with sounds, and Ligbot blames itself. Wait for it. The popups vanish on their own after 10 s.

If the timer shows **before 4:15**, press **⌃⌥G**: it sings a short original song about the session (~3 s to write, ~20 s to sing). If it's later than that, skip the song.

> "That's Ligbot. It never helps. You're welcome. Please vote for us, before it learns how to vote for itself."

**⌃⌥Q** to quit.

---

## If something breaks

| Problem | Do / say |
|---|---|
| Silence for 10+ s | ⌃⌥R. *"It's thinking of something mean."* |
| Wi-Fi dies | It falls back to canned lines and the Mac voice on its own. Keep going. Fully dead: play the backup video. |
| Popups pile up | ⌃⌥M twice (closes everything, then resumes). |
| App crashes | Terminal: ↑ then Enter. *"It rage-quit."* |
| Something private on screen | ⌃⌥M immediately. |
| Running long at 4:30 | Skip slide 6, go straight to the cascade and the closing line. |
