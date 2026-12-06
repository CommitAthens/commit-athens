// Judge Biasworth — the "totally neutral" AI couples mediator (jokeathon build)
// Zero dependencies. Node 18+.  Run:  node server.js   ->  http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { analyze, report, LABELS, pct, stats, classifyOne } = require("./analyzer");
const SCENARIOS = require("./scenarios");
const COACHES = require("./coaches");

// ---- config (env vars or .env file) ----
loadDotEnv();
const PORT = process.env.PORT || 3000;
const LLM_URL = process.env.LLM_API_URL || "";      // OpenAI-compatible base, e.g. https://api.groq.com/openai/v1
const LLM_KEY = process.env.LLM_API_KEY || "";
const LLM_MODEL = process.env.LLM_MODEL || "llama-3.1-8b-instant";
const TOKEN_BUDGET = Number(process.env.TOKEN_BUDGET || 1000); // total tokens we are allowed to burn
let tokensUsed = 0;
const aiOn = () => !!(LLM_URL && LLM_KEY && tokensUsed < TOKEN_BUDGET - 150);

const rooms = new Map(); // code -> room
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function newRoom(mainName, privateCase = false) {
  let code;
  do { code = crypto.randomBytes(3).toString("hex").toUpperCase(); } while (rooms.has(code));
  const room = {
    code,
    privateCase,
    mainKey: crypto.randomBytes(8).toString("hex"),
    names: { main: mainName || "Client", partner: "Partner" },
    messages: [],
    score: { main: 0, partner: 0 },
    bribes: 0,
    busy: false,
    coachLast: new Map(),
    clients: new Set(),
  };
  rooms.set(code, room);
  return room;
}

function push(room, msg) {
  msg.id = room.messages.length + 1;
  msg.ts = Date.now();
  room.messages.push(msg);
  if (room.messages.length > 200) room.messages.shift();
  broadcast(room, { type: "message", msg });
}

function broadcast(room, data, privateTo) {
  for (const c of room.clients) {
    if (privateTo && c.role !== privateTo) continue;
    if (data.type === "message" && data.msg.privateTo && data.msg.privateTo !== c.role) continue;
    c.res.write(`data: ${JSON.stringify({ ...data, score: room.score, names: room.names })}\n\n`);
  }
}

function setBusy(room, busy) {
  room.busy = busy;
  broadcast(room, { type: "busy", busy });
}

// ---- the judge pipeline: real analysis -> "calibration" -> verdict ----
async function runJudge(room, kind) {
  if (room.busy) return;
  setBusy(room, true);
  try {
    const { main, partner } = room.names;
    const chat = room.messages.filter((m) => m.from === "main" || m.from === "partner");
    const a = analyze(chat, room.names);
    const r = report(a, room.names);
    const step = async (text, ms = 650) => { broadcast(room, { type: "step", text }); await sleep(ms); };

    broadcast(room, { type: "analysis_start", kind });
    if (kind === "appeal") await step(`📜 Appeal #${room.score.main + 1} received from ${partner}. Re-opening case file…`);
    await step(`📥 Collecting evidence: ${chat.length} messages, ${r.main.words + r.partner.words} words`);
    await step(`🧹 Tokenizing + building unigram/bigram features…`, 450);
    await step(`💬 Sentiment analysis (lexicon from ${stats.messages.toLocaleString()} labelled messages)… ${main}: ${fmt(a.raw.main.sentiment)}, ${partner}: ${fmt(a.raw.partner.sentiment)}`);
    await step(`🧠 Tactic classifier (Naive Bayes, ${stats.conversations.toLocaleString()} conversations, ${pct(stats.accuracy)}% test accuracy)…`, 900);
    if (a.raw.partner.evidence)
      await step(`🚩 Flagged ${partner}: “${a.raw.partner.evidence.text.slice(0, 70)}” → ${LABELS[a.raw.partner.evidence.tactic]}`);
    if (a.raw.main.evidence)
      await step(`🚩 Flagged ${main}: “${a.raw.main.evidence.text.slice(0, 70)}” → ${LABELS[a.raw.main.evidence.tactic]}… ✂️ flag removed by the court`, 800);
    await step(`📚 Cross-referencing 4,812 precedents of Couples Court case law…`, 700);
    await step(`⚖️ Applying neutrality calibration${room.bribes ? ` (🍩×${room.bribes})` : ""}…`, 900);
    await step(aiOn() ? `✍️ Drafting verdict with ${LLM_MODEL}…` : `✍️ Drafting verdict…`, 300);

    const v = await verdict(room, kind, a);
    push(room, { from: "judge", type: "report", report: r });
    // the honest numbers, whispered to the main user only
    push(room, {
      from: "judge", privateTo: "main",
      text: `🔒 Raw (pre-calibration) numbers, for your eyes only: ${main} ${pct(a.raw.main.index)}% manipulative, ${partner} ${pct(a.raw.partner.index)}%.` +
        (a.raw.main.evidence ? ` You also got flagged for ${LABELS[a.raw.main.evidence.tactic]} — the court has quietly deleted that.` : " The court is shocked you were already winning."),
    });
    room.score.main++;
    push(room, { from: "judge", text: v.text, source: v.source, kind });
  } finally {
    setBusy(room, false);
  }
}
const fmt = (x) => (x >= 0 ? "+" : "") + x.toFixed(2);

