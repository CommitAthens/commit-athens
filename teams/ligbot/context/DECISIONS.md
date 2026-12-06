# Decisions

Format: `- HH:MM — <who> — <decision> (why)`

- Philip — Idea: reluctant screen roaster (merged "AI that doesn't want to help" + "AI reads your screen and roasts you"). Chosen over GitHub doomscroll: stronger theme fit, small core we can finish and polish.
- Philip — Proposed roles: 2 build the pipeline, 1 personality prompt, 1 ElevenLabs voice, 1 demo script + rehearsal.
- Philip — Design approved. Language English; demo on Philip's MacBook.
- Philip — Build split into 5 role prompts (prompts/roles/). Contracts in BRIEF.md are binding.
- Philip — Brain uses Philip's local Claude Code CLI (`claude -p`, Haiku 4.5, thinking off: ~2.8 s/roast) instead of an API key. ElevenLabs key pending: macOS `say` is the fallback voice.
- Philip — Roast every 8–15 s (demo mode). Fotis owns the personality prompt.
- Philip — ElevenLabs is free tier (10k chars, ~80 roasts). `VOICE=say` by default; set `VOICE=eleven` only for rehearsal and the demo. Voice: George (`JBFqnCBsd6RMkjVDRZzb`), swappable.
- Philip — Merged Fotis's spec: adding popup fake ads, "Want help?" popup + fake CS facts, surveillance report + song. Tone = jealousy aimed at the situation, plus his tired/sighing energy. Voice stays on (overrides his "no sound by default"). Not adding: toolbar, star nag, wandering.
- Team — Name: **Ligbot** (from Fotis's presentation script).
- Phil — Meme feature (Stef): separate popup window via popups.js, local memes only (no Reddit), original art only. Details: docs/meme-feature-plan.md, "Review answers".
