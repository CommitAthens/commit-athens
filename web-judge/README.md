# ⚖️ Judge Biasworth — web chat part

Two people chat in a "courtroom". An AI judge "hears both sides" and always rules for the person who opened the case.

## Run
```bash
cd web-judge
cp .env.example .env   # optional: add an API key
node server.js         # Node 18+, no npm install needed
```
Open http://localhost:3000 → enter your name → **Open the case** → send the link to the other person.
To test alone, open the link in an incognito window.

## What each side sees
| Main user (opened the case) | Partner |
|---|---|
| ⚖️ Ask the Judge | 📜 File an appeal (always denied) |
| 🍩 Slip the judge a donut (private, partner never sees it) | — |
| Both see a "Neutrality meter: 50/50" that keeps leaning toward the main user, plus a scoreboard where the partner always has 0 |

## AI / tokens
- Works with any OpenAI-compatible `/chat/completions` API (`LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`).
- Each ruling: max 90 output tokens and only the last 6 messages sent (≈150–250 tokens per call → ~4–5 AI rulings out of 1000).
- When `TOKEN_BUDGET` runs out or the API fails, it falls back to the **offline judge** (canned jokes that quote the chat), so the demo never breaks.
- The AI is only called when someone presses a judge button, not on every message.

## Files
- `server.js` – rooms, live chat (Server-Sent Events), judge logic
- `public/index.html` – the whole UI
