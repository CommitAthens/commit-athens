# 👵 Γιαγιά Φρόσω — Scammer Hall of Shame

*Commit Athens hackathon, 04/12/2026. Theme: build the most ridiculous thing.*

Scammers call grandparents pretending to be a grandchild in trouble, the police or the bank.
**Yiayia Froso picks up instead.** She is an AI voice agent: 86 years old, from Peristeri,
slow, a little deaf, endlessly chatty. She never gives anything real, and she wastes as much
of the scammer's time as she can:

- She hears «IBAN» as «Γιάννης» and «κωδικός» as «κοκκινιστός».
- She starts stories about her late Σταύρος, Ζιζή the cat and Κούλα next door, and never finishes them.
- She reads out her "card" digit by digit until it turns out to be her ΟΑΣΑ card. Her PIN is «τα γενέθλια της Ζιζής».
- She leaves the phone because «χτυπάει το κουδούνι», then comes back asking who is calling.

Real family still gets through:

1. **Whitelist:** calls from family numbers are routed by the phone system straight to the real grandparent. Froso never answers them.
2. **Secret word:** a caller who says «μουσακάς» is transferred to the real grandparent. Froso never says the word herself, so a scammer cannot trigger the transfer by repeating her.

Every call shows up live on the **Scammer Hall of Shame** screen:
- total scammer time wasted, ticking during a call;
- for each call: the scam they tried, what they wanted, the fake details Froso gave, her best line, and how frustrated the scammer got.

📞 **Call her: +30 210 014 0931**

## How it works

```
Caller ──► Zadarma number ──► PBX scenario
                                 ├─ caller on whitelist ──► real grandparent's phone
                                 └─ everyone else ───────► ElevenLabs agent «Γιαγιά Φρόσω»
                                                              ├─ says «μουσακάς» ──► transfer (conference) to the real grandparent
                                                              └─ otherwise: wastes the scammer's time
                                                                     │
                                       post-call analysis (data collection)
                                                                     ▼
                     YiayiaFroso (.NET 10) polls ElevenLabs ──► /api/calls ──► Hall of Shame screen
```

- **Voice agent:** ElevenLabs Agents. The voice was designed from a text description («very old Greek grandmother, shaky…»). The model is `eleven_v4_turbo` with expressive tags ([coughs], [sighs]). Speech recognition is Scribe realtime; the LLM is DeepSeek. Her prompt and rules are in [`agent/prompt.md`](agent/prompt.md).
- **Telephony:** a Greek Zadarma number. A PBX scenario sends whitelisted callers to the family first. Other calls go to an extension that forwards to the ElevenLabs SIP URI.
- **Analysis:** ElevenLabs data collection ([`agent/data_collection.json`](agent/data_collection.json)) extracts the scam type, the fake details, the funniest quote and the scammer's frustration from every call.
- **Backend + screen:** [`src/YiayiaFroso`](src/YiayiaFroso) is an ASP.NET Core minimal API. A background service polls ElevenLabs every second, `/api/calls` returns the board, and `wwwroot/index.html` is the big screen.

## Meme machine

- 📸 **Meme** on every call card makes a 1080×1080 Impact-text meme of the call (scam type on top, Froso's best line at the bottom) and downloads it as a PNG.
- When a call ends: «SCAMMER DEFEATED» stamp, airhorn, and deal-with-it shades drop onto the granny.
- During a call: siren, doge words («such scam», «much γεμιστά», «very ΟΑΣΑ»), Froso's lines in bubbles.
- Stage keys: `m` meme of the latest call, `a` alarm, `s` stamp, `d` shades, `h` airhorn, `r` rain, `c` Ζιζή the cat, `b` bubble.

## Run

```bash
export ELEVENLABS_API_KEY=...          # or put it in ~/.elevenlabs-key
cd src/YiayiaFroso
dotnet run                             # http://localhost:8787
```

Optional settings: `FROSO_AGENT_ID` (the agent to read) and `FROSO_SINCE` (ignore calls before this time).

Create the agent:

```bash
cd agent
GRANNY_REAL_PHONE=+30... python3 build_agent.py <voice_id> "<whitelist numbers>"
# then POST agent.json to /v1/convai/agents/create and PATCH data_collection.json into it
```

## Team

Built in one evening at Commit Athens. 🎈
