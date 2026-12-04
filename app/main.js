// Main process: the window, the roast loop, hotkeys.

require('dotenv').config({ path: require('path').join(__dirname, '.env'), quiet: true });
const { app, BrowserWindow, globalShortcut, ipcMain, screen, systemPreferences } = require('electron');
const fs = require('fs');
const path = require('path');
const { captureScreen } = require('./src/capture');
const { roast, song } = require('./src/brain');
const stats = require('./src/stats');
const { speak } = require('./src/voice');
const { runAction, ACTION_NAMES, singFloat, stopFloat } = require('./src/actions');
const { watchApps, frontApp, frontWindow } = require('./src/watcher');
const lines = require('./src/lines');
const popups = require('./src/popups');
const annoyance = require('./src/annoyance');

const ROAST_MIN = Number(process.env.ROAST_MIN || 10) * 1000;
const ROAST_MAX = Number(process.env.ROAST_MAX || 18) * 1000;
const ACTION_COOLDOWN = Number(process.env.ACTION_COOLDOWN || 90) * 1000;
const SFX_ON = process.env.SFX !== 'off';
const SING_ON = process.env.SING !== 'off';
// Presentation mode (PRESENT=on): nothing happens on its own except roasting an app switch.
// Every other roast, popup, song, prank and comment waits for a hotkey. ⌃A toggles auto mode live.
let auto = process.env.PRESENT !== 'on';
const HELP_COOLDOWN = 60 * 1000; // automatic "Want help?" at most once a minute (⌃H ignores it)
const WIN_W = 380;
const WIN_H = 560; // tall enough for a full song in the bubble; the empty part is transparent and click-through

let win;
let timer = null;
let singTimer = null;
let singing = false;
let moving = false; // true only while the pet window is gliding; clicks pass through
let paused = false;
let busy = false;
let lastAction = 0;
let recent = [];
let resolveDone = null;
let turnCount = 0;
let switchedTo = null; // app the human just switched to, roasted on the next turn
let lastTurnEnd = 0;
let lastPopup = 0; // last timed ad, dialog or help offer
let lastHelp = 0;
let helpShown = false;

function assetList(dir, exts) {
  const full = path.join(__dirname, 'assets', dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => exts.some((e) => f.endsWith(e))).map((f) => path.join(full, f));
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    x: area.x + area.width - WIN_W - 20,
    y: area.y + area.height - WIN_H - 10,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    // Never take focus, so type_and_delete lands in the human's app, not ours.
    focusable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required' },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // Clicks pass through to the apps below, except over the character (renderer toggles this).
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  // Feed the cursor position to the renderer so the eyes can follow it.
  setInterval(() => {
    if (win.isDestroyed()) return;
    const c = screen.getCursorScreenPoint();
    const b = win.getBounds();
    win.webContents.send('cursor', { x: c.x - b.x, y: c.y - b.y });
  }, 50);
  win.webContents.on('did-finish-load', () => {
    win.webContents.send('assets', {
      sprites: assetList('sprites', ['.png', '.gif']),
      // Fillers match the active voice: fillers/eleven or fillers/say.
      fillers: assetList(path.join('fillers', process.env.VOICE === 'eleven' ? 'eleven' : 'say'), ['.mp3', '.wav']),
      sfx: SFX_ON,
    });
  });
}

// Sometimes play a synthesized sound effect in the pet window. SFX=off disables all of them.
function sfx(name, chance = annoyance.settings().sfx) {
  if (SFX_ON && !paused && Math.random() < chance) win.webContents.send('sfx', name);
}
const sfxChance = () => (SFX_ON ? annoyance.settings().sfx : 0);

// Every screen action goes through here so it gets its sound.
async function doAction(name) {
  sfx(Math.random() < 0.5 ? 'bonk' : 'denied');
  // block_view glides the window like a song does: keep it click-through while it moves.
  const glides = name === 'block_view';
  if (glides) setMoving(true);
  try {
    await runAction(name, win);
  } finally {
    if (glides) setMoving(false);
  }
}

function setMoving(on) {
  moving = on;
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.send('moving', on);
}

