'use strict';
// Compiles native/helper.swift to native/bin/frayme-helper with `swiftc -O`,
// only when the binary is missing or older than the source.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'native', 'helper.swift');
const OUT_DIR = path.join(ROOT, 'native', 'bin');
const OUT = path.join(OUT_DIR, 'frayme-helper');

function mtime(p) {
  try { return fs.statSync(p).mtimeMs; } catch { return 0; }
}

function build({ force = false } = {}) {
  if (process.platform !== 'darwin') {
    console.log('[build-helper] not macOS, skipping native helper');
    return false;
  }
  if (!fs.existsSync(SRC)) {
    console.error('[build-helper] missing native/helper.swift');
    return false;
  }
  if (!force && mtime(OUT) >= mtime(SRC)) {
    console.log('[build-helper] up to date');
    return true;
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log('[build-helper] compiling native/helper.swift ...');
  try {
    execFileSync('swiftc', ['-O', SRC, '-o', OUT], { stdio: 'inherit' });
  } catch (e) {
    console.error('[build-helper] swiftc failed. Install Xcode command line tools (xcode-select --install). The app still runs without window awareness.');
    return false;
  }
  console.log('[build-helper] built native/bin/frayme-helper');
  return true;
}

if (require.main === module) {
  const ok = build({ force: process.argv.includes('--force') });
  // Do not block `npm start` when the helper cannot be built: the app degrades gracefully.
  process.exit(ok || !process.argv.includes('--strict') ? 0 : 1);
}

module.exports = { build, OUT };
