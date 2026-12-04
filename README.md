# CrashOut — Dumb Ways to Procrastinate

A **Dumb Ways to Die**–inspired To-Do app that nags you out loud with **ElevenLabs** voices if you don't finish your tasks in time. You get **3 Bean Lives**—ignore 3 nags and the app goes into **TOTAL CRASHOUT!**. Created as our entry for the Commit Athens hackathon

---
## Contributors
| Name |
|------|
| Markos Theocharis |
| Marilena Kosma |
| Apostolos Magklaras |
| Nikos Kollaros |

## Features

- **6 Voice Personalities (ElevenLabs TTS):** Pick who holds you accountable—each with a distinct voice, custom lineless Bean character, color palette, and escalating attitude.
- **Dynamic Task-Specific Nags (Gemini + Fallback):** Uses `gemini-3.5-flash-lite` to roast you about the exact task you're avoiding, with automatic pre-written template fallbacks and browser `speechSynthesis` fallback if API keys aren't configured.
- **3 Bean Lives → TOTAL CRASHOUT!:** Every missed timer (or **Nag Now** click) costs 1 Bean life. At `0 / 3` lives, a full-screen animated **TOTAL CRASHOUT!** headline slams onto your Bean, squishing it flat—complete with a **Replay Crash** and **Try Again (3 Fresh Lives)** button.
- **Obnoxious Countdown Escalation:** As a task gets closer to zero:
  - **Warning (≤10s / ≤40% left):** Sky shifts to warning yellow, Bean sweats and wiggles, progress bar warns you.
  - **Panic (≤5s left):** Sky flashes pink-red with a siren overlay, a bouncing top alert bar yells at you, Bean & task cards shake aggressively, and escalating Web Audio alarm beeps count down each second.
- **Demo-Ready:** Short countdown presets (`10s`, `20s`, `30s`, `1m`, `5m`), a **Nag Now** button on every task, queued non-overlapping audio playback, and `localStorage` persistence.

---

## Personalities

| Personality | Voice Name | Vibe |
| --- | --- | --- |
| **Happy** | Pip | Relentlessly cheerful hype-machine |
| **Sad** | Eeyore | Disappointed, sighing guilt-tripper |
| **Supportive** | Maya | Warm, gentle accountability coach |
| **Jealous / Passive-Aggressive** | Chloe | Sarcastic, petty, *"must be nice"* energy |
| **Angry** | Blaze | Zero-patience megaphone drill sergeant |
| **Micromanaging Boss** | Marcus | *"Circling back, per my last email"* |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS, Google Fonts (`Boogaloo`, `Capriola`, `Sono`), Material Symbols
- **Backend:** Express 5 (Node 24 native TypeScript) proxied at `/api`
- **Voice:** ElevenLabs Text-to-Speech REST API (`eleven_flash_v2_5`)
- **Nag Generation:** Google Gemini REST API (`gemini-3.5-flash-lite`) with built-in template fallbacks
- **Audio Escalation:** Web Audio API countdown beeps + queued `HTMLAudioElement` playback

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and add your keys:
```bash
cp .env.example .env
```

```env
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
ELEVENLABS_MODEL_ID=eleven_flash_v2_5
PORT=3001
```
> **Note:** Even without API keys, the app still runs using built-in personality templates and browser `speechSynthesis`.

### 3. Run frontend + backend together
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001` (proxied automatically via `/api`)

### 4. Production build
```bash
npm run build
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/nag` | Generates nag text (Gemini or template) and returns `audio/mpeg` from ElevenLabs (with `X-Nag-Text` header), or JSON fallback if unconfigured. Body: `{ task, personality, level?, voiceId? }` |
| `POST` | `/api/nag/text` | Generates nag text only (great for testing prompts without using ElevenLabs credits) |
| `GET` | `/api/nag/personalities` | Lists all 6 personality configurations |
| `GET` | `/api/nag/voices` | Lists available voices from your ElevenLabs account |
| `GET` | `/api/nag/health` | Returns server status and whether ElevenLabs & Gemini keys are configured |

---

## Project Structure

```text
crashout/
├── server/
│   ├── index.ts                 # Express API server (port 3001)
│   ├── routes/nag.ts            # /api/nag endpoints
│   └── services/
│       ├── elevenlabs.ts        # ElevenLabs TTS + voice listing
│       └── nagText.ts           # Gemini nag generator + template fallback
├── src/
│   ├── config/personalities.ts  # 6 personalities, voice IDs, prompts & templates
│   ├── types/todo.ts            # Shared TypeScript interfaces
│   ├── services/nagApi.ts       # Frontend client for /api/nag
│   ├── hooks/
│   │   ├── useTodos.ts          # Task CRUD, timers, escalation & localStorage
│   │   └── useAudioQueue.ts     # Non-overlapping audio queue + mute/stop
│   ├── utils/countdownBeep.ts   # Escalating Web Audio countdown beeps
│   ├── components/
│   │   ├── BeanAvatar.tsx       # Reactive lineless SVG Bean character
│   │   ├── NagBanner.tsx        # ElevenLabs Voice Stage + speech bubble
│   │   ├── PersonalityPicker.tsx# 6-personality voice selector
│   │   ├── TaskForm.tsx         # Add task + demo timer presets
│   │   ├── TaskList.tsx         # Checklist with urgency bars & Nag Now
│   │   └── CrashoutScreen.tsx   # Full-screen animated TOTAL CRASHOUT! overlay
│   ├── App.tsx                  # 3-lives state, urgency & layout
│   └── index.css                # Dumb Ways animations & theme styles
├── .env.example
└── vite.config.ts               # /api proxy to localhost:3001
```