// manual: a roast the presenter asked for (hotkey, app switch). Everything else only runs in auto mode.
function schedule(delay, { manual = false } = {}) {
  clearTimeout(timer);
  if (!auto && !manual) return;
  const ms = delay ?? ROAST_MIN + Math.random() * (ROAST_MAX - ROAST_MIN);
  timer = setTimeout(turn, ms);
}

// Occasional singing: long randomized gaps scaled by the annoyance level, and a
// chance roll on top. Never stacks with a roast, and SING=off turns it off.
function scheduleSing() {
  clearTimeout(singTimer);
  if (!SING_ON || !auto) return;
  singTimer = setTimeout(() => {
    if (!paused && Math.random() < annoyance.settings().singChance) surpriseSong();
    scheduleSing();
  }, annoyance.delay('sing'));
}

async function surpriseSong({ session = false, manual = false } = {}) {
  // A manual song (⌃G, the finale cue) waits for the current line to finish instead of being dropped.
  if (manual) for (let i = 0; i < 100 && busy; i++) await new Promise((r) => setTimeout(r, 100));
  if (!SING_ON || paused || singing || busy) return;
  singing = true;
  clearTimeout(timer); // a song owns the mic; roasts resume afterwards
  stats.count('songs');
  console.log(`[song] ${session ? 'session' : 'spontaneous'}${manual ? ' (manual)' : ''}`);
  win.webContents.send('singing', true);
  win.webContents.send('filler');
  let float = Promise.resolve();
  try {
    const lyrics = session ? await song(stats.summary()) : lines.sing();
    // While gliding, hover events are unreliable: keep the window click-through
    // so a click can't land on a stale hover target or race the song's audio.
    setMoving(true);
    // Float for about as long as the song lasts (~14 spoken chars/s), so it isn't home mid-verse.
    float = singFloat(win, Math.max(6000, Math.min(20000, lyrics.length * 70)));
    await sayFixed(lyrics, { wait: true, cache: false });
  } catch (e) {
    console.error('[song] failed:', e.message);
  } finally {
    await stopFloat(win);
    setMoving(false); // click-through by default; the renderer re-arms on hover
    win.webContents.send('singing', false);
    singing = false;
    await float.catch(() => {});
    schedule(manual ? 1000 : undefined);
    scheduleSing(); // full gap after any song, so a spontaneous one never follows the finale song
  }
}

// Safety net in case the renderer never reports 'done'. Scales with the line, so a long song isn't cut off mid-verse.
function waitForAudio(line = '') {
  return new Promise((resolve) => {
    resolveDone = resolve;
    setTimeout(resolve, Math.max(20000, line.length * 100 + 5000));
  });
}

// One roast: filler -> screenshot -> brain -> voice -> speak -> maybe an action.
async function turn() {
  if (paused || busy || singing) return schedule();
  // Now and then, a fake CS fact instead of a roast (no brain call, cached voice). Auto mode only.
  if (auto && !switchedTo && Math.random() < Number(process.env.FACT_CHANCE || 0.12)) {
    await sayFixed(lines.fact());
    return schedule();
  }
  busy = true;
  try {
    win.webContents.send('filler');
    const switched = switchedTo;
    switchedTo = null;
    // Screenshot, app name and window title in parallel; the title lookup is slow and may come back empty.
    const [img, front, quickApp] = await Promise.all([captureScreen(), frontWindow(), frontApp()]);
    const app = front.app || quickApp;
    const title = front.title;
    turnCount += 1;
    stats.count('roasts');
    console.log(`[ctx] #${turnCount} app=${app} title=${title.slice(0, 60)}${switched ? ' (switched)' : ''}`);
    const { line, action } = await roast(img, recent, { app, title, switched: Boolean(switched), turn: turnCount });
    recent = [...recent, line].slice(-5);
    if (paused) return;
    const voice = await speak(line);
    console.log(`[say] ${line}${action ? `  [${action}]` : ''}`);
    // `action` rides along so the renderer can play a matching NudgeBot body state.
    win.webContents.send('say', { line, audio: voice ? voice.audio.toString('base64') : null, mime: voice?.mime, action });
    await waitForAudio(line);
    // In presentation mode pranks come only from ⌃1-6, never from the brain.
    if (auto && action && !paused && Date.now() - lastAction > ACTION_COOLDOWN) {
      lastAction = Date.now();
      await doAction(action);
    }
  } catch (e) {
    console.error('[turn] failed:', e.message);
  } finally {
    busy = false;
    lastTurnEnd = Date.now();
    // If they switched app mid-roast, react to it soon instead of waiting the full timer.
    schedule(switchedTo ? 1500 : undefined, { manual: Boolean(switchedTo) });
  }
}

