# Polychronis: Master Plan

Dec 4, 2026 · @gribonoff · based on "Rites of Passage: Hackathon Master Plan"

## The name

**Polychronis** (Πολυχρόνης) is a Greek name that means "long-lived". It comes from the *Polychronion*, the "many years" hymn that Greeks sing at baptisms, weddings and name days. So the name already contains the product: one wish, sung at every ceremony of your life. The joke writes itself for the last ceremony too: "Polychronis. Many years. Then, when it's time, a very nice send-off."

**Polychronis is also the character.** He is the voice concierge: a warm, five-star Greek host who plans your baptism, wedding and funeral out loud, with a cast of AI voices. Users talk to Polychronis, he looks at their face, and he acts on the screen while he talks.

**One-line pitch:** "Talk to him. Smile at him. Polychronis plans every ceremony of your life. For many years."

The three ceremonies keep their old names as sections of the app: **Hatch** (baptism), **Match** (wedding), **Dispatch** (funeral). This is old British newspaper slang for the births, marriages and deaths column.

## What changed from Rites of Passage

| Before | Now | Why |
| --- | --- | --- |
| Brand "Hatch, Match & Dispatch" | Brand "Polychronis", sections Hatch, Match, Dispatch | A person, not a newspaper column. The Concierge has a name and a face. |
| Concierge with no identity | Polychronis is the host, with one consistent voice | Judges remember a character. Every screen is "his". |
| Real AI or nothing | **Three modes for every AI call: live, cached, stub** | The demo runs with no Wi-Fi and no API key. Tests run in CI. |
| "Fake-it-honestly" left implicit | Each vision score is a pure, tested function | Tester can prove the math. Reviewer can read it. |
| 6 agents, 2 people, folder split | 4 roles: coordinator, implementer, tester, reviewer | One code writer means no merge conflicts. Quality comes from tests and review. |
| No "done" checks | Every task in `docs/TASKS.md` has acceptance checks | Agents know when to stop. |
| Respect Mode as a toggle only | Respect Mode is a global state that every text and voice source reads | One switch really changes everything, which we can test. |

## The concept

**One smart idea:** your face gets a voice. The camera reads your face, and ElevenLabs Voice Design turns that reading into a brand-new voice. Every joke in the app is performed, not written.

**Three hero moments, one per ceremony (this is all we build):**

| Ceremony | What you see | What you hear |
| --- | --- | --- |
| Hatch (baptism) | Baby photo next to both grandpas. Polychronis decides which grandpa the baby looks like. | The baby "at 30", in a designed voice, thanking the winning grandpa for the name. |
| Match (wedding) | Camera on the room. The Aunt Detector boxes the aunts. | A designed aunt voice asks a judge "[mischievously] And when is YOUR turn?" |
| Dispatch (funeral) | Your face matched to a coffin and a soil, like booking a luxury trip. | A sommelier voice narrates your soil, then your eulogy plays in your own cloned voice, over a send-off song from Eleven Music. |

## ElevenLabs at the core

Voice is the interface. Remove ElevenLabs and the app stops working.

| ElevenLabs product | Where we use it | What judges see and hear |
| --- | --- | --- |
| ElevenAgents | Polychronis, the concierge you talk to | Live conversation on stage |
| Agent client tools | `scanFace`, `showMatch`, `playVerdict`, `bookItem`, `setCeremony`, `setRespectMode` | Talking changes the screen |
| Eleven v4 TTS + audio tags | Every verdict is acted: `[gasps]`, `[whispers]`, `[sobbing dramatically]` | Emotion, not a robot reading |
| Voice Design | Face-to-Voice, the aunt voice, the baby-at-30 voice | Camera and voice tied together |
| Instant Voice Cloning | Your eulogy in your own voice, from a 30-second sample | The wow moment |
| Text to Dialogue | Best man speech, heckled by two relatives | Several speakers in one clip |
| Sound Effects + Eleven Music | Match chime, church bells, a 20-second send-off song | Full audio production |

**Polychronis system prompt:**

```
You are Polychronis, the concierge of a five-star ceremony planner for baptisms (Hatch), weddings (Match) and funerals (Dispatch).
Speak warmly, like a Greek luxury hotel host who has seen every family drama. Be funny about rituals and relatives, never about death or grief.
Keep each turn under 25 words. Use audio tags for emotion.
Act with tools: setCeremony to open a section, scanFace when the user is ready, showMatch to show a result, playVerdict to perform it, bookItem to book.
If Respect Mode is on, drop all jokes and speak gently and briefly.
```

**Ethics line for the pitch:** cloning is opt-in and only of your own voice, face data never leaves the browser, and Respect Mode turns all jokes off.

## Tone: ridiculous, smart, never macabre

- We laugh at rituals, relatives and bureaucracy. Never at death, grief or the person who died.
- Dispatch is a luxury travel brand: "your final vacation". Spa brochure, not horror movie.
- Pastel palette: Hatch baby blue, Match champagne pink, Dispatch calm lavender. No black, no skulls, no blood.
- Copy does the comedy: "Your forever home, now with ocean views." "Rated 4.9 by people who will never leave a review."
- Dispatch is planned by you, for you. Jokes land on yourself, never on someone else's loss.
- Relatives are the villains: nosy aunts, competing grandpas, envelope-counting uncles.

