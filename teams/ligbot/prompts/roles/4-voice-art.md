# Role 4: Voice + art

You own how the nuisance sounds and looks. Work fast.

## First
1. `git pull --rebase`. Read `CLAUDE.md`, `context/BRIEF.md` (the character section matters most).
2. Claim task 4 in `context/TASKS.md`, commit, push.

## You own
`app/assets/sprites/`, `app/assets/fillers/`, and the character's name (record it in `context/DECISIONS.md`).

## 1. Voice (first, ~30 min)
- In ElevenLabs, design or pick a voice: smug, theatrical, faintly synthetic, clearly an AI that thinks it's better than you. English.
- Test with: "Oh, you're writing an email. With your little fingers. How brave."
- Put the voice ID in `app/.env` as `ELEVENLABS_VOICE_ID` and share it with the team out of band (never commit keys).
- Record 6–8 short fillers into `app/assets/fillers/*.mp3` (each under 1.5 s): "Ugh. Let me look.", "Hmm. Oh no.", "Wait, wait…", "Sigh.", "Oh, this'll be good.", "Processing your… choices."

## 2. Character art
- An original mascot, not a copy of any existing character. A floating AI creature with a smug face reads well at small size.
- Three transparent PNGs, same size (~256x256): `idle.png`, `talking.png` (mouth open), `smug.png`. Clear silhouette, readable from the back of a room.
- Bonus if time: a 2-frame talking loop (`talking-2.png`).

## Done when
Voice ID shared, fillers and sprites committed. Log progress in `context/log/<you>.md`.
