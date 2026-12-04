// Popup fake ads: small always-on-top windows in random spots. Fully local, no network.

const { BrowserWindow, screen } = require('electron');
const path = require('path');

const AD_W = 320;
const AD_H = 310;
const MAX_OPEN = 3;
const POOL_SIZE = 22; // keep in sync with renderer/ads-data.js
const open = new Set();
let lastIndex = -1;

// opts.sfx: chance (0..1) the ad window plays sounds; 0 = silent.
function spawnAd(opts = {}) {
  if (open.size >= MAX_OPEN) return;
  let i;
  do i = Math.floor(Math.random() * POOL_SIZE);
  while (i === lastIndex);
  lastIndex = i;

  const area = screen.getPrimaryDisplay().workArea;
  // Anywhere except the bottom-right corner, where the pet lives.
  const x = area.x + Math.floor(Math.random() * (area.width - AD_W - 420));
  const y = area.y + 40 + Math.floor(Math.random() * (area.height - AD_H - 80));
  const ad = new BrowserWindow({
    width: AD_W,
    height: AD_H,
    x,
    y,
    show: false,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    webPreferences: { autoplayPolicy: 'no-user-gesture-required' },
  });
  ad.setAlwaysOnTop(true, 'floating');
  ad.loadFile(path.join(__dirname, '..', 'renderer', 'ad.html'), { query: { i: String(i), sfx: String(opts.sfx ?? 0) } });
  // Show without stealing focus from the human's app.
  ad.once('ready-to-show', () => ad.showInactive());
  open.add(ad);
  ad.on('closed', () => open.delete(ad));
  console.log(`[ad] #${i}`);
}

function closeAllAds() {
  for (const ad of open) ad.close();
}

module.exports = { spawnAd, closeAllAds };