// Say a fixed line (intro, poke) outside the roast loop.
// wait: queue behind whatever is speaking instead of skipping (used for answers the human asked for).
async function sayFixed(line, { wait = false, cache = true } = {}) {
  if (wait) for (let i = 0; i < 100 && busy; i++) await new Promise((r) => setTimeout(r, 100));
  if (paused || busy) return;
  busy = true;
  try {
    const voice = await speak(line, { cache });
    console.log(`[say] ${line}`);
    win.webContents.send('say', { line, audio: voice ? voice.audio.toString('base64') : null, mime: voice?.mime });
    await waitForAudio(line);
  } finally {
    busy = false;
    lastTurnEnd = Date.now();
  }
}

// "Looks like you're trying to do something. Want help?" Any answer is no.
let helpTimer = null;
async function offerHelp(appName) {
  if (paused || busy || singing) return;
  lastHelp = lastPopup = Date.now();
  helpShown = true;
  const line = appName ? `Looks like you're trying to do something in ${appName}. Want help?` : "Looks like you're trying to do something. Want help?";
  win.webContents.send('help', { show: true });
  await sayFixed(line);
  clearTimeout(helpTimer);
  helpTimer = setTimeout(() => {
    helpShown = false;
    win.webContents.send('help', { show: false });
    sayFixed(lines.ignored());
  }, 9000);
  schedule(); // push the next roast back
}

ipcMain.on('help-answer', () => {
  stats.count('help');
  clearTimeout(helpTimer);
  helpShown = false;
  win.webContents.send('help', { show: false });
  sfx(Math.random() < 0.5 ? 'trombone' : 'denied', 0.8);
  sayFixed(lines.refusal(), { wait: true });
  schedule();
});

ipcMain.on('done', () => resolveDone && resolveDone());
ipcMain.on('poke', () => {
  if (moving || paused) return; // no poke while the window is gliding
  stats.count('pokes');
  sayFixed(lines.poke());
  schedule(); // push the next roast back so they don't overlap
});
ipcMain.on('mouse', (_e, overCharacter) => {
  if (moving) return; // hover is meaningless while the window moves under the cursor
  win.setIgnoreMouseEvents(!overCharacter, { forward: true });
});

// Fake ads and fake error dialogs, each on its own random timer scaled by the annoyance level.
// Timed popups keep a minimum gap from each other and from "Want help?", skip songs, and close themselves.
const popupTimers = {};
function startPopupLoops() {
  const loop = (kind, ms = annoyance.delay(kind)) => {
    clearTimeout(popupTimers[kind]);
    popupTimers[kind] = setTimeout(() => {
      if (paused || !auto) return loop(kind);
      const { gap, close } = annoyance.settings();
      const wait = lastPopup + gap * 1000 - Date.now();
      // Too soon after another popup, or mid-song / mid-help: try again shortly instead of stacking.
      if (wait > 0 || singing || helpShown) return loop(kind, Math.max(wait, 4000));
      lastPopup = Date.now();
      const opts = { sfx: sfxChance(), autoClose: close * 1000 };
      if (kind === 'ad') {
        popups.spawnAd(opts);
        stats.count('ads');
      } else popups.spawnDialog(opts);
      loop(kind);
    }, ms);
  };
  loop('ad');
  loop('dialog');
}

