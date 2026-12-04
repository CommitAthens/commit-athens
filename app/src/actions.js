// Actions: the only things the nuisance may do to the screen.
// The model can only pick a name from this list. No clicks, no key combos, never Enter.
// Needs macOS Accessibility permission.

const robot = require('@jitsi/robotjs');
const { shell, screen } = require('electron');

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

module.exports = { runAction, ACTION_NAMES: Object.keys(ACTIONS) };
