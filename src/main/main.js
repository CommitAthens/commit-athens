// Main process: the overlay window, the tray, shortcuts and all IPC.
const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, dialog, powerMonitor, nativeImage, systemPreferences } =
  require('electron');
const path = require('node:path');
const { createStore } = require('./store');

const ROOT = path.join(__dirname, '..', '..');
const flag = (name) => {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return null;
  return hit.includes('=') ? hit.slice(hit.indexOf('=') + 1) : true;
};

// Modules written by other hands. Each is optional at boot so one missing
// piece degrades the show instead of stopping it.
function optional(file) {
  try {
    return require(file);
  } catch (err) {
    console.warn(`[frayme] ${file} unavailable: ${err.message}`);
    return null;
  }
}
const envMod = optional('./env');
const sandboxMod = optional('./sandbox');
const helper = optional('./helper');
const contextMod = optional('./context');
const brainMod = optional('./brain');

let overlay = null;
let settingsWin = null;
let tray = null;
let store = null;
let sandbox = null;
let brain = null;
let context = null;
let world = { windows: [], front: null, idleSec: 0, mouseDown: false };
let panicKey = '';
let lastWarp = 0;

function openSandbox() {
  sandbox = null;
  const dir = flag('sandbox') && flag('sandbox') !== true ? path.resolve(String(flag('sandbox'))) : store.get().sandboxDir;
  if (!dir || !sandboxMod) return { ok: false, reason: 'No sandbox folder chosen yet.' };
  const check = sandboxMod.validateRoot(dir);
  if (!check.ok) return check;
  try {
    sandbox = sandboxMod.createSandbox(check.root);
    return { ok: true, root: sandbox.root };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function listFiles() {
  if (!sandbox) return [];
  try {
    return sandbox.list();
  } catch {
    return [];
  }
}

const toOverlay = (channel, data) => {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, data);
};

function pushState() {
  toOverlay('settings', { ...store.get(), sandboxName: sandbox ? sandbox.name || path.basename(sandbox.root) : '' });
  toOverlay('files', listFiles());
}

function createOverlay() {
  const d = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    x: d.bounds.x,
    y: d.bounds.y,
    width: d.bounds.width,
    height: d.bounds.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    hasShadow: false,
    skipTaskbar: true,
    focusable: false,
    fullscreenable: false,
    enableLargerThanScreen: true,
    roundedCorners: false,
    acceptFirstMouse: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.setBounds(d.bounds);
  overlay.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
  overlay.webContents.on('console-message', (event) => {
    if (flag('verbose')) console.log(`[overlay] ${event.message}`);
  });
}

function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) return settingsWin.focus();
  settingsWin = new BrowserWindow({
    width: 560,
    height: 760,
    title: 'IntoTheFrayme',
    backgroundColor: '#14141a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(path.join(ROOT, 'src', 'settings', 'settings.html'));
}

const SCENES = ['heist', 'rampage', 'hack', 'dialogs', 'graffiti', 'loiter', 'auction', 'mousekick', 'tip', 'tidy', 'hangout'];

function command(type) {
  if (type === 'settings') return openSettings();
  if (type === 'quit' || type === 'panic') return app.exit(0);
  toOverlay('command', { type });
}

function buildTray() {
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle('⚔︎');
  tray.setToolTip('IntoTheFrayme');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Run demo', click: () => command('demo') },
      { label: 'Play scene', submenu: SCENES.map((s) => ({ label: s, click: () => command(`scene:${s}`) })) },
      { label: 'Stop everything', click: () => command('stop') },
      { type: 'separator' },
      { label: 'Settings…', click: openSettings },
      { label: `Panic quit${panicKey ? `  (${panicKey})` : ''}`, click: () => app.exit(0) },
    ]),
  );
}

