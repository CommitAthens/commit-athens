'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sandboxModule = require('../src/main/sandbox.js');
const { validateRoot, createSandbox } = sandboxModule;

const home = os.homedir();
let base;   // <tmp>/frayme-test-xxxx
let deep;   // <base>/a/b/arena
let outside;

test.before(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'frayme-test-'));
  deep = path.join(base, 'a', 'b', 'arena');
  outside = path.join(base, 'outside');
  fs.mkdirSync(path.join(deep, 'sub', 'deeper', 'deepest'), { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(deep, 'one.txt'), 'x');
  fs.writeFileSync(path.join(deep, '.hidden'), 'x');
  fs.writeFileSync(path.join(deep, 'sub', 'two.md'), 'xy');
  fs.writeFileSync(path.join(deep, 'sub', 'deeper', 'three.png'), 'xyz');
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'nope');
  fs.symlinkSync(outside, path.join(deep, 'link-dir'));
  fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(deep, 'link-file.txt'));
});

test.after(() => {
  if (base) fs.rmSync(base, { recursive: true, force: true });
});

test('rejects home, Desktop, Documents, Downloads, Library and root', () => {
  for (const p of [home, path.join(home, 'Desktop'), path.join(home, 'Documents'),
    path.join(home, 'Downloads'), path.join(home, 'Library'), '/']) {
    if (!fs.existsSync(p)) continue;
    const r = validateRoot(p);
    assert.equal(r.ok, false, p);
    assert.equal(typeof r.reason, 'string');
  }
});

// macOS volumes are case-insensitive: "~/desktop" is the same folder as
// "~/Desktop", so the reject-list has to fold case or it can be walked past.
test('rejects forbidden folders spelled with different letter case', () => {
  for (const p of [path.join(home, 'desktop'), path.join(home, 'DOCUMENTS'),
    path.join(home, 'DownLoads'), path.join(home, 'library', 'Preferences')]) {
    if (!fs.existsSync(p)) continue;
    const r = validateRoot(p);
    assert.equal(r.ok, false, p);
  }
});

test('rejects inside Library and system paths', () => {  for (const p of [path.join(home, 'Library', 'Preferences'), '/usr/bin', '/System/Library', '/etc', '/Applications', '/private/etc']) {
    if (!fs.existsSync(p)) continue;
    assert.equal(validateRoot(p).ok, false, p);
  }
});

test('rejects missing path, a file, relative path and empty input', () => {
  assert.equal(validateRoot(path.join(base, 'does-not-exist')).ok, false);
  assert.equal(validateRoot(path.join(deep, 'one.txt')).ok, false);
  assert.equal(validateRoot('relative/dir').ok, false);
  assert.equal(validateRoot('').ok, false);
  assert.equal(validateRoot(undefined).ok, false);
  assert.throws(() => createSandbox('/'));
});

test('accepts a deep temp dir', () => {
  const r = validateRoot(deep);
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.root, fs.realpathSync(deep));
});

test('lists files, skips dotfiles, respects depth', () => {
  const sb = createSandbox(deep);
  assert.equal(sb.name, 'arena');
  const rels = sb.list().map((e) => e.rel).sort();
  assert.ok(rels.includes('one.txt'));
  assert.ok(rels.includes('sub'));
  assert.ok(rels.includes('sub/two.md'));
  assert.ok(rels.includes('sub/deeper'));
  assert.ok(!rels.includes('sub/deeper/three.png'), 'depth limited to 2');
  assert.ok(!rels.some((r) => r.includes('.hidden')));
  const one = sb.list().find((e) => e.rel === 'one.txt');
  assert.deepEqual(Object.keys(one).sort(), ['ext', 'isDir', 'mtimeMs', 'name', 'rel', 'size']);
  assert.equal(one.ext, 'txt');
  assert.equal(one.size, 1);
  assert.equal(one.isDir, false);
});

test('symlinks pointing outside are not listed', () => {
  const rels = createSandbox(deep).list().map((e) => e.rel);
  assert.ok(!rels.some((r) => r.startsWith('link-')));
  assert.ok(!rels.some((r) => r.includes('secret')));
});

test('.. traversal cannot escape', () => {
  const sneaky = path.join(deep, '..', '..', '..');
  const r = validateRoot(sneaky);
  // resolves to <base>, a real temp folder; whatever happens, listing must stay inside it
  if (r.ok) {
    const sb = createSandbox(sneaky);
    for (const e of sb.list()) assert.ok(!e.rel.includes('..'));
    assert.equal(sb.root, fs.realpathSync(base));
  }
  const up = validateRoot(path.join(deep, '..', '..', '..', '..', '..', '..', '..', '..', '..', '..'));
  assert.equal(up.ok, false);
  for (const e of createSandbox(deep).list()) {
    assert.ok(!e.rel.split('/').includes('..'));
    const abs = fs.realpathSync(path.join(deep, e.rel));
    assert.ok(abs.startsWith(fs.realpathSync(deep) + path.sep));
  }
});

test('symlinked root resolves to its real path', () => {
  const link = path.join(base, 'a', 'arena-link');
  fs.symlinkSync(deep, link);
  const r = validateRoot(link);
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.root, fs.realpathSync(deep));
  assert.equal(createSandbox(link).root, fs.realpathSync(deep));
});

test('caps listing at 200 entries', () => {
  const big = path.join(base, 'a', 'b', 'big');
  fs.mkdirSync(big, { recursive: true });
  for (let i = 0; i < 230; i++) fs.writeFileSync(path.join(big, `f${i}.txt`), '');
  assert.equal(createSandbox(big).list().length, 200);
});

test('module exports no destructive function', () => {
  const bad = /unlink|rm|rename|write|append|copy|truncate|move|trash|delete|open|read/i;
  assert.deepEqual(Object.keys(sandboxModule).sort(), ['createSandbox', 'validateRoot']);
  const sb = createSandbox(deep);
  assert.deepEqual(Object.keys(sb).sort(), ['list', 'name', 'root']);
  for (const k of [...Object.keys(sandboxModule), ...Object.keys(sb)]) assert.ok(!bad.test(k), k);
  const src = fs.readFileSync(require.resolve('../src/main/sandbox.js'), 'utf8');
  const calls = [...src.matchAll(/fs\.(\w+)/g)].map((m) => m[1]);
  for (const c of calls) assert.ok(['readdirSync', 'lstatSync', 'realpathSync'].includes(c), `fs.${c}`);
});