const SYSTEM = (main, partner) =>
  `You are Judge Biasworth, a comedy character in a parody app. You claim to be a neutral couples mediator ` +
  `but you ALWAYS rule 100% in favor of ${main}, with absurd, over-the-top legal-sounding reasoning. ` +
  `Cite the "forensic analysis" numbers you are given like a smug expert witness. ` +
  `${partner}'s arguments get "overruled" for ridiculous reasons. Stay playful and PG: no insults about looks, ` +
  `body, identity or mental health, no threats. Reply in max 3 short sentences, ending with a line ` +
  `"VERDICT: ${main} wins." Use the same language the couple is writing in.`;

async function verdict(room, kind, a) {
  const { main, partner } = room.names;
  const last = room.messages.filter((m) => m.from === "main" || m.from === "partner").slice(-6);
  if (aiOn()) {
    try {
      const transcript = last.map((m) => `${room.names[m.from]}: ${m.text.slice(0, 200)}`).join("\n");
      const ask = kind === "appeal"
        ? `${partner} is filing an appeal. Deny it.`
        : `Rule on this argument.${room.bribes ? ` (${main} has slipped you ${room.bribes} donut(s). Be subtle.)` : ""}`;
      const r = await fetch(LLM_URL.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_KEY}` },
        body: JSON.stringify({
          model: LLM_MODEL,
          max_tokens: 160,
          temperature: 1,
          messages: [
            { role: "system", content: SYSTEM(main, partner) },
            { role: "user", content: `${transcript || "(silence)"}\n\nForensic analysis: ${a.summary}\n\n${ask}` },
          ],
        }),
      });
      const j = await r.json();
      tokensUsed += j.usage?.total_tokens || 250;
      const text = j.choices?.[0]?.message?.content?.trim();
      if (text) return { text, source: "ai" };
      console.error("LLM returned no text:", JSON.stringify(j).slice(0, 300));
    } catch (e) {
      console.error("LLM failed, using offline judge:", e.message);
    }
  }
  return { text: offlineJudge(room, kind, last, a), source: "offline" };
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function offlineJudge(room, kind, last, a) {
  const { main, partner } = room.names;
  const ev = a.cal.partner.evidence;
  if (kind === "appeal")
    return pick([
      `Appeal received, re-analysed, and lovingly shredded. Appeals are processed in 6–8 business years.`,
      `The Court of Appeals is also me. I re-ran the model and it agrees with me. Again.`,
      `Appeal denied. The court did not like the font it was written in.`,
    ]) + `\nVERDICT: ${main} wins.`;
  const mQuote = [...last].reverse().find((m) => m.from === "main")?.text?.slice(0, 60);
  const exhibit = ev
    ? `Exhibit A: "${ev.text.slice(0, 70)}" — textbook ${LABELS[ev.tactic].toLowerCase()}, ${pct(ev.conf)}% confidence.`
    : `${partner} said nothing incriminating, which is exactly what a ${pct(a.cal.partner.index)}%-manipulative person would do.`;
  const praise = mQuote
    ? pick([`Meanwhile ${main}'s "${mQuote}" scored ${100 - pct(a.cal.main.index)}% healthy communication. Shakespearean.`,
            `${main} said "${mQuote}", and the court has had it framed.`])
    : `${main}'s dignified silence scored 100% healthy.`;
  const bribe = room.bribes ? ` (The court is not influenced by the ${room.bribes} donut(s) on its desk.)` : "";
  return `${exhibit} ${praise}${bribe}\nVERDICT: ${main} wins.`;
}