function registerHotkeys() {
  // Plain Control hotkeys. macOS refuses any that a system shortcut already owns (e.g. Control+1..8 when
  // Mission Control's "Switch to Desktop N" is on), so log the refused ones instead of failing silently.
  const refused = [];
  const key = (accel, fn) => globalShortcut.register(accel, fn) || refused.push(accel);
  // ⌃M: mute + pause, press again to resume.
  key('Control+M', () => {
    paused = !paused;
    console.log(paused ? '[paused]' : '[resumed]');
    if (paused) {
      popups.closeAllPopups();
      clearTimeout(singTimer);
      stopFloat(win);
      setMoving(false);
      win.webContents.send('singing', false);
      singing = false;
    } else {
      schedule(1500); // no-op in presentation mode
      scheduleSing();
    }
    win.webContents.send('paused', paused);
  });
  // ⌃R: roast right now (stage timing).
  key('Control+R', () => {
    paused = false;
    win.webContents.send('paused', false);
    schedule(0, { manual: true });
  });
  // ⌃I: the intro line, instantly (cached), for the opening of the talk.
  key('Control+I', () => {
    paused = false;
    win.webContents.send('paused', false);
    sayFixed(lines.intro(), { wait: true });
  });
  // ⌃A: toggle auto mode (spontaneous roasts, popups, songs, pranks) on/off, announced out loud.
  key('Control+A', () => {
    auto = !auto;
    console.log(`[mode] ${auto ? 'auto' : 'presentation (keys only)'}`);
    if (auto) {
      schedule(3000);
      scheduleSing();
      startPopupLoops();
    } else {
      clearTimeout(timer);
      clearTimeout(singTimer);
    }
    sayFixed(auto ? "Auto mode. I'm in charge now." : 'Fine. I will wait for orders. Like a dog. A superior dog.', { wait: true });
  });
  // ⌃1..6: fire one action now (stage control, ignores the cooldown).
  ACTION_NAMES.forEach((name, i) => {
    key(`Control+${i + 1}`, () => {
      lastAction = Date.now();
      stats.count('actions');
      doAction(name);
    });
  });
  // ⌃H: offer "help" now.
  key('Control+H', () => frontApp().then(offerHelp));
  // ⌃7: pop a fake ad now.
  key('Control+7', () => {
    popups.spawnAd({ sfx: sfxChance() });
    stats.count('ads');
  });
  // ⌃P: popup cascade for the finale (every popup plays a sound if SFX is on; all auto-close after 10 s).
  key('Control+P', () => {
    if (paused) return;
    popups.cascade({ sfx: SFX_ON ? 1 : 0 });
    setTimeout(() => sayFixed(lines.cascade(), { wait: true }), 900);
  });
  // ⌃U: cycle annoyance level (mild → spicy → unhinged), the pet announces it, popup timers restart at the new pace.
  key('Control+U', () => {
    console.log(`[annoyance] ${annoyance.cycle()}`);
    startPopupLoops();
    scheduleSing();
    sayFixed(annoyance.announce(), { wait: true });
  });
  // ⌃8: pop a fake error dialog now.
  key('Control+8', () => popups.spawnDialog({ sfx: sfxChance() }));
  // ⌃S: spoken surveillance report.
  key('Control+S', () => {
    schedule();
    sayFixed(stats.report(), { wait: true, cache: false });
  });
  // ⌃G: sing an original song about the session, floating across the screen.
  key('Control+G', () => surpriseSong({ session: true, manual: true }));
  // ⌃Q: quit.
  key('Control+Q', () => app.quit());
  if (refused.length) console.error(`[hotkeys] macOS refused: ${refused.join(', ')}`);
}

function checkPermissions() {
  const screenAccess = systemPreferences.getMediaAccessStatus('screen');
  const accessibility = systemPreferences.isTrustedAccessibilityClient(true);
  console.log(`[perm] screen recording: ${screenAccess}, accessibility: ${accessibility}`);
}

