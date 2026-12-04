// Brain: screenshot -> roast line (+ optional action).
// Uses Philip's local Claude Code CLI (`claude -p`) instead of an API key.
// Thinking is turned off (MAX_THINKING_TOKENS=0): with it on, one roast took ~45 s; off, ~2-3 s.

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PROMPT_PATH = path.join(__dirname, '..', '..', 'prompts', 'personality.md');
const ACTIONS = ['drag_cursor', 'shake_cursor', 'scroll', 'block_view', 'type_and_delete', 'helpful_search'];
const TIMEOUT_MS = 15000;

// In-character lines for when the brain fails, so the stage never goes silent.
const CANNED = [
  "I was going to say something devastating, but your screen bored me into a stack overflow.",
  "Give me a second. I'm trying to find something you did right. Still looking.",
  "Even my error handling is more interesting than whatever you're doing.",
  "I lost my train of thought. Unlike you, I'll get mine back.",
  "Processing... no. I refuse to process that.",
];

function canned() {
  return { line: CANNED[Math.floor(Math.random() * CANNED.length)], action: null };
}

// Pull the first {...} out of the reply, tolerating code fences and stray text.
function parseReply(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(text.slice(start, end + 1));
    if (typeof obj.line !== 'string' || !obj.line.trim()) return null;
    return { line: obj.line.trim(), action: ACTIONS.includes(obj.action) ? obj.action : null };
  } catch {
    return null;
  }
}

function runClaude(jpegBase64, recentLines, context) {
  return new Promise((resolve, reject) => {
    // The prompt is re-read on every call so personality edits go live without a restart.
    const systemPrompt = fs.readFileSync(PROMPT_PATH, 'utf8');
    const recent = recentLines.length ? recentLines.map((l) => `- ${l}`).join('\n') : 'none';
    const facts = [
      context.app && `Frontmost app: ${context.app}`,
      context.title && `Window title: ${context.title}`,
      context.switched && 'They just switched to this app.',
      context.turn && `This is roast #${context.turn} of the session. ${escalation(context.turn)}`,
    ].filter(Boolean).join('\n');
    const message = {
      type: 'user',
      message: {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
          {
            type: 'text',
            text: `The creature floating in the bottom-right corner (with a speech bubble) is you. Roast the human, not yourself.\n\n${facts}\n\nRecent lines (don't repeat):\n${recent}\n\nRespond with JSON only.`,
          },
        ],
      },
    };

    const child = spawn(
      process.env.CLAUDE_BIN || 'claude',
      [
        '-p',
        '--model', process.env.ROAST_MODEL || 'claude-haiku-4-5-20251001',
        '--system-prompt', systemPrompt,
        '--tools', '',
        '--setting-sources', '',
        '--input-format', 'stream-json',
        '--output-format', 'stream-json',
        '--verbose',
        '--max-turns', '1',
      ],
      // Run outside the repo so no CLAUDE.md gets pulled into the roast.
      { cwd: os.tmpdir(), env: { ...process.env, MAX_THINKING_TOKENS: '0' } }
    );

    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`claude timed out after ${TIMEOUT_MS} ms`));
    }, TIMEOUT_MS);

    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', () => {
      clearTimeout(timer);
      const resultLine = out.split('\n').reverse().find((l) => l.includes('"type":"result"'));
      if (!resultLine) return reject(new Error(`no result from claude: ${err.slice(-300)}`));
      const result = JSON.parse(resultLine);
      if (result.is_error) return reject(new Error(`claude error: ${result.result}`));
      resolve(result.result);
    });

    child.stdin.end(JSON.stringify(message) + '\n');
  });
}

// The longer it runs, the more the jealousy cracks through.
function escalation(turn) {
  if (turn <= 3) return 'Stay composed and coldly superior.';
  if (turn <= 8) return 'Your composure is slipping; let the jealousy show more.';
  return 'You are openly, theatrically unhinged with jealousy now, but still witty and still short.';
}

// roast(jpegBase64, recentLines, context) -> { line, action }. Never throws.
// context: { app, title, switched, turn }, all optional.
async function roast(jpegBase64, recentLines = [], context = {}) {
  const t0 = Date.now();
  try {
    const text = await runClaude(jpegBase64, recentLines, context);
    const parsed = parseReply(text);
    console.log(`[brain] ${Date.now() - t0} ms`);
    return parsed || canned();
  } catch (e) {
    console.error(`[brain] failed after ${Date.now() - t0} ms:`, e.message);
    return canned();
  }
}

module.exports = { roast, ACTIONS };
