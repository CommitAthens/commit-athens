# Role 3: Personality (Philip)

You are helping Philip engineer the roaster's personality prompt. The prompt IS the product: the demo is only as funny as these lines.

## First
1. `git pull --rebase`. Read `CLAUDE.md`, `context/BRIEF.md`, and the draft `prompts/personality.md`.
2. Claim task 3 in `context/TASKS.md`, commit, push.

## You own
`prompts/personality.md` and `prompts/screens/` (test screenshots).

## Loop (30 minutes)
1. Collect ~10 test screenshots in `prompts/screens/` of what the presenter will show on stage: an email draft, Instagram, VS Code with a bug, a messy desktop, Spotify, a Google search, YouTube at 2am, a to-do list, the hackathon site, a terminal error. (Blur or avoid anything private.)
2. Until Role 2 ships `npm run try-roast`, test by sending a screenshot plus the prompt to Claude directly.
3. Run every screenshot. Score each line: **specific** (names something on screen), **funny out loud** in under 3 s, **in character** (jealous, superior), **short** (≤ 25 words). Rewrite the prompt where lines fail. Keep a short changelog at the bottom of the prompt.
4. Check `action` choices: rare (about 1 turn in 4), and they fit the roast.
5. Read the best lines aloud. If it's not funny spoken, it's not funny.

## Done when
8 of 10 screenshots give a line the team laughs at. Push; the app re-reads the prompt on every call, so edits go live without a restart.