## Architecture

```
Browser (Next.js app)
├── Polychronis panel        ElevenAgents widget or text fallback, registers client tools
├── Tool bus                 one place where tool calls change app state (ceremony, match, booking)
├── Vision (lib/vision)      camera → landmarks → Persona; pure scoring functions; never uploads images
├── Matching (lib/match)     cosine similarity Persona ↔ Item tags
└── Screens                  /hatch  /match  /dispatch  /checkout

Server routes (app/api)
├── /api/verdict             LLM → Verdict JSON
├── /api/tts                 ElevenLabs v4 TTS with audio tags
├── /api/voice-design        persona description → voice id
├── /api/clone               30 s sample → voice id (opt-in)
└── /api/music, /api/sfx     send-off song, chimes

Every server route has 3 modes, chosen by env: live (real API), cached (files in public/cache), stub (deterministic fake).
```

## Shared types

```ts
type Ceremony = "hatch" | "match" | "dispatch";
type Persona = { smile: number; elegance: number; drama: number; energy: number; ageBand: string };
type Item = { id: string; category: Ceremony; kind: string; name: string; tags: Record<string, number>; image: string; blurb: string; price?: number };
type Verdict = { headline: string; tastingNote: string; badge: string };
```

## How the vision works

Real computer vision produces real numbers; an LLM turns them into confident, funny verdicts.

1. Camera captures a frame in the browser. A photo upload works too (stage backup).
2. MediaPipe Face Landmarker gives landmarks and blendshapes.
3. Pure functions turn them into a Persona: `smile` from mouth blendshapes, `drama` from brow raise, `elegance` from face proportions, `energy` from eye openness.
4. Matching = cosine similarity between Persona and each Item's tags.
5. Top match + Persona go to `/api/verdict`, which returns a Verdict.

Hero scores:

- **Aunt Detector** = estimated age band + "gaze intensity" (brow and eye landmarks), thresholded into a score.
- **Grandpa Resemblance** = landmark-geometry distance between the baby and each grandpa. Real math, ridiculous use.

## 3-minute demo script

1. **Hook (0:00).** "Polychronis, I have three ceremonies this year." He answers and opens the camera.
2. **Face-to-Voice (0:20).** "Smile for me, darling." FaceScan runs, Voice Design makes a voice, the app plays "what your face sounds like".
3. **Hatch (0:45).** Baby photo and two grandpas. Verdict, then the baby "at 30" thanks the winning grandpa.
4. **Match (1:05).** Camera on the judges. Aunt Detector boxes one, the aunt voice asks "And when is YOUR turn?". 10 seconds of the heckled best man speech.
5. **Dispatch (1:40).** Coffin Match, Soil Sommelier, eulogy in the presenter's cloned voice over the send-off song. Checkout: "Departure date: TBD (hopefully never)." Flip Respect Mode live: same voice, now gentle.
6. **Close (2:30).** "Everything you heard was ElevenLabs. Polychronis: for every ceremony of your life. Many years."

## Build workflow: 4 agents

| Role | Tool | Does | Writes to |
| --- | --- | --- | --- |
| Coordinator | Claude Code | Owns `docs/TASKS.md`, hands out tasks, merges branches to `main`, settles disputes | `docs/`, `main` merges |
| Implementer | Codex | Builds features, one task at a time | branch `impl`, all app code |
| Tester | Antigravity (agy) | Writes unit tests (Vitest) and e2e tests (Playwright) from each task's acceptance checks, runs them, reports failures | branch `tests`, only `tests/` |
| Reviewer | Antigravity (agy) | Reviews each finished task against the plan, tone rules and code quality; writes findings | `docs/reviews/` only |

Loop per task: Coordinator posts task → Implementer builds on `impl` while Tester writes tests on `tests` from the same acceptance checks → Coordinator merges both → Tester runs the suite → Reviewer reviews → Implementer fixes → Coordinator marks the task done.

## Business model

- Booking commission on venues, caterers, priests, florists and funeral homes.
- Premium vendor placement in the Swipe Deck.
- **Lifetime Pass:** one subscription from baptism to Dispatch. Funeral pre-planning is already a real, paid industry.
- B2B white label: venues and funeral homes put Polychronis on their own sites.

## Risks

| Risk | Answer |
| --- | --- |
| "Funerals are too dark" | Respect Mode, self-planning only, jokes on rituals not death. Toggle it live. |
| Face data privacy | Face processing stays in the browser. Nothing is stored or sent. |
| Camera fails on stage | Photo upload mode and a backup video. |
| API slow or offline | Cached mode for every demo step. |
| Too many features | Three hero moments; the rest are static screens. |

## Backlog (not built, good for slides)

GodparentMatch with "Gift Reliability Score", Name Roulette, BestManMatch, Divorce Forecast, BachelorRoulette, Dance-Off Scanner, Plot on Airbnb with reviews by the cemetery cat, AR coffin try-on, Mourner Marketplace, Cry-o-Meter, Envelope Ledger (OCR), Guest Radar, Life Timeline.
