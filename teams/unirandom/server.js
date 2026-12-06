// Serves the app on this computer and passes ChatGPA's messages to a Claude Code
// session, which reads and answers them with desk.js. No dependencies.
//   node server.js   ->   http://localhost:8000
const http = require("http");
const fs = require("fs");
const path = require("path");
const mailbox = require("./desk.js");

const PORT = Number(process.env.PORT) || 8000;
const MAX_WAITING = 5;
const PATIENCE = 280000; // browsers give up on a silent request after 5 minutes

const FILES = {
  "index.html": "text/html; charset=utf-8",
  "styles.css": "text/css",
  "data.js": "text/javascript",
  "logos.js": "text/javascript",
  "pdf.js": "text/javascript",
  "app.js": "text/javascript",
  "portal.js": "text/javascript",
  "chat.js": "text/javascript",
  "degree.js": "text/javascript",
  "image/campus.jpg": "image/jpeg",
};

let waiting = 0;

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

// Posts the chat in the mailbox and holds the request until a reply appears.
function answer(messages, res) {
  if (waiting >= MAX_WAITING) return reply(res, 429, "ChatGPA is busy. Try again in a moment.");
  waiting++;
  const id = mailbox.ask(messages);
  const finish = (status, text) => {
    clearInterval(poll);
    clearTimeout(timer);
    res.off("close", abandon);
    waiting--;
    mailbox.remove(id);
    if (status) reply(res, status, text);
  };
  const abandon = () => finish();
  const poll = setInterval(() => {
    const text = mailbox.readReply(id);
    if (text !== null) finish(200, text);
  }, 300);
  const timer = setTimeout(
    () => finish(504, "ChatGPA's brain is away from the desk. Try again later."), PATIENCE);
  res.on("close", abandon);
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

server.listen(PORT, "127.0.0.1", () => {
  mailbox.clear(); // only once the port is ours, so a second copy cannot wipe the first
  console.log(`Barvard is open at http://localhost:${PORT}`);
});
