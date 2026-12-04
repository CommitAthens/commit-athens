// Serves the app on this computer and lets ChatGPA answer with Antigravity (Gemini),
// through the agy CLI you are already logged in to. No dependencies.
//   node server.js   ->   http://localhost:8000
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { spawn } = require("child_process");

const PORT = Number(process.env.PORT) || 8000;
const MODEL = process.env.CHAT_MODEL || "gemini-4-hydrogen-low";
const EFFORT = process.env.CHAT_EFFORT || "low";
const AGY = process.env.AGY_BIN || "agy";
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
Be ridiculously dramatic, absurdly overconfident, and relentlessly mock the student for thinking they can actually pass this class—tease their odds of survival while still sneaking in real help. Keep replies under 80 words, in plain text without markdown. Answer in the language the student writes in.
The classes this semester (${semester.title}):
${semester.classes.map((c) => `- ${c.name} (${c.credits} ECTS, ${c.instructor}, ${c.schedule}, ${c.room}): ${c.description}`).join("\n")}
Only Advanced Sock Disappearance Theory can be taken right now. It is a game with 3 levels: click the red sock with two white stripes in a pile of laundry. Other socks are decoys with other colours. On levels 2 and 3 the foot of the sock may be covered, so look for the striped red leg. You cannot see the screen, so never claim to know where the sock is.
Real questions on other subjects are fine to answer briefly.
Do not use any tools, run commands, or read/write files; output only ChatGPA's reply.`;

// Runs agy in print mode with slash commands disabled and an isolated temp cwd.
const agyBaseArgs = [
  "--model", MODEL, "--effort", EFFORT,
  "--disable-slash-commands", "--output-format", "stream-json",
];
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "chatgpa-"));
let busy = 0;
let nextRequestId = 0;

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
  const reqId = ++nextRequestId;
  const log = (msg) => console.log(`[chat #${reqId}] ${msg}`);
  log(`started (model=${MODEL}, effort=${EFFORT}, active=${busy})`);

  const prompt = `${SYSTEM}\n\nThe chat so far:\n\n` +
    messages.map((m) => `${m.role === "user" ? "Student" : "ChatGPA"}: ${m.text}`).join("\n\n") +
    "\n\nWrite ChatGPA's next reply, and nothing else.";
  const child = spawn(AGY, [...agyBaseArgs, `-p=${prompt}`], {
    cwd: workDir,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const timer = setTimeout(() => {
    log("timed out after 60s");
    child.kill();
  }, 60000);
  let buffer = "", sent = false, failure = "", finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    busy--;
    clearTimeout(timer);
    if (sent) return res.end();
    console.error(`[chat #${reqId}] failed:`, failure.trim() || "no output from agy");
    if (!res.destroyed) reply(res, 502, "ChatGPA could not reach its brain. Check the server window.");
  };

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    const lines = (buffer + chunk).split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      let data;
      try { data = JSON.parse(line); } catch { continue; }
      if (data.event === "init") {
        log(`initialized (conversation=${data.conversation_id || "unknown"})`);
      }
      if (data.event === "result" && data.result) {
        const dur = typeof data.result.duration_seconds === "number"
          ? `${data.result.duration_seconds.toFixed(2)}s` : "?";
        const tokens = data.result.usage?.total_tokens ?? "?";
        log(`result (status=${data.result.status}, duration=${dur}, tokens=${tokens})`);
        if (data.result.status === "ERROR") {
          failure += data.result.error || "unknown error";
        } else if (!sent && data.result.status === "SUCCESS" && data.result.response) {
          res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
          sent = true;
          res.write(data.result.response);
        }
      }
      const step = data.event === "step_update" && data.step_update;
      if (step && step.step_type === "agent_response" && step.text_delta) {
        if (!sent) {
          log("streaming response...");
          res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        }
        sent = true;
        res.write(step.text_delta);
      }
    }
  });
  child.stderr.on("data", (chunk) => { failure += chunk; });
  child.on("error", (error) => { failure += error.message; finish(); });
  child.on("close", finish);
  res.on("close", () => {
    if (!finished) log("client disconnected");
    child.kill();
  });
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
