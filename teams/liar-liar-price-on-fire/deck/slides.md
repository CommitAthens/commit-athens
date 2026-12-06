---
theme: none
title: "Liar Liar Price on Fire: how it works"
info: A two-minute tour of Liar Liar Price on Fire, the voice haggling game.
aspectRatio: 16/9
canvasWidth: 1280
fonts:
  provider: none
  sans: Archivo
  mono: IBM Plex Mono
drawings:
  enabled: false
transition: fade
layout: full
---

<div class="hero">
  <figure class="hero-shot">
    <img src="/images/bargaining.jpg" alt="A live bargaining round: Kostas drops the umbrella from €30 to €24" />
  </figure>
  <aside class="hero-side">
    <div class="wordmark">Liar Liar<br/><span>Price on Fire</span></div>
    <p class="hero-line">Haggle out loud with a market vendor.</p>
    <div class="rule"></div>
    <div class="kicker">One sentence, one turn</div>
    <div class="quote">“That handle’s scratched. I’ll give you twelve.”</div>
    <div class="move mono">€30 <span class="arrow">→</span> €24</div>
    <div class="saved mono">▼ €6.00 · 20.0%</div>
  </aside>
</div>

<!--
This is Liar Liar Price on Fire. You stand at a market stall and haggle with a 3D vendor, out loud. Here I pointed out the scratched handle and offered twelve euros; Kostas came down from thirty to twenty-four.
-->

---
layout: full
---

<div class="split">
  <div class="split-text">
    <div class="kicker">How you play</div>
    <h1>Four steps, one deal</h1>
    <ol class="steps">
      <li><b class="mono">01</b><div><h3>Pick a market and an item</h3><p>Athens, Istanbul, Taipei, Lisbon. Twelve items, each vendor with their own voice and temper.</p></div></li>
      <li><b class="mono">02</b><div><h3>Hold SPACE and talk</h3><p>Or type. Point out flaws, lowball, buy in bulk.</p></div></li>
      <li><b class="mono">03</b><div><h3>Watch the price move</h3><p>Live price chart, patience meter and transcript.</p></div></li>
      <li><b class="mono">04</b><div><h3>Accept or walk away</h3><p>Walking can earn a last offer. Every round ends on a receipt.</p></div></li>
    </ol>
  </div>
  <figure class="shot"><img src="/images/selector.jpg" alt="Market and item selector" /></figure>
</div>

<!--
You pick one of four markets and an item, then hold space and talk, or just type. The price chart and his patience update every turn. When you are happy, accept, or walk away and see if he calls you back.
-->

---
layout: full
---

<div class="pad">
  <div class="kicker">It hears how you say it</div>
  <h1>Words set the price. Delivery nudges it.</h1>
  <div class="cols3">
    <div class="card">
      <h3>Voice readout</h3>
      <p>Pace, volume and tone, measured in your browser after each spoken turn.</p>
      <img class="readout" src="/images/voice-readout.jpg" alt="Voice readout: Pace Steady, Volume Normal, Tone Firm, Sounds relaxed estimate" />
    </div>
    <div class="card">
      <h3>Facecam</h3>
      <p>Optional and off by default. Reads your expression on the device.</p>
      <div class="chips"><span>Smiling</span><span>Raised eyebrows</span><span>Frowning</span><span>Neutral</span></div>
    </div>
    <div class="card">
      <h3>The vendor reacts</h3>
      <p>A firm “final offer” lands harder. Say it with a laugh and he teases you and holds.</p>
      <div class="cmp mono"><div><span>Firm final offer</span><b class="green-t">+8%</b></div><div><span>Plain final offer</span><b>+4%</b></div><div><span>Laughing final offer</span><b class="red-t">teased</b></div></div>
      <p class="fine mono">Delivery moves patience by ±2 at most.</p>
    </div>
  </div>
</div>

<!--
The game also listens to how you speak: pace, volume and tone, plus your expression if you turn the camera on. A steady final offer is taken seriously; a giggling one gets teased. But it only nudges: your actual argument still drives the price.
-->

---
layout: full
---

