// Dev tool: render one of our own HTML pages off-screen and save PNG frames.
// It captures only that page, never the real desktop.
//
//   npx electron scripts/snap.js <page.html> [--out=/tmp/frayme-snaps/name]
//       [--at=500,1500,3000] [--w=1280] [--h=800] [--query=a=1&b=2]
//
// Writes <out>-<ms>.png for each time in --at, prints console output from
// the page, then quits.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const flags = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith('--'))
    .map((a) => {
      const [k, ...v] = a.slice(2).split('=');
      return [k, v.join('=') || 'true'];
    }),
);

const page = args.find((a) => a.endsWith('.html'));
if (!page) {
  console.error('usage: electron scripts/snap.js <page.html> [--out=] [--at=] [--w=] [--h=] [--query=]');
  process.exit(2);
}
const out = flags.out || path.join('/tmp/frayme-snaps', path.basename(page, '.html'));
const times = (flags.at || '1000').split(',').map(Number).sort((a, b) => a - b);
const width = Number(flags.w || 1280);
const height = Number(flags.h || 800);

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (app.dock) app.dock.hide();

app.whenReady().then(async () => {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    webPreferences: {
      offscreen: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'snap-preload.js'),
    },
  });
  win.webContents.setFrameRate(60);
  win.webContents.on('console-message', (event) => {
    console.log(`[page:${event.level}] ${event.message}`);
  });
  win.webContents.on('render-process-gone', (_e, d) => console.log('[renderer gone]', d.reason));
  await win.loadFile(path.resolve(page), flags.query ? { search: flags.query } : undefined);
  const start = Date.now();
  for (const t of times) {
    const waitMs = t - (Date.now() - start);
    if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
    const img = await win.webContents.capturePage();
    const file = `${out}-${t}.png`;
    fs.writeFileSync(file, img.toPNG());
    console.log('wrote', file);
  }
  app.quit();
});
