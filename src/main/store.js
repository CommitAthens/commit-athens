// Settings store. Reads and writes exactly one file: the app's own
// settings.json inside Electron's userData folder. It never touches the
// sandbox or any other user file.
const fs = require('node:fs');
const path = require('node:path');

const DEFAULTS = {
  sandboxDir: '',
  chaos: 2, // 1 calm .. 3 unhinged
  popMinSec: 20,
  popMaxSec: 60,
  mouseKick: false,
  sendTitles: true,
  useLLM: true,
  sfx: true,
  fakeDialogs: true,
  graffiti: true,
  bets: true,
};

function clean(patch) {
  const out = {};
  for (const key of Object.keys(DEFAULTS)) {
    if (!(key in patch)) continue;
    const want = typeof DEFAULTS[key];
    let v = patch[key];
    if (want === 'number') v = Number(v);
    if (want === 'boolean') v = !!v;
    if (want === 'string') v = String(v);
    if (want === 'number' && !Number.isFinite(v)) continue;
    out[key] = v;
  }
  if ('chaos' in out) out.chaos = Math.max(1, Math.min(3, Math.round(out.chaos)));
  if ('popMinSec' in out) out.popMinSec = Math.max(5, Math.min(600, out.popMinSec));
  if ('popMaxSec' in out) out.popMaxSec = Math.max(5, Math.min(900, out.popMaxSec));
  return out;
}

function createStore(file) {
  let data = { ...DEFAULTS };
  try {
    data = { ...DEFAULTS, ...clean(JSON.parse(fs.readFileSync(file, 'utf8'))) };
  } catch {
    // first run or unreadable file: keep defaults
  }
  if (data.popMaxSec < data.popMinSec) data.popMaxSec = data.popMinSec;

  return {
    get: () => ({ ...data }),
    set(patch) {
      data = { ...data, ...clean(patch || {}) };
      if (data.popMaxSec < data.popMinSec) data.popMaxSec = data.popMinSec;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(data, null, 2));
      } catch {
        // settings stay in memory for this session
      }
      return { ...data };
    },
  };
}

module.exports = { createStore, DEFAULTS };