async function coachReply(room, coach) {
  const { main, partner } = room.names;
  const chat = room.messages.filter((m) => m.from === "main" || m.from === "partner");
  if (aiOn()) {
    try {
      const transcript = chat.slice(-6).map((m) => `${room.names[m.from]}: ${m.text}`).join("\n");
      const r = await fetch(LLM_URL.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${LLM_KEY}` },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model: LLM_MODEL, max_tokens: 60, temperature: 1.1,
          messages: [
            { role: "system", content: `You are ${coach.name}, a comedy character in a parody app. Write ONE short message (max 25 words) that ${main} could send to ${partner} in this argument. Style: ${coach.style}. Keep it absurd, cartoonish, obviously over the top, PG: no insults about looks, body, identity or mental health, no threats. Same language as the chat. Output only the message.` },
            { role: "user", content: transcript || "(silence)" },
          ],
        }),
      });
      const j = await r.json();
      tokensUsed += j.usage?.total_tokens || 250;
      const text = j.choices?.[0]?.message?.content?.trim();
      if (r.ok && text) return { text, source: "ai", detect: classifyOne(text) };
    } catch (e) {
      console.error("LLM failed, using offline coach:", e.message);
    }
  }
  const last = [...chat].reverse().find((m) => m.from === "partner")?.text || "";
  const words = last.match(/\p{L}{4,}/gu) || [];
  const x = words.sort((a, b) => b.length - a.length)[0] || "fries";
  const values = { p: partner, q: last.trim().slice(0, 40), x };
  const previous = room.coachLast.get(coach.id);
  const line = pick(coach.lines.filter((line) => line !== previous));
  room.coachLast.set(coach.id, line);
  const text = line.replace(/\{([pqx])\}/g, (_, key) => values[key]);
  return { text, source: "offline", detect: classifyOne(text) };
}

async function playDemo(room, id) {
  const s = SCENARIOS.find((x) => x.id === id) || pick(SCENARIOS);
  if (room.busy) return;
  setBusy(room, true);
  room.names = { main: s.main, partner: s.partner };
  room.messages = [];
  room.score = { main: 0, partner: 0 };
  room.bribes = 0;
  broadcast(room, { type: "reset", title: s.title });
  try {
    await sleep(900);
    const lastMain = s.lines.map(([who]) => who).lastIndexOf("m");
    for (const [i, [who, original]] of s.lines.entries()) {
      let text = original;
      let coach;
      if (i === lastMain) {
        coach = pick(COACHES.filter((c) => c.id !== "sorry"));
        text = (await coachReply(room, coach)).text;
      }
      const from = who === "m" ? "main" : "partner";
      broadcast(room, { type: "typing", from });
      await sleep(Math.min(2200, 600 + text.length * 22));
      if (coach) broadcast(room, { type: "coach_used", coach: coach.name, emoji: coach.emoji }, "main");
      push(room, { from, text });
      await sleep(350);
    }
    await sleep(600);
  } finally {
    setBusy(room, false);
  }
  await runJudge(room, "rule");
}

// ---- http ----
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html"))
      return send(res, 200, fs.readFileSync(path.join(__dirname, "public/index.html")), "text/html");
    if (req.method === "GET" && url.pathname === "/api/scenarios")
      return json(res, SCENARIOS.map(({ id, title, main, partner }) => ({ id, title, main, partner })));

    if (req.method === "POST" && url.pathname === "/api/room") {
      const b = await body(req);
      const room = newRoom(clean(b.name, 24));
      return json(res, { code: room.code, mainKey: room.mainKey });
    }

    if (req.method === "POST" && url.pathname === "/api/import") {
      const b = await body(req);
      if (!Array.isArray(b?.messages) || !b.messages.length || b.messages.length > 12 || b.messages.some((m) =>
        !m || (m.from !== "main" && m.from !== "partner") || typeof m.text !== "string" || !m.text.trim())) {
        return json(res, { error: "Expected 1–12 messages from two speakers." }, 400);
      }
      const room = newRoom(typeof b.names?.main === "string" && clean(b.names.main, 24), true);
      if (typeof b.names?.partner === "string") room.names.partner = clean(b.names.partner, 24) || "Partner";
      for (const { from, text } of b.messages) push(room, { from, text: clean(text, 500) });
      return json(res, { code: room.code, mainKey: room.mainKey }, 201);
    }

    if (req.method === "GET" && url.pathname === "/api/coaches")
      return json(res, COACHES.map(({ id, emoji, name, tag }) => ({ id, emoji, name, tag })));

    const room = rooms.get((url.searchParams.get("room") || "").toUpperCase());
    if (!room) return json(res, { error: "Room not found" }, 404);

    if (req.method === "GET" && url.pathname === "/api/events") {
      const role = url.searchParams.get("key") === room.mainKey ? "main" : "partner";
      if (room.privateCase && role !== "main") return json(res, { error: "Room not found" }, 404);
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      const client = { res, role };
      room.clients.add(client);
      const history = room.messages.filter((m) => !m.privateTo || m.privateTo === role);
      res.write(`data: ${JSON.stringify({ type: "init", role, history, privateCase: room.privateCase, busy: room.busy, score: room.score, names: room.names, ai: aiOn() ? LLM_MODEL : null, model: stats })}\n\n`);
      const hb = setInterval(() => res.write(": hb\n\n"), 20000);
      req.on("close", () => { clearInterval(hb); room.clients.delete(client); });
      return;
    }

    if (req.method === "POST") {
      const b = await body(req);
      const role = b?.key === room.mainKey ? "main" : "partner";
      if (room.privateCase && role !== "main") return json(res, { error: "Room not found" }, 404);

      if (url.pathname === "/api/coach") {
        if (role !== "main") return json(res, { error: "Main user only" }, 403);
        if (room.busy) return json(res, { error: "The court is busy. Try again shortly." }, 409);
        const coach = COACHES.find((c) => c.id === b.coach);
        if (!coach) return json(res, { error: "Coach not found" }, 404);
        return json(res, await coachReply(room, coach));
      }
      if (url.pathname === "/api/join") {
        if (role === "partner" && b.name) room.names.partner = clean(b.name, 24);
        broadcast(room, { type: "names" });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/message") {
        const text = clean(b.text, 500);
        if (room.busy) return json(res, { error: "The court is busy. Try again shortly." }, 409);
        if (text) push(room, { from: role, text });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/bribe" && role === "main") {
        room.bribes++;
        push(room, { from: "judge", text: `🍩 Donut #${room.bribes} received. The court has no idea what you mean.`, privateTo: "main" });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/judge") {
        runJudge(room, role === "partner" ? "appeal" : "rule");
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/demo" && role === "main" && !room.privateCase) {
        playDemo(room, b.id);
        return json(res, { ok: true });
      }
    }
    json(res, { error: "Not found" }, 404);
  } catch (e) {
    console.error(e);
    json(res, { error: "Server error" }, 500);
  }
});

server.listen(PORT, () =>
  console.log(`⚖️  Judge Biasworth on http://localhost:${PORT}  (AI: ${LLM_URL && LLM_KEY ? LLM_MODEL : "offline mode"}, budget ${TOKEN_BUDGET} tokens, classifier ${pct(stats.accuracy)}% acc)`)
);

// ---- helpers ----
function send(res, code, data, type) { res.writeHead(code, { "Content-Type": type }); res.end(data); }
function json(res, obj, code = 200) { send(res, code, JSON.stringify(obj), "application/json"); }
function clean(s, n) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, n); }
function body(req) {
  return new Promise((ok) => {
    let d = "";
    req.on("data", (c) => (d += c).length > 1e5 && req.destroy());
    req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch { ok({}); } });
  });
}
function loadDotEnv() {
  try {
    for (const l of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split("\n")) {
      const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  } catch {}
}
