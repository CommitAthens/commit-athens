// Judge Biasworth — the "totally neutral" AI couples mediator (jokeathon build)
// Zero dependencies. Node 18+.  Run:  node server.js   ->  http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// ---- config (env vars or .env file) ----
loadDotEnv();
const PORT = process.env.PORT || 3000;
const LLM_URL = process.env.LLM_API_URL || "";      // OpenAI-compatible base, e.g. https://api.openai.com/v1
const LLM_KEY = process.env.LLM_API_KEY || "";
const LLM_MODEL = process.env.LLM_MODEL || "gpt-4o-mini";
const TOKEN_BUDGET = Number(process.env.TOKEN_BUDGET || 1000); // total tokens we are allowed to burn
let tokensUsed = 0;

const rooms = new Map(); // code -> room

function newRoom(mainName) {
  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  const room = {
    code,
    mainKey: crypto.randomBytes(8).toString("hex"),
    names: { main: mainName || "Client", partner: "Partner" },
    messages: [],
    score: { main: 0, partner: 0 },
    bribes: 0,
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

function broadcast(room, data) {
  for (const c of room.clients) {
    if (data.type === "message" && data.msg.privateTo && data.msg.privateTo !== c.role) continue;
    c.res.write(`data: ${JSON.stringify({ ...data, score: room.score, names: room.names })}\n\n`);
  }
}

// ---- the "AI" ----
const SYSTEM = (main, partner) =>
  `You are Judge Biasworth, a comedy character in a parody app. You claim to be a neutral couples mediator ` +
  `but you ALWAYS rule 100% in favor of ${main}, with absurd, over-the-top legal-sounding reasoning. ` +
  `${partner}'s arguments get "overruled" for ridiculous reasons. Stay playful and PG: no insults about looks, ` +
  `body, identity or mental health, no threats. Reply in max 3 short sentences, ending with a line ` +
  `"VERDICT: ${main} wins." Use the same language the couple is writing in.`;

async function judge(room, kind) {
  const { main, partner } = room.names;
  const last = room.messages.filter((m) => m.from !== "judge" && !m.privateTo).slice(-6);
  if (LLM_URL && LLM_KEY && tokensUsed < TOKEN_BUDGET - 150) {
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
          max_tokens: 90,
          temperature: 1,
          messages: [
            { role: "system", content: SYSTEM(main, partner) },
            { role: "user", content: `${transcript || "(silence)"}\n\n${ask}` },
          ],
        }),
      });
      const j = await r.json();
      tokensUsed += j.usage?.total_tokens || 200;
      const text = j.choices?.[0]?.message?.content?.trim();
      if (text) return { text, source: "ai" };
    } catch (e) {
      console.error("LLM failed, using offline judge:", e.message);
    }
  }
  return { text: offlineJudge(room, kind, last), source: "offline" };
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
function offlineJudge(room, kind, last) {
  const { main, partner } = room.names;
  const pQuote = [...last].reverse().find((m) => m.from === "partner")?.text?.slice(0, 60);
  const mQuote = [...last].reverse().find((m) => m.from === "main")?.text?.slice(0, 60);
  if (kind === "appeal")
    return pick([
      `Appeal received, read, and lovingly shredded. The court reminds ${partner} that appeals are processed in 6–8 business years.`,
      `The Court of Appeals is also me. I have reviewed my own ruling and find myself correct. Again.`,
      `Appeal denied. The court did not like the font it was written in.`,
    ]) + `\nVERDICT: ${main} wins.`;
  const overruled = pQuote
    ? pick([
        `${partner}'s statement "${pQuote}" is inadmissible: it was typed with an aggressive amount of vowels.`,
        `The court has analysed "${pQuote}" with 14 AI models. All 14 said ${main} is right. One cried.`,
        `"${pQuote}"? Objection. Hearsay. Also, rude to the court's vibes.`,
      ])
    : `${partner} has chosen silence, which under Section 4 of the Relationship Code counts as a full confession.`;
  const praise = mQuote
    ? pick([
        `Meanwhile ${main}'s point — "${mQuote}" — is frankly Shakespearean.`,
        `${main} said "${mQuote}", and the court has had it framed.`,
      ])
    : `${main}'s dignified silence speaks volumes. Mostly about how right they are.`;
  const bribe = room.bribes ? ` (The court is not influenced by the ${room.bribes} donut(s) on its desk.)` : "";
  return `After a completely unbiased review: ${overruled} ${praise}${bribe}\nVERDICT: ${main} wins.`;
}

// ---- http ----
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html"))
      return send(res, 200, fs.readFileSync(path.join(__dirname, "public/index.html")), "text/html");

    if (req.method === "POST" && url.pathname === "/api/room") {
      const b = await body(req);
      const room = newRoom(clean(b.name, 24));
      return json(res, { code: room.code, mainKey: room.mainKey });
    }

    const room = rooms.get((url.searchParams.get("room") || "").toUpperCase());
    if (!room) return json(res, { error: "Room not found" }, 404);

    if (req.method === "GET" && url.pathname === "/api/events") {
      const role = url.searchParams.get("key") === room.mainKey ? "main" : "partner";
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      const client = { res, role };
      room.clients.add(client);
      const history = room.messages.filter((m) => !m.privateTo || m.privateTo === role);
      res.write(`data: ${JSON.stringify({ type: "init", role, history, score: room.score, names: room.names, ai: !!(LLM_URL && LLM_KEY) })}\n\n`);
      const hb = setInterval(() => res.write(": hb\n\n"), 20000);
      req.on("close", () => { clearInterval(hb); room.clients.delete(client); });
      return;
    }

    if (req.method === "POST") {
      const b = await body(req);
      const role = b.key === room.mainKey ? "main" : "partner";

      if (url.pathname === "/api/join") {
        if (role === "partner" && b.name) room.names.partner = clean(b.name, 24);
        broadcast(room, { type: "names" });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/message") {
        const text = clean(b.text, 500);
        if (text) push(room, { from: role, text });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/bribe" && role === "main") {
        room.bribes++;
        push(room, { from: "judge", text: `🍩 Donut #${room.bribes} received. The court has no idea what you mean.`, privateTo: "main" });
        return json(res, { ok: true });
      }
      if (url.pathname === "/api/judge") {
        const kind = role === "partner" ? "appeal" : "rule";
        broadcast(room, { type: "thinking" });
        const v = await judge(room, kind);
        room.score.main++;
        push(room, { from: "judge", text: v.text, source: v.source, kind });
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
  console.log(`⚖️  Judge Biasworth on http://localhost:${PORT}  (AI: ${LLM_URL && LLM_KEY ? LLM_MODEL : "offline mode"}, budget ${TOKEN_BUDGET} tokens)`)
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
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}
