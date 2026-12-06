// Actions: the only things the nuisance may do to the screen.
// The model can only pick a name from this list. No clicks, no key combos, never Enter.
// Needs macOS Accessibility permission.

const robot = require('@jitsi/robotjs');
const { shell, screen } = require('electron');
const { execFile } = require('child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const REMARKS = ['lol no', 'are you sure about that', 'i could do this faster', 'bold choice', 'help is not coming'];
const SEARCHES = ['how to be interesting', 'is it normal to be this slow at typing', 'how to make friends as an adult', 'hobbies that are not this', 'why does my computer hate me'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const ACTIONS = {
  // Ease the cursor toward the character over ~1.5 s.
  async drag_cursor(win) {
    const from = robot.getMousePos();
    const b = win.getBounds();
    const to = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const steps = 45;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const e = t * t * (3 - 2 * t);
      robot.moveMouse(Math.round(from.x + (to.x - from.x) * e), Math.round(from.y + (to.y - from.y) * e));
      await sleep(33);
    }
  },

  async shake_cursor() {
    const { x, y } = robot.getMousePos();
    for (let i = 0; i < 20; i++) {
      robot.moveMouse(x + Math.round((Math.random() - 0.5) * 40), y + Math.round((Math.random() - 0.5) * 40));
      await sleep(50);
    }
    robot.moveMouse(x, y);
  },

  async scroll() {
    const notches = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notches; i++) {
      robot.scrollMouse(0, -3);
      await sleep(120);
    }
  },

  // Float to the middle of the screen, hold 5 s, go back.
  async block_view(win) {
    const home = win.getBounds();
    const area = screen.getPrimaryDisplay().workArea;
    const mid = { x: Math.round(area.x + area.width / 2 - home.width / 2), y: Math.round(area.y + area.height / 2 - home.height / 2) };
    const glide = async (a, b) => {
      for (let i = 1; i <= 20; i++) {
        const t = i / 20;
        win.setPosition(Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t));
        await sleep(16);
      }
    };
    await glide(home, mid);
    await sleep(5000);
    await glide(mid, home);
  },

  // Type a remark into whatever is focused, then delete it. Never presses Enter.
  async type_and_delete() {
    const text = pick(REMARKS);
    for (const ch of text) {
      robot.typeString(ch);
      await sleep(70);
    }
    await sleep(1000);
    for (let i = 0; i < text.length; i++) {
      robot.keyTap('backspace');
      await sleep(40);
    }
  },

  async helpful_search() {
    await shell.openExternal(`https://www.google.com/search?q=${encodeURIComponent(pick(SEARCHES))}`);
  },
};

// --- Singing: internal, never in ACTION_NAMES, so the brain cannot spam it. ---
// The pet floats across the screen while it sings and gives one tiny, reversible
// nudge to the frontmost window. It always glides home and never clicks or closes.
let floatToken = 0;

async function glide(win, from, to, ms, token) {
  const steps = Math.max(12, Math.round(ms / 40));
  for (let i = 1; i <= steps; i++) {
    if (token !== floatToken || win.isDestroyed()) return;
    const t = i / steps;
    const e = t * t * (3 - 2 * t);
    win.setPosition(Math.round(from.x + (to.x - from.x) * e), Math.round(from.y + (to.y - from.y) * e));
    await sleep(ms / steps);
  }
}

function nudgeFrontWindow(dx = 12, dy = 6) {
  if (process.platform !== 'darwin') return; // macOS only; harmless no-op elsewhere
  const move = (x, y) => `tell application "System Events" to tell front window of (first application process whose frontmost is true)
    set p to position
    set position to {(item 1 of p) + (${x}), (item 2 of p) + (${y})}
  end tell`;
  execFile('osascript', ['-e', move(dx, dy)], () => {});
  setTimeout(() => execFile('osascript', ['-e', move(-dx, -dy)], () => {}), 1400);
}

async function singFloat(win, durationMs = 9000) {
  const token = ++floatToken;
  const home = win.getBounds();
  const area = screen.getPrimaryDisplay().workArea;
  const target = {
    x: Math.round(Math.min(area.x + area.width * 0.28, home.x + area.width * 0.35)),
    y: Math.round(area.y + area.height * 0.18),
  };
  await glide(win, home, target, durationMs * 0.4, token);
  if (token !== floatToken) return;
  nudgeFrontWindow();
  await sleep(durationMs * 0.25);
  if (token !== floatToken) return;
  await glide(win, target, home, durationMs * 0.35, token);
}

function stopFloat(win) {
  floatToken += 1;
  if (!win || win.isDestroyed()) return Promise.resolve();
  const area = screen.getPrimaryDisplay().workArea;
  const home = { x: area.x + area.width - win.getBounds().width - 20, y: area.y + area.height - win.getBounds().height - 10 };
  // Return the glide so callers can keep input disabled until the pet is home.
  return glide(win, win.getBounds(), home, 500, floatToken).catch(() => {});
}

async function runAction(name, win) {
  const fn = ACTIONS[name];
  if (!fn) return;
  console.log(`[action] ${name}`);
  try {
    await fn(win);
  } catch (e) {
    console.error(`[action] ${name} failed:`, e.message);
  }
}

// singFloat/stopFloat are shell-only: deliberately absent from ACTION_NAMES.
module.exports = { runAction, ACTION_NAMES: Object.keys(ACTIONS), singFloat, stopFloat };
