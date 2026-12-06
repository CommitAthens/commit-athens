'use strict';
// Static guardrail scan of src/ and native/helper.swift. Exit 1 on any violation.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const FS_ALLOWED = ['src/main/sandbox.js', 'src/main/store.js', 'src/main/env.js'];
const CP_ALLOWED = ['src/main/helper.js'];
const WRITE_FILE_ALLOWED = ['src/main/store.js'];
const BANNED_WORDS = ['unlink', 'rmSync', 'rmdir', 'rename', 'writeFile', 'appendFile', 'copyFile', 'truncate',
  'createWriteStream', 'trashItem', 'openPath', 'openExternal', 'moveItemToTrash'];
const SWIFT_BANNED = ['CGEventPost', 'CGEvent(mouseEventSource', 'CGEvent(keyboardEventSource', '.post(', 'FileManager'];

function walk(dir, out = []) {
  let names;
  try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const d of names) {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) walk(full, out);
    else if (d.isFile() && /\.(c|m)?js$|\.html$/.test(d.name)) out.push(full);
  }
  return out;
}

function lineOf(src, idx) { return src.slice(0, idx).split('\n').length; }

// Splits JS source into code (comments and string contents blanked, newlines kept)
// and a list of short string literals, so dialogue like "I'd rename it" is not a hit
// while fs.renameSync or obj['renameSync'] still are.
function splitCode(src) {
  let code = '';
  const strings = [];
  let i = 0;
  const n = src.length;
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') {
      const j = src.indexOf('\n', i); const end = j === -1 ? n : j;
      code += blank(src.slice(i, end)); i = end;
    } else if (c === '/' && d === '*') {
      const j = src.indexOf('*/', i + 2); const end = j === -1 ? n : j + 2;
      code += blank(src.slice(i, end)); i = end;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; }
      const body = src.slice(i + 1, j);
      strings.push({ body, idx: i });
      code += c + blank(body) + (j < n ? c : ''); i = j + 1;
    } else { code += c; i++; }
  }
  return { code, strings };
}

function findAll(src, re) {
  const hits = [];
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(src))) hits.push(lineOf(src, m.index));
  return hits;
}

const problems = [];
const files = walk(SRC);
for (const file of files) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const src = fs.readFileSync(file, 'utf8');

  const fsRe = /require\(\s*['"](node:)?fs(\/promises)?['"]\s*\)|\bfrom\s+['"](node:)?fs(\/promises)?['"]|import\(\s*['"](node:)?fs(\/promises)?['"]\s*\)/g;
  if (!FS_ALLOWED.includes(rel)) {
    for (const ln of findAll(src, fsRe)) problems.push(`${rel}:${ln}  imports 'fs' (only allowed in ${FS_ALLOWED.join(', ')})`);
  }
  const cpRe = /\bchild_process\b/g;
  if (!CP_ALLOWED.includes(rel)) {
    for (const ln of findAll(src, cpRe)) problems.push(`${rel}:${ln}  uses 'child_process' (only allowed in ${CP_ALLOWED.join(', ')})`);
  }
  const { code, strings } = file.endsWith('.html') ? { code: src, strings: [] } : splitCode(src);
  for (const word of BANNED_WORDS) {
    if (word === 'writeFile' && WRITE_FILE_ALLOWED.includes(rel)) continue;
    for (const ln of findAll(code, new RegExp(word, 'g'))) problems.push(`${rel}:${ln}  contains banned '${word}'`);
    // A string literal that names the API (e.g. obj['renameSync']) counts too; prose does not.
    const apiName = new RegExp(`^\\s*${word}\\w*\\s*$`);
    for (const s of strings) {
      if (apiName.test(s.body)) problems.push(`${rel}:${lineOf(src, s.idx)}  names banned '${word}' in a string`);
    }
  }
}

const swift = path.join(ROOT, 'native', 'helper.swift');
if (fs.existsSync(swift)) {
  const src = fs.readFileSync(swift, 'utf8');
  for (const word of SWIFT_BANNED) {
    let i = src.indexOf(word);
    while (i !== -1) {
      problems.push(`native/helper.swift:${lineOf(src, i)}  contains banned '${word}' (no input synthesis, no file access)`);
      i = src.indexOf(word, i + 1);
    }
  }
}

if (problems.length) {
  console.error(`GUARDRAIL FAILED: ${problems.length} problem(s)\n`);
  for (const p of problems) console.error('  ' + p);
  console.error('\nUser files go only through src/main/sandbox.js (list + stat). Nothing may delete, move, write or open them.');
  process.exit(1);
}
console.log(`guardrail ok: ${files.length} file(s) in src/ scanned${fs.existsSync(swift) ? ', native/helper.swift scanned' : ''}`);
