// Popups: fake ads and fake error dialogs in small always-on-top windows. Fully local, no network.
// Every popup has a real close. closeAllPopups() is what ⌃⌥M uses.

const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

const KINDS = {
  ad: { page: 'ad.html', w: 320, h: 310, pool: 22, max: 3 }, // pool: keep in sync with renderer/ads-data.js
  dialog: { page: 'dialog.html', w: 360, h: 170, pool: 17, max: 4 }, // pool: keep in sync with renderer/dialogs-data.js
};

const open = new Set();
let pending = []; // queued cascade spawns, cancelled by closeAllPopups()
const lastIndex = {};
let onSpawn = () => {};

function count(kind) {
  let n = 0;
  for (const p of open) if (p.kind === kind) n += 1;
  return n;
}

// Random index, never the same as last time for that kind.
function pickIndex(kind) {
  const { pool } = KINDS[kind];
  let i;
  do i = Math.floor(Math.random() * pool);
  while (i === lastIndex[kind] && pool > 1);
  lastIndex[kind] = i;
  return i;
}

// opts: { sfx: 0..1 chance of sounds, depth: dialog chain depth, force: ignore the max, autoClose: ms, cascade: part of the finale }
function spawn(kind, opts = {}) {
  const k = KINDS[kind];
  if (!opts.force && count(kind) >= k.max) return null;
  const i = pickIndex(kind);
  const area = screen.getPrimaryDisplay().workArea;
  // Anywhere except the bottom-right corner, where the pet lives.
  const x = opts.pos ? opts.pos.x : area.x + Math.floor(Math.random() * Math.max(1, area.width - k.w - 420));
  const y = opts.pos ? opts.pos.y : area.y + 40 + Math.floor(Math.random() * Math.max(1, area.height - k.h - 80));
  const win = new BrowserWindow({
    width: k.w,
    height: k.h,
    x,
    y,
    show: false,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    // Non-focusable like the pet: popups never steal focus, and closing the last one can't end the app.
    focusable: false,
    webPreferences: { preload: path.join(__dirname, '..', 'popup-preload.js'), autoplayPolicy: 'no-user-gesture-required' },
  });
  win.kind = kind;
  win.setAlwaysOnTop(true, 'floating');
  win.loadFile(path.join(__dirname, '..', 'renderer', k.page), {
    query: { i: String(i), sfx: String(opts.sfx ?? 0), depth: String(opts.depth || 1) },
  });
  // Show without stealing focus from the human's app.
  win.once('ready-to-show', () => win.showInactive());
  open.add(win);
  win.on('closed', () => open.delete(win));
  if (opts.autoClose) setTimeout(() => !win.isDestroyed() && win.close(), opts.autoClose);
  console.log(`[popup] ${kind} #${i}${opts.depth > 1 ? ` depth ${opts.depth}` : ''}`);
  onSpawn(kind, opts);
  return win;
}

const spawnAd = (opts) => spawn('ad', opts);
const spawnDialog = (opts) => spawn('dialog', opts);

// Finale: 6-8 ads and dialogs in a fast diagonal cascade, all gone after 10 s.
function cascade({ sfx = 0 } = {}) {
  const area = screen.getPrimaryDisplay().workArea;
  const n = 6 + Math.floor(Math.random() * 3);
  const start = { x: area.x + 60 + Math.floor(Math.random() * 120), y: area.y + 50 };
  for (let i = 0; i < n; i++) {
    pending.push(setTimeout(() => {
      const pos = { x: start.x + i * 70, y: Math.min(start.y + i * 55, area.y + area.height - 320) };
      spawn(i % 3 === 1 ? 'ad' : 'dialog', { sfx, force: true, cascade: true, autoClose: 10000 - i * 150, pos });
    }, i * 160));
  }
  console.log(`[popup] cascade x${n}`);
}

function closeAllPopups() {
  pending.forEach(clearTimeout);
  pending = [];
  for (const p of open) if (!p.isDestroyed()) p.close();
}

// main.js passes a callback for popup events (sound chance, pet reactions).
function setup({ sfxChance, onPopup }) {
  if (onPopup) onSpawn = onPopup;
  // OK on a dialog spawns exactly one more, up to depth 2.
  ipcMain.on('dialog-ok', (_e, depth) => {
    if (depth < 2) setTimeout(() => spawnDialog({ sfx: sfxChance(), depth: depth + 1, force: true }), 250);
  });
}

module.exports = { spawnAd, spawnDialog, cascade, closeAllPopups, setup };
