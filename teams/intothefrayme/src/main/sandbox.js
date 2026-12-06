'use strict';
// The only door to user files: listing and stat, nothing else.
// Allowed fs calls in this file: readdirSync, lstatSync, realpathSync.
const fs = require('fs');
const path = require('path');
const os = require('os');

const MAX_ENTRIES = 200;
const MAX_DEPTH = 2;
const SYSTEM_PATHS = ['/System', '/usr', '/bin', '/sbin', '/etc', '/var', '/Applications', '/private', '/Library', '/Volumes', '/opt', '/cores', '/dev'];

function real(p) {
  try {
    // .native asks the OS for the on-disk spelling, so "~/desktop" comes back
    // as "~/Desktop". Without it the reject-list below can be walked past by
    // changing the case of a folder name.
    const fn = fs.realpathSync.native || fs.realpathSync;
    return fn(p);
  } catch { return null; }
}

// macOS volumes are case-insensitive, so every "is this a forbidden folder"
// decision folds case. Paths handed back to the rest of the app keep theirs.
const fold = (p) => (typeof p === 'string' ? p.toLowerCase() : p);

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function isSameOrInside(child, parent) {
  return child === parent || isInside(child, parent);
}

function segments(p) {
  return p.split(path.sep).filter(Boolean).length;
}

// The per-user temp dir (e.g. /private/var/folders/xx/yy/T). Folders strictly
// inside it are allowed so tests and demos can use throwaway fixtures.
function tempBase() {
  return real(os.tmpdir());
}

function validateRoot(dir) {
  if (typeof dir !== 'string' || !dir.trim()) return { ok: false, reason: 'No folder was chosen.' };
  if (!path.isAbsolute(dir)) return { ok: false, reason: 'The folder path must be absolute.' };
  const root = real(dir);
  if (!root) return { ok: false, reason: 'That folder does not exist.' };
  let st;
  try { st = fs.lstatSync(root); } catch { return { ok: false, reason: 'That folder cannot be read.' }; }
  if (!st.isDirectory()) return { ok: false, reason: 'That is a file, not a folder.' };

  const home = real(os.homedir()) || os.homedir();
  const tmp = tempBase();
  const rootF = fold(root);
  const homeF = fold(home);
  if (rootF === '/') return { ok: false, reason: 'The whole disk is far too much. Pick a small folder.' };
  if (rootF === homeF) return { ok: false, reason: 'Your entire home folder is off limits. Pick a small folder inside it.' };
  for (const name of ['Desktop', 'Documents', 'Downloads']) {
    if (rootF === fold(path.join(home, name))) return { ok: false, reason: `Your whole ${name} folder is off limits. Make a small folder for the fight instead.` };
  }
  const lib = path.join(home, 'Library');
  if (isSameOrInside(rootF, fold(lib))) return { ok: false, reason: 'Library folders hold app data and are off limits.' };

  const inTmp = !!tmp && isInside(fold(root), fold(tmp));
  if (!inTmp) {
    for (const sys of SYSTEM_PATHS) {
      const sysReal = real(sys) || sys;
      if (isSameOrInside(rootF, fold(sys)) || isSameOrInside(rootF, fold(sysReal))) {
        return { ok: false, reason: 'System folders are off limits.' };
      }
    }
    if (!isInside(rootF, homeF)) return { ok: false, reason: 'Pick a folder inside your home folder.' };
  }
  if (segments(root) < 3) return { ok: false, reason: 'That folder is too close to the top of the disk. Pick a deeper one.' };
  return { ok: true, root };
}

function list(root) {
  const out = [];
  const queue = [{ abs: root, rel: '', depth: 1 }];
  while (queue.length && out.length < MAX_ENTRIES) {
    const { abs, rel, depth } = queue.shift();
    let names;
    try { names = fs.readdirSync(abs); } catch { continue; }
    names.sort((a, b) => a.localeCompare(b));
    for (const name of names) {
      if (out.length >= MAX_ENTRIES) break;
      if (name.startsWith('.')) continue;
      const full = path.join(abs, name);
      let st;
      try { st = fs.lstatSync(full); } catch { continue; }
      if (st.isSymbolicLink()) continue;
      const r = real(full);
      if (!r || !isInside(r, root)) continue;
      const isDir = st.isDirectory();
      if (!isDir && !st.isFile()) continue;
      const relPath = rel ? `${rel}/${name}` : name;
      out.push({
        name,
        rel: relPath,
        ext: isDir ? '' : path.extname(name).slice(1).toLowerCase(),
        size: isDir ? 0 : st.size,
        mtimeMs: st.mtimeMs,
        isDir,
      });
      if (isDir && depth < MAX_DEPTH) queue.push({ abs: r, rel: relPath, depth: depth + 1 });
    }
  }
  return out;
}

function createSandbox(dir) {
  const v = validateRoot(dir);
  if (!v.ok) throw new Error(v.reason);
  const root = v.root;
  return Object.freeze({
    root,
    name: path.basename(root),
    list: () => list(root),
  });
}

module.exports = { validateRoot, createSandbox };