function wireIpc() {
  ipcMain.on('ready', () => {
    const wa = screen.getPrimaryDisplay().workArea;
    toOverlay('world', { ...world, ground: wa.y + wa.height, top: wa.y });
    pushState();
    if (flag('demo')) toOverlay('command', { type: 'demo' });
    else if (flag('scene')) toOverlay('command', { type: `scene:${flag('scene')}` });
    else toOverlay('command', { type: 'start' });
  });
  ipcMain.on('mouse-capture', (_e, on) => {
    if (overlay && !overlay.isDestroyed()) overlay.setIgnoreMouseEvents(!on, { forward: true });
  });
  // The only pointer effect in the app: move it. Only with the setting on,
  // never while a mouse button is held, and never faster than 120 Hz.
  ipcMain.on('warp', (_e, p) => {
    if (!store.get().mouseKick || !helper || world.mouseDown) return;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    const now = Date.now();
    if (now - lastWarp < 8) return;
    lastWarp = now;
    Promise.resolve(helper.warp(p.x, p.y)).catch(() => {});
  });
  ipcMain.on('log', (_e, msg) => {
    if (flag('verbose')) console.log('[scene]', msg);
  });

  ipcMain.handle('banter', async (_e, req) => {
    const full = {
      ...(req || {}),
      app: world.front ? world.front.app : '',
      title: world.front && store.get().sendTitles ? world.front.title : '',
      idleSec: world.idleSec || 0,
      hour: new Date().getHours(),
    };
    if (!full.files) full.files = listFiles().filter((f) => !f.isDir).map((f) => f.name).slice(0, 12);
    if (!brain) return { lines: [], source: 'none' };
    try {
      return await brain.banter(full);
    } catch {
      return { lines: [], source: 'none' };
    }
  });
  ipcMain.handle('files:list', () => listFiles());
  ipcMain.handle('settings:get', () => store.get());
  ipcMain.handle('settings:set', (_e, patch) => {
    const next = store.set(patch);
    if (patch && 'sandboxDir' in patch) openSandbox();
    pushState();
    return next;
  });
  ipcMain.handle('settings:pickSandbox', async () => {
    const res = await dialog.showOpenDialog({ properties: ['openDirectory'], title: 'Choose the sandbox folder' });
    if (res.canceled || !res.filePaths[0]) return { ok: false, reason: 'cancelled' };
    const check = sandboxMod ? sandboxMod.validateRoot(res.filePaths[0]) : { ok: false, reason: 'Sandbox module missing.' };
    if (!check.ok) return check;
    store.set({ sandboxDir: check.root });
    openSandbox();
    pushState();
    return check;
  });
  ipcMain.handle('app:info', () => ({
    sandboxDir: sandbox ? sandbox.root : store.get().sandboxDir,
    sandboxOk: !!sandbox,
    fileCount: listFiles().length,
    llm: brain ? brain.status() : { enabled: false },
    panicKey,
    // 'granted' means macOS lets us read other apps' window titles.
    // Without it the show still runs, using app names only.
    screenAccess: systemPreferences.getMediaAccessStatus('screen'),
    helperOk: !!context,
  }));
  ipcMain.handle('app:command', (_e, c) => command(c && c.type));
}

app.whenReady().then(async () => {
  store = createStore(path.join(app.getPath('userData'), 'settings.json'));
  const env = envMod ? envMod.loadEnv(path.join(ROOT, '.env')) : {};
  if (brainMod) brain = brainMod.createBrain({ env, getSettings: () => store.get() });
  openSandbox();

  for (const key of ['Command+Shift+Escape', 'Control+Alt+Command+Q', 'Control+Shift+F12']) {
    if (globalShortcut.register(key, () => app.exit(0))) {
      panicKey = key;
      break;
    }
  }

  wireIpc();
  createOverlay();
  buildTray();
  if (app.dock && !flag('dock')) app.dock.hide();
  if (!sandbox && !flag('demo')) openSettings();

  setInterval(() => {
    const p = screen.getCursorScreenPoint();
    toOverlay('cursor', { x: p.x, y: p.y, down: !!world.mouseDown });
  }, 16);

  if (helper && contextMod) {
    try {
      await helper.startHelper();
      context = contextMod.createContext({
        helper,
        getSettings: () => store.get(),
        getIdleSec: () => powerMonitor.getSystemIdleTime(),
      });
      context.start((w) => {
        world = w;
        const wa = screen.getPrimaryDisplay().workArea;
        toOverlay('world', { ...w, ground: wa.y + wa.height, top: wa.y });
      });
    } catch (err) {
      console.warn('[frayme] helper failed to start:', err.message);
    }
  }
});

app.on('window-all-closed', () => {});
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (context) context.stop();
  if (helper && helper.stopHelper) helper.stopHelper();
});
