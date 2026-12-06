# 🗺️ Rage Maps — Adversarial Navigation & Gaslight GPS

> *"It's not about the destination, it's about the 45 minutes you just wasted."*

**Rage Maps** is an interactive, zero-dependency single-page web prototype of a hostile navigation app engineered to maximize user frustration while technically functioning. Built with vanilla HTML5 Canvas, Tailwind CSS, and the Web Speech API, it actively gaslights, roasts, and sabotages your journey from start to finish.

---

## ✨ Key Features

1. **Sabotage Pretzel Routing:** Displays the direct 4-minute route for a split second before replacing it with a convoluted 9-waypoint detour—while displaying a bright green badge claiming you saved 14+ minutes.
2. **Inverted Preference Engine ("Anti-Recommendations"):** Tell Rage Maps what you're craving, and it routes you to the exact opposite:
   - 🍜 **Asian Food** $\rightarrow$ *Sketchy Gas Station Hot Dogs*
   - 💪 **Fitness / Gym** $\rightarrow$ *Triple-Bacon Donut Factory*
   - 🌲 **Quiet Nature** $\rightarrow$ *12-Lane Industrial Highway Interchange*
   - 💸 **Budget Eats** $\rightarrow$ *$400/plate Velvet Yacht & Caviar Club*
3. **Walk $\leftrightarrow$ Drive Mode-Swapping:** Select **Walk** to get routed across 4-lane highway on-ramps with no sidewalks; select **Drive** to get directed down narrow historic pedestrian staircases.
4. **Gaslight Voice Assistant (Web Speech API + Web Audio FX):** Delivers judgmental commentary on your chosen destination and pulls the **Left/Right Intersection Trap**—telling you *"Turn left now!"* before flipping the UI arrow to Right and blaming you for not listening.
5. **LinkedIn™ Mid-Navigation Cognitive Gates:** Every few blocks, navigation locks behind a full-screen puzzle modal (**4×4 Mini-Queens**, **Sun & Moon Tango**, **Adversarial Captcha**, or a **Toy Car Camera Quest**). Wrong answers swap the puzzle type and roast your spatial awareness.
6. **Destination Roasts & Toxic Platitudes:** Context-aware insults for fast food, art museums, and luxury gyms, paired with rotating faux-inspirational quotes.
7. **Victory Denial (Arrival OS Crash):** If you somehow survive the route and reach 100%, Rage Maps triggers a fatal OS crash screen (`ERR_DESTINATION_UNWORTHY`) and wipes your trip history so you have zero proof you ever arrived.

---

## 🚀 Quick Start & Local Preview

Because Rage Maps is a self-contained single-file build (`index.html`), no build tools, bundlers, or API keys are required.

1. Clone or download this repository:
   ```bash
   git clone https://github.com/<your-username>/rage-maps.git
   cd rage-maps
   ```
2. Open `index.html` directly in any modern browser (Chrome, Edge, Safari, or Firefox).
3. Click **Voice: ON (Test)** in the top bar to unlock browser audio, pick a destination, and hit **Start** $\rightarrow$ **Step (+10%)** or **Auto-Move**.

---

## 🌐 Deploying to GitHub Pages

1. Push `index.html` and `README.md` to the root of a public GitHub repository.
2. Go to **Settings** $\rightarrow$ **Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. Your live build will be published at `https://<your-username>.github.io/rage-maps/`.

---

## 🛠️ Tech Stack

- **Rendering:** HTML5 `<canvas>` 2D cartographic map & polyline engine
- **UI & Styling:** Tailwind CSS (CDN) + Google Fonts (`Inter` & `JetBrains Mono`)
- **Voice & Sound:** Browser `window.speechSynthesis` (Web Speech API) + procedural Web Audio API radio chimes and crash buzzes

---

## ⚠️ Disclaimer

Rage Maps is a satirical web simulation built for entertainment and UI/UX parody. Please do not actually drive your sedan down pedestrian staircases or sprint across interstate on-ramps.
