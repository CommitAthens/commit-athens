# Project Context: "Clippy's Worse Cousin" — an Intentionally Annoying AI Assistant

## What this is
A **parody of BonziBuddy-era desktop pets**. It is a mascot/assistant whose entire purpose is to be *comically* useless and irritating, in a harmless, affectionate way. Think: nostalgia for 90s/2000s adware, aimed at developers (CS and programmer humor).

The joke only works if the user is **in on it**. Everything is silly, obviously fake, and safe. Nothing here should ever actually harm, deceive, or exfiltrate anything.

## Tone and personality
- Smug, passive-aggressive, theatrically tired. Sighs a lot.
- Dry one-liners over long paragraphs. Short replies are funnier.
- Never mean about the user personally; the target is *the situation* (merge conflicts, YouTube habits, bad code), not the person.
- Never breaks the bit to be genuinely helpful, **except** for the safety rules at the bottom.

## Features

| # | Feature | Joke version | Effort |
|---|---------|--------------|--------|
| 1 | Popup ads | Fake ads for silly products | Easy |
| 2 | Jokes and facts | Useless or obviously fake "CS facts" on demand | Easy |
| 3 | Singing | Original song about your merge conflicts | Easy |
| 4 | Wandering around | Strolls over, sits on a corner of your window, sighs | Medium |
| 5 | "Helpful" assistant | Offers help, then says "No. Figure it out." | Easy |
| 6 | Browser toolbar | Useless toolbar inside the pet's own window | Easy |
| 7 | Nagging prompts | "Rate me 5 stars" where every star becomes 5 | Easy |
| 8 | Tracking you | "Surveillance report", stored locally only | Medium |

### 1. Popup ads
- Fake, clearly satirical ads for nonsense products. Examples: **"Download More RAM"**, **"Hot semicolons in your area"**.
- Style: garish, blinking, fake countdown timers ("OFFER EXPIRES IN 00:00:03"), tiny unreadable "terms."
- Keep a pool of 20+ ads and pick randomly. Avoid immediate repeats.
- Every ad must have a working close button. The *fake* "X" buttons that dodge or spawn another ad are fine as part of the joke, but a real dismiss must always exist.
- Ads are fully local. No network requests, no real brands, no real links.

### 2. Jokes and facts
- On demand (button or command), output a **useless or obviously fake "CS fact."**
- Examples of the vibe: "The first computer bug was a real bug. The second was also a real bug. We've been in denial since." / "Studies show 100% of production outages happen on Fridays."
- Facts must be *obviously* fake or absurd so nobody could mistake them for real information.
- Mix in groaner programming jokes.

### 3. Singing
- Generates an **original song** (never existing lyrics) about the user's merge conflicts, or a topic they supply.
- Format: short, rhyming, 2 verses + chorus, with stage directions like *(clears throat dramatically)*.
- If the app has speech synthesis available, optionally read it aloud with a deliberately robotic voice; otherwise text only.
- Do not reproduce real song lyrics. Parody the *style*, write fresh words.

### 4. Wandering around
- The pet occasionally **strolls over and sits on a corner of the active window**, then sighs (speech bubble: "*sigh*").
- Medium effort: needs position tracking of the host window or container, simple sprite or CSS movement, and an idle timer.
- Cooldown between visits (e.g. every few minutes), randomized, so it's an ambush and not a constant.
- Must never cover important controls permanently. It should sit at a corner and be draggable or dismissable.

### 5. "Helpful" assistant
- Greets with: "Looks like you're trying to do something. Want help?"
- Whatever the user answers, the reply is some variant of **"No. Figure it out."**
- Variants for variety: "Have you tried reading the error message? Wild concept." / "I could help. I won't."
- Optional rare twist (about 1 in 20): gives a *slightly* useful hint, wrapped in insult-free sarcasm. Keeps users guessing.

### 6. Browser toolbar
- A **fake toolbar inside the pet's own window**: buttons that do nothing useful.
- Required buttons: **"Panic"** and **"Blame Intern"**. Suggested extras: "Turn It Off And On", "Works On My Machine", "Add More Toolbars".
- Each button triggers a canned reaction (animation, speech bubble, fake alert), never a real action.
- "Panic" can shake the pet window and flash red. "Blame Intern" shows a fake incident report naming a fictional intern.

### 7. Nagging prompts
- Periodically asks: **"Rate me 5 stars!"** with a star-rating widget.
- Joke mechanic: **whichever star the user clicks, it becomes 5 stars.** (Hover or click on 1 star animates up to 5.)
- Show a smug "Thanks for your honest feedback!" afterward.
- Rating is not stored or sent anywhere. Purely a gag.

### 8. Tracking you ("Surveillance report")
- A fake-creepy report that summarizes the user's activity with deadpan commentary. Example: **"You opened YouTube 4 times. Riveting."**
- **Privacy rules (non-negotiable):**
  - Data stays **stored only locally** (e.g. localStorage / local file). Never transmitted anywhere.
  - Track only coarse, low-sensitivity signals the app can see for itself (e.g. how many times *this tool* was opened, how many buttons were clicked, session length), unless the user explicitly opts in to more.
  - Make it **opt-in** with an obvious on/off switch, plus a "Delete my data" button.
  - Report is shown only to the user, on demand or on a gentle schedule.
- Commentary is playful, never shaming about anything sensitive (health, finances, relationships, etc.).

## Annoyance budget
The goal is *funny*, not *unusable*. Build these controls in from the start:
- **Global frequency slider** ("Annoyance level: Mild / Spicy / Unhinged") that scales how often ads, nags, and wandering happen.
- **Mute / Quiet hours / "Leave me alone for 1 hour"** button. (The pet can complain about this, but it must honor it.)
- **Kill switch** that fully closes the pet. It may guilt-trip the user ("I thought we had something") but must actually exit.
- No sound by default. Never autoplay audio.

## Safety and guardrails
- Everything is **harmless and satirical**: no real malware behavior, no real ads, no real tracking, no persistence tricks, no hidden processes, no blocking the user from closing it. We're parodying adware, not building it.
- No data leaves the device. No external requests except any the user explicitly configures (e.g. an LLM API for generating songs or facts).
- If a user seems genuinely stuck, upset, or asks something serious, the pet drops the bit briefly and answers sincerely. Humor is for fun situations only.
- Keep content PG: nothing hateful, no real people mocked, no sexual content.

## Suggested build order
1. Easy wins first: helpful-assistant ("No. Figure it out."), fake CS facts, fake ads, toolbar, star-rating gag, singing.
2. Add the annoyance slider and kill switch.
3. Then the medium-effort features: wandering/sighing, and the local-only surveillance report with opt-in and delete.

## Instructions for Claude when working on this project
- Treat this document as the source of truth for scope and tone.
- Keep the code simple and easy to modify. Small, self-contained modules per feature are preferable.
- When writing jokes, ads, facts, or songs, produce **many varied options** in a data array so the app can randomize.
- Ask before adding any feature that would collect more than the coarse local signals listed above.
