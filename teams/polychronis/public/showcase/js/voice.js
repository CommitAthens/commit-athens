// Polychronis, the concierge in the corner. Speech uses the browser's own voice
// as a stand-in for ElevenLabs. Audio tags like [whispers] are shown, not spoken.
(() => {
  const { U } = PC;
  let dock, bubble, textEl, token = 0;
  const waves = new Map();

  const fmt = (t) => t.replace(/\[([^\]]+)\]/g, "<em>[$1]</em>");

  function setLine(t) {
    if (!textEl) return;
    bubble.classList.add("swap");
    setTimeout(() => { textEl.innerHTML = fmt(t); bubble.classList.remove("swap"); }, 220);
  }

  function waveStart(el) {
    if (!el) return;
    if (!el.children.length) el.innerHTML = "<i></i>".repeat(28);
    clearInterval(waves.get(el));
    waves.set(el, setInterval(() => {
      const now = performance.now();
      [...el.children].forEach((b, k) => { b.style.height = `${4 + Math.random() * 34 * (0.6 + 0.4 * Math.sin(k * 0.5 + now * 0.01))}px`; });
    }, 90));
  }
  function waveStop(el) {
    if (!el) return;
    clearInterval(waves.get(el));
    [...el.children].forEach((b) => (b.style.height = "4px"));
  }

  function speak(text, o = {}) {
    const my = ++token;
    const clean = text.replace(/\[[^\]]+\]/g, "").replace(/\s+/g, " ").trim();
    if (o.show !== false) setLine(text);
    dock.classList.add("speaking");
    waveStart(o.wave);
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (my === token) dock.classList.remove("speaking");
      waveStop(o.wave);
      if (o.onend) o.onend();
    };
    // The real voice first: our /api/tts (ElevenLabs v4, audio tags acted, when keys are set). In stub
    // mode it answers with a silent clip, so the browser's own voice takes over, as before.
    const browser = () => {
      if (my !== token) return done();
      const ss = window.speechSynthesis;
      if (!ss || !window.SpeechSynthesisUtterance) { setTimeout(done, 700 + clean.length * 55); return; }
      try {
        ss.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.rate = o.rate || 1; u.pitch = o.pitch || 1;
        u.onend = done; u.onerror = done;
        ss.speak(u);
        setTimeout(() => { if (!ss.speaking && !ss.pending) done(); }, 1800);
        setTimeout(done, 1500 + clean.length * 95);
      } catch (e) { setTimeout(done, 700 + clean.length * 55); }
    };
    if (window.__pcAudio) { window.__pcAudio.pause(); window.__pcAudio = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    fetch("/api/tts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, respectMode: !!(PC.state && PC.state.respect) }),
    })
      .then(async (r) => {
        if (!r.ok || r.headers.get("x-ai-mode") === "stub" || !(r.headers.get("content-type") || "").startsWith("audio")) throw new Error("no tts");
        const url = URL.createObjectURL(await r.blob());
        if (my !== token) { URL.revokeObjectURL(url); return done(); }
        const a = (window.__pcAudio = new Audio(url));
        a.onended = a.onerror = () => { URL.revokeObjectURL(url); done(); };
        await a.play();
      })
      .catch(browser);
  }

  function chapterLine() {
    const ch = PC.CHAPTERS[Math.max(0, PC.state.chapter)];
    return PC.state.respect ? ch.calm : ch.say;
  }

  function init() {
    dock = U.$("#dock"); bubble = U.$("#dockBubble"); textEl = U.$("#dockText");
    U.$("#dockAvatar").addEventListener("click", () => speak(chapterLine(), { pitch: 0.9, rate: 0.98 }));
  }

  PC.voice = { init, speak, setLine, chapterLine, waveStart, waveStop };
})();
