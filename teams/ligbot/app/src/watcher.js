// Watcher: notices when the human switches app, so the nuisance can react right away.
// `lsappinfo` is ~20 ms and needs no permission, so polling it is cheap.
// The window title needs AppleScript (slow, up to ~2 s), so it's fetched only per roast, with a timeout.

const { execFile } = require('child_process');

function run(cmd, args, timeout) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout }, (e, stdout) => resolve(e ? '' : stdout.trim()));
  });
}

async function frontApp() {
  const asn = await run('lsappinfo', ['front'], 500);
  if (!asn) return '';
  const info = await run('lsappinfo', ['info', '-only', 'name', asn], 500);
  const m = info.match(/="(.*)"$/);
  return m ? m[1] : '';
}

// { app, title } of the frontmost app via AppleScript. Slower but more accurate than lsappinfo right after launch.
async function frontWindow() {
  const out = await run(
    'osascript',
    [
      '-e', 'tell application "System Events" to set p to first application process whose frontmost is true',
      '-e', 'set n to name of p',
      '-e', 'try',
      '-e', 'set t to name of front window of p',
      '-e', 'on error',
      '-e', 'set t to ""',
      '-e', 'end try',
      '-e', 'return n & "|" & t',
    ],
    1500
  );
  const i = out.indexOf('|');
  return i === -1 ? { app: '', title: '' } : { app: out.slice(0, i), title: out.slice(i + 1) };
}

// Calls onSwitch(appName) when the frontmost app changes. Ignores our own Electron window.
function watchApps(onSwitch, intervalMs = 700) {
  let last = null;
  const tick = async () => {
    const app = await frontApp();
    // Ignore ourselves and macOS system processes that briefly take focus (desktop clicks, Dock, Spotlight).
    if (!app || /electron|nuisance|^(WindowManager|Dock|loginwindow|Control Center|Notification Center|Spotlight|SystemUIServer)$/i.test(app)) return;
    if (last !== null && app !== last) onSwitch(app);
    last = app;
  };
  const id = setInterval(tick, intervalMs);
  tick();
  return () => clearInterval(id);
}

module.exports = { watchApps, frontApp, frontWindow };