<div class="pad">
  <div class="kicker">Under the hood</div>
  <h1>One turn, in five steps</h1>
  <div class="flow">
    <div class="node"><span class="n mono">1</span><h3>You speak</h3><p>Push-to-talk, or type</p></div>
    <div class="node"><span class="n mono">2</span><h3>Speech to text</h3><p>ElevenLabs Scribe</p></div>
    <div class="node brass"><span class="n mono">3</span><h3>Engine sets the price</h3><p>Server, one room per round</p></div>
    <div class="node"><span class="n mono">4</span><h3>AI writes the line</h3><p>Language model in character</p></div>
    <div class="node"><span class="n mono">5</span><h3>Vendor speaks</h3><p>ElevenLabs voice + lip-sync</p></div>
  </div>
  <div class="stack">
    <span>TanStack Start</span><span>Cloudflare Workers</span><span>Durable Objects</span><span>Three.js vendor</span><span>Rork AI gateway, keys server-side</span>
  </div>
</div>

<!--
Here is one turn. Your voice becomes text. The server's bargaining engine decides the new price. Then a language model writes the vendor's line in character, and a voice model speaks it while his mouth follows the audio. All AI keys stay on the server.
-->

---
layout: full
---

<div class="split even">
  <div class="split-text">
    <div class="kicker">The key rule</div>
    <h1>The AI talks.<br/><span class="brass-t">The engine decides.</span></h1>
    <ul class="ticks">
      <li>The engine owns prices, patience, bundles and the score.</li>
      <li>Each vendor has a secret floor, hidden until the receipt.</li>
      <li>The AI may not write numbers. It writes <code>{price}</code> and the engine fills it in.</li>
    </ul>
  </div>
  <div class="calc mono">
    <div class="calc-h">Umbrella · Monastiraki</div>
    <div class="row"><span>Asking</span><span>€30.00</span></div>
    <div class="row"><span>Secret floor</span><span class="brass-t">€16.00</span></div>
    <div class="row"><span>Gap</span><span>€14.00</span></div>
    <div class="row"><span>Base concession</span><span>30%</span></div>
    <div class="row"><span>Real flaw named</span><span>+13%</span></div>
    <div class="row total"><span>€14 × 43% ≈ €6</span><span class="green-t">€24.00</span></div>
  </div>
</div>

<!--
The most important design choice: the AI never sets a price. It reads what you meant and writes the words. The engine does the maths: here, a real flaw added thirteen percent to his usual concession, so he moved six euros. The AI can't even type a number; it leaves a placeholder.
-->

---
layout: full
---

<div class="pad">
  <div class="kicker">Built to hold up</div>
  <h1>Reliable and private</h1>
  <div class="cols2">
    <div class="card tall">
      <h3>Reliable</h3>
      <ul class="ticks">
        <li>One Cloudflare Durable Object per round keeps its state.</li>
        <li>Retrying a turn never repeats a concession.</li>
        <li>If AI is down, a labelled demo mode takes over.</li>
        <li>Typing always works, mic or no mic.</li>
      </ul>
    </div>
    <div class="card tall">
      <h3>Private</h3>
      <ul class="ticks">
        <li>The camera picture never leaves the browser.</li>
        <li>Recordings are sent only to be transcribed, never stored.</li>
        <li>No accounts, nothing to sign in to.</li>
        <li>Round history stays on your device.</li>
      </ul>
    </div>
  </div>
</div>

<!--
Each round lives in its own small server room, so a network retry can't give you a double discount. If the AI services fail, a clearly labelled demo mode keeps the game playable. And it's private: no accounts, the camera stays in the browser, and recordings are only transcribed.
-->

---
layout: full
---

<div class="split">
  <div class="split-text">
    <div class="kicker">The receipt</div>
    <h1>See what you left on the table</h1>
    <div class="score">
      <div class="big mono">43</div>
      <div><div class="lbl">score / 100</div><div class="fine mono">100 × (30 − 24) / (30 − 16)</div></div>
    </div>
    <ul class="ticks">
      <li>The vendor’s floor is revealed: <b class="mono">€16</b>, so <b class="mono red-t">€8</b> was left on the table.</li>
      <li>Tap any chart point to replay what you said and how he answered.</li>
    </ul>
    <div class="cta mono">bargain-io.rork.app</div>
  </div>
  <figure class="shot"><img src="/images/receipt.jpg" alt="Deal receipt with score 43 and turn replay" /></figure>
</div>

<!--
Every round ends with a receipt. The floor is revealed, so you see how much room was left: here eight euros, a score of forty-three. Tap any point to replay that turn. Try to beat it at bargain-io dot rork dot app.
-->