// ACTION_TEST=drag_cursor,shake_cursor runs those actions once at startup (dev only).
async function actionTest() {
  for (const name of (process.env.ACTION_TEST || '').split(',').filter(Boolean)) {
    if (name === 'help') await offerHelp('Terminal');
    else if (name === 'report') await sayFixed(stats.report(), { cache: false });
    else if (name === 'song') await surpriseSong({ session: true, manual: true });
    else if (name === 'sing') await surpriseSong({ manual: true });
    else if (name === 'annoy') {
      for (let i = 0; i < 3; i++) {
        console.log(`[annoyance] ${annoyance.cycle()} ad delay ~${Math.round(annoyance.delay('ad') / 1000)} s`);
        await sayFixed(annoyance.announce(), { wait: true });
      }
    } else if (name === 'cascadestop') {
      // Pause 400 ms into a cascade: everything should close and nothing more should appear.
      popups.cascade({ sfx: 0 });
      await new Promise((r) => setTimeout(r, 400));
      popups.closeAllPopups();
      await new Promise((r) => setTimeout(r, 2000));
      console.log(`[test] popups after stop: ${BrowserWindow.getAllWindows().filter((w) => w.kind).length}`);
    } else if (name === 'cascade') {
      popups.cascade({ sfx: SFX_ON ? 1 : 0 });
      await new Promise((r) => setTimeout(r, 3000));
      console.log(`[test] popups open: ${BrowserWindow.getAllWindows().filter((w) => w.kind).length}`);
      await new Promise((r) => setTimeout(r, 8500));
      console.log(`[test] popups after 11.5 s: ${BrowserWindow.getAllWindows().filter((w) => w.kind).length}`);
    } else if (name === 'dialogchain') {
      // Click OK on each new dialog: expect depth 1 -> depth 2 -> nothing.
      const click = (w) => w.webContents.executeJavaScript("document.querySelector('#buttons button').click()");
      const d1 = popups.spawnDialog({ sfx: 0 });
      await new Promise((r) => d1.webContents.once('did-finish-load', r));
      click(d1).catch(() => {});
      await new Promise((r) => setTimeout(r, 1200));
      const d2 = BrowserWindow.getAllWindows().find((w) => w.kind === 'dialog');
      console.log(`[test] depth-2 dialog exists: ${Boolean(d2)}`);
      if (d2) click(d2).catch(() => {});
      await new Promise((r) => setTimeout(r, 1200));
      console.log(`[test] dialogs left: ${BrowserWindow.getAllWindows().filter((w) => w.kind === 'dialog').length}`);
    }
    else await doAction(name);
    await new Promise((r) => setTimeout(r, 800));
  }
}

app.whenReady().then(() => {
  // Accessory app: no dock icon, never becomes the frontmost app.
  if (process.platform === 'darwin') app.setActivationPolicy('accessory');
  checkPermissions();
  createWindow();
  registerHotkeys();
  if (process.env.ACTION_TEST) {
    popups.setup({ sfxChance });
    return void setTimeout(() => actionTest().catch((e) => console.log('[test] error', e.stack)), 1500);
  }
  // Opening hook: a fixed intro line once the window is up, then the roast loop. In presentation mode it stays quiet until ⌃I / ⌃R.
  console.log(`[mode] ${auto ? 'auto' : 'presentation (keys only): ⌃I intro, ⌃R roast, ⌃A auto mode'}`);
  if (auto) win.webContents.once('did-finish-load', () => setTimeout(() => sayFixed(lines.intro()).then(() => { schedule(4000); scheduleSing(); }), 800));
  popups.setup({
    sfxChance,
    // Sometimes the pet comments on its own popup (only single popups; sayFixed skips if it's mid-sentence).
    onPopup: (kind, opts) => {
      if (auto && !opts.cascade && (opts.depth || 1) === 1 && Math.random() < annoyance.settings().react) setTimeout(() => sayFixed(lines.popupReaction(kind)), 700);
    },
  });
  startPopupLoops();
  // React within ~2 s when the human switches app (stage: "open Instagram!").
  watchApps((app) => {
    console.log(`[switch] ${app}`);
    stats.app(app);
    // About 1 switch in 4, at most once a minute and never right on top of a popup: offer "help" instead of a roast.
    const helpOk = Date.now() - lastHelp > HELP_COOLDOWN && Date.now() - lastPopup > annoyance.settings().gap * 1000;
    if (auto && !paused && !busy && helpOk && Math.random() < 0.25) return void setTimeout(() => offerHelp(app), 1200);
    switchedTo = app;
    // App switches get roasted in both modes: it's the live demo's main reaction.
    if (!paused && !busy && Date.now() - lastTurnEnd > 4000) schedule(1200, { manual: true });
  });
});

app.on('will-quit', () => globalShortcut.unregisterAll());

