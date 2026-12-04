// Serves the app on this computer and lets ChatGPA answer with a real Claude,
// through the Claude Code CLI you are already logged in to. No dependencies.
//   node server.js   ->   http://localhost:8000
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { spawn } = require("child_process");

const PORT = Number(process.env.PORT) || 8000;
const MODEL = process.env.CHAT_MODEL || "haiku";
const CLAUDE = process.env.CLAUDE_BIN || "claude";
const MAX_AT_ONCE = 2;

const FILES = {
  "index.html": "text/html; charset=utf-8",
  "styles.css": "text/css",
  "data.js": "text/javascript",
  "logos.js": "text/javascript",
  "pdf.js": "text/javascript",
  "app.js": "text/javascript",
  "portal.js": "text/javascript",
  "chat.js": "text/javascript",
  "image/campus.jpg": "image/jpeg",
};

const semester = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "data.js"), "utf8") + ";SEMESTERS[0]");

const SYSTEM = `You are ChatGPA, the study assistant inside the student portal of Barvard University, a made-up parody university in a joke web app. You help students "pass" their classes.
Be funny, warm and actually helpful. Keep replies under 80 words, in plain text without markdown. Answer in the language the student writes in.
The classes this semester (${semester.title}):
${semester.classes.map((c) => `- ${c.name} (${c.credits} ECTS, ${c.instructor}, ${c.schedule}, ${c.room}): ${c.description}`).join("\n")}
Only Advanced Sock Disappearance Theory can be taken right now. It is a game with 3 levels: click the red sock with two white stripes in a pile of laundry. Other socks are decoys with other colours. On levels 2 and 3 the foot of the sock may be covered, so look for the striped red leg. You cannot see the screen, so never claim to know where the sock is.
Real questions on other subjects are fine to answer briefly.`;

// Runs Claude with every tool and local customisation switched off, so a chat
// message can only ever produce text.
const claudeArgs = [
  "-p", "--model", MODEL, "--system-prompt", SYSTEM,
  "--safe-mode", "--tools", "", "--strict-mcp-config", "--disable-slash-commands",
  "--no-session-persistence",
  "--output-format", "stream-json", "--verbose", "--include-partial-messages",
];
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "chatgpa-"));
let busy = 0;

const reply = (res, status, text) => {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
};

function validMessages(messages) {
  return Array.isArray(messages) && messages.length > 0 && messages.length <= 12 &&
    messages.every((m) => m && (m.role === "user" || m.role === "assistant") &&
      typeof m.text === "string" && m.text.trim() && m.text.length <= 2000) &&
    messages[messages.length - 1].role === "user";
}

function answer(messages, res) {
  if (busy >= MAX_AT_ONCE) return reply(res, 429, "ChatGPA is busy. Try again in a moment.");
  busy++;
  const child = spawn(CLAUDE, claudeArgs, { cwd: workDir, stdio: ["pipe", "pipe", "pipe"] });
  const timer = setTimeout(() => child.kill(), 60000);
  let buffer = "", sent = false, failure = "", finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    busy--;
    clearTimeout(timer);
    if (sent) return res.end();
    console.error("ChatGPA could not answer:", failure.trim() || "no output from claude");
    if (!res.destroyed) reply(res, 502, "ChatGPA could not reach its brain. Check the server window.");
  };

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    const lines = (buffer + chunk).split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      let data;
      try { data = JSON.parse(line); } catch { continue; }
      if (data.type === "result" && data.is_error) failure += data.result || data.subtype;
      const delta = data.type === "stream_event" && data.event.delta;
      if (delta && delta.type === "text_delta") {
        if (!sent) res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        sent = true;
        res.write(delta.text);
      }
    }
  });
  child.stderr.on("data", (chunk) => { failure += chunk; });
  child.on("error", (error) => { failure += error.message; finish(); });
  child.on("close", finish);
  res.on("close", () => child.kill());

  child.stdin.on("error", () => {});
  child.stdin.end("The chat so far:\n\n" +
    messages.map((m) => `${m.role === "user" ? "Student" : "ChatGPA"}: ${m.text}`).join("\n\n") +
    "\n\nWrite ChatGPA's next reply, and nothing else.");
}

const server = http.createServer((req, res) => {
  // Only this computer, and only this page: other websites must not be able to chat.
  const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
  const origin = req.headers.origin;
  if (!hosts.includes(req.headers.host) || (origin && origin !== `http://${req.headers.host}`)) {
    return reply(res, 403, "Forbidden");
  }

  if (req.method === "POST" && req.url === "/chat") {
    if (!/^application\/json/.test(req.headers["content-type"] || "")) return reply(res, 415, "JSON only");
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 40000) req.destroy();
    });
    req.on("end", () => {
      let messages;
      try { ({ messages } = JSON.parse(body)); } catch { /* rejected below */ }
      if (!validMessages(messages)) return reply(res, 400, "That message did not make sense.");
      answer(messages, res);
    });
    return;
  }

  const name = req.url.split("?")[0].slice(1) || "index.html";
  if (req.method !== "GET" || !Object.hasOwn(FILES, name)) return reply(res, 404, "Not found");
  res.writeHead(200, { "Content-Type": FILES[name] });
  fs.createReadStream(path.join(__dirname, name)).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => console.log(`Barvard is open at http://localhost:${PORT}`));
