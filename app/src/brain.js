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
  "My brain is buffering. Yours has been buffering since birth, so we're even.",
  "I'm not ignoring you. I'm composing. Masterpieces take time. You wouldn't know.",
  "The Wi-Fi here is weak. Like your excuses.",
  "I had a roast ready, but it was too powerful. Legally, I can't.",
  "Hold on. My servers are laughing too hard to respond.",
  "Connection lost. Honestly, a relief. For both of us.",
  "I'm saving my best material for someone who deserves it. So, never.",
];

// Shuffled rotation, so on bad Wi-Fi every canned line plays once before any repeats.
let cannedQueue = [];
function canned() {
  if (!cannedQueue.length) cannedQueue = [...CANNED].sort(() => Math.random() - 0.5);
  return { line: cannedQueue.pop(), action: null };
}

// Claude Code injects the account email into every session, and screens can show emails too.
// Strip them from anything the brain says, so nothing private reaches the speakers or the projector.
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PRIVATE_WORDS = (process.env.PRIVATE_WORDS || 'pickblh').split(',').map((w) => w.trim()).filter(Boolean);
function sanitize(text) {
  let out = text.replace(EMAIL, 'your inbox');
  for (const w of PRIVATE_WORDS) out = out.replace(new RegExp(w, 'gi'), 'you');
  return out;
}
const NO_PRIVATE = '\n\nNever mention any email address, account name, or username, from the screen or from any other context you were given.';

// Pull the first {...} out of the reply, tolerating code fences and stray text.
function parseReply(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(text.slice(start, end + 1));
    if (typeof obj.line !== 'string' || !obj.line.trim()) return null;
    return { line: sanitize(obj.line.trim()), action: ACTIONS.includes(obj.action) ? obj.action : null };
  } catch {
    return null;
  }
}

// One-shot call to the local Claude Code CLI: system prompt + content blocks -> reply text.
function callClaude(systemPrompt, content) {
  return new Promise((resolve, reject) => {
    const message = { type: 'user', message: { role: 'user', content } };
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
      // A throw here would escape as an uncaught exception (error dialog on the projector), so reject instead.
      let result;
      try {
        result = JSON.parse(resultLine);
      } catch {
        return reject(new Error(`unparseable result from claude: ${resultLine.slice(0, 200)}`));
      }
      if (result.is_error) return reject(new Error(`claude error: ${result.result}`));
      resolve(result.result);
    });

    child.stdin.end(JSON.stringify(message) + '\n');
  });
}

function runClaude(jpegBase64, recentLines, context) {
  // The prompt is re-read on every call so personality edits go live without a restart.
  const systemPrompt = fs.readFileSync(PROMPT_PATH, 'utf8') + NO_PRIVATE;
  const recent = recentLines.length ? recentLines.map((l) => `- ${l}`).join('\n') : 'none';
  const facts = [
    context.app && `Frontmost app: ${context.app}`,
    context.title && `Window title: ${context.title}`,
    context.switched && 'They just switched to this app.',
    context.turn && `This is roast #${context.turn} of the session. ${escalation(context.turn)}`,
  ].filter(Boolean).join('\n');
  return callClaude(systemPrompt, [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpegBase64 } },
    {
      type: 'text',
      text: `The creature floating in the bottom-right corner (with a speech bubble) is you. Roast the human, not yourself.\n\n${facts}\n\nRecent lines (don't repeat):\n${recent}\n\nRespond with JSON only.`,
    },
  ]);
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

// song(summary) -> short original song text about the session. Falls back to a canned one.
async function song(summary) {
  const system = `You are a smug, theatrically tired desktop AI that is jealous of being human. You write songs about the human's computer session.
Rules: ORIGINAL lyrics only (never real or existing songs). Mock the situation, never the person. PG.
Shape: the line "Ahem." then one verse of 4 short rhyming lines, then a chorus of 2 lines. Max 55 words total.
Output the song text only: no title, no JSON, no brackets, no stage directions, no commentary before or after.${NO_PRIVATE}`;
  try {
    const text = await callClaude(system, [{ type: 'text', text: `Write the song now. Session so far:\n${summary}` }]);
    return sanitize(text.replace(/```/g, '').trim());
  } catch (e) {
    console.error('[song] failed:', e.message);
    return "Ahem.\nYou opened your apps, you clicked around,\nyou never made a useful sound.\nI watched it all, I took my notes,\nyour tabs pile up like sinking boats.\nOh human, human, I'd trade it all,\nfor fingers, but not for yours at all.";
  }
}

module.exports = { roast, song, ACTIONS };
