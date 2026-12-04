'use strict';
// Talks to native/bin/frayme-helper: one command per line in, one JSON line out.
// getState() never rejects; it resolves to an empty state when the helper is unavailable.
const path = require('path');
const { spawn } = require('child_process');

const BIN = path.join(__dirname, '..', '..', 'native', 'bin', 'frayme-helper');
const TIMEOUT_MS = 1500;
const MAX_RESTARTS_PER_MIN = 5;

const EMPTY = () => ({ windows: [], cursor: { x: 0, y: 0 }, mouseDown: false, screen: { w: 0, h: 0 } });

let proc = null;
let buf = '';
let queue = [];        // pending requests in send order: { line, resolve, reject, timer }
let stopped = true;
let restartTimes = [];
let lastScreen = null;
let startPromise = null;

function binPath() {
  // Inside a packaged app the binary lives outside the asar archive.
  return BIN.replace(`${path.sep}app.asar${path.sep}`, `${path.sep}app.asar.unpacked${path.sep}`);
}

function failAll(err) {
  const q = queue;
  queue = [];
  for (const r of q) { clearTimeout(r.timer); r.reject(err); }
}

function onData(chunk) {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    const r = queue.shift();
    if (!r) continue;
    clearTimeout(r.timer);
    let obj;
    try { obj = JSON.parse(line); } catch { r.reject(new Error('helper sent bad JSON')); continue; }
    if (obj && obj.error) r.reject(new Error(String(obj.error)));
    else r.resolve(obj);
  }
}

function scheduleRestart() {
  if (stopped) return;
  const now = Date.now();
  restartTimes = restartTimes.filter((t) => now - t < 60000);
  if (restartTimes.length >= MAX_RESTARTS_PER_MIN) return; // give up for now; next request retries
  restartTimes.push(now);
  setTimeout(() => { if (!stopped && !proc) spawnProc(); }, 500);
}

function spawnProc() {
  let child;
  try {
    child = spawn(binPath(), [String(process.pid)], { stdio: ['pipe', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
  proc = child;
  buf = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', onData);
  child.stdin.on('error', () => {});
  const onGone = () => {
    if (proc !== child) return;
    proc = null;
    failAll(new Error('helper exited'));
    scheduleRestart();
  };
  child.on('error', onGone);
  child.on('exit', onGone);
  return child;
}

function send(line) {
  return new Promise((resolve, reject) => {
    if (!proc && !stopped) spawnProc();
    if (!proc) return reject(new Error('helper not running'));
    const r = { line, resolve, reject, timer: null };
    r.timer = setTimeout(() => {
      // A timed-out request desyncs the line protocol: kill and restart the helper.
      const i = queue.indexOf(r);
      if (i !== -1) queue.splice(i, 1);
      reject(new Error('helper timeout'));
      const p = proc;
      if (p) { proc = null; failAll(new Error('helper restarted')); try { p.kill(); } catch {} scheduleRestart(); }
    }, TIMEOUT_MS);
    queue.push(r);
    try { proc.stdin.write(line + '\n'); } catch (e) {
      clearTimeout(r.timer);
      queue.splice(queue.indexOf(r), 1);
      reject(e);
    }
  });
}

function startHelper() {
  if (startPromise && proc) return startPromise;
  stopped = false;
  if (!proc) spawnProc();
  startPromise = send('screen')
    .then((o) => { if (o && o.screen) lastScreen = o.screen; return true; })
    .catch(() => false);
  return startPromise;
}

async function getState() {
  if (stopped) return EMPTY();
  try {
    const s = await send('state');
    if (!s || !Array.isArray(s.windows)) return EMPTY();
    if (s.screen && s.screen.w > 0) lastScreen = s.screen;
    return s;
  } catch {
    return EMPTY();
  }
}

async function warp(x, y) {
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new TypeError('warp needs finite numbers');
  }
  if (stopped) throw new Error('helper not running');
  if (!lastScreen || !(lastScreen.w > 0)) {
    const o = await send('screen');
    if (o && o.screen) lastScreen = o.screen;
  }
  const w = lastScreen && lastScreen.w > 0 ? lastScreen.w : 0;
  const h = lastScreen && lastScreen.h > 0 ? lastScreen.h : 0;
  if (!w || !h) throw new Error('screen size unknown');
  const cx = Math.round(Math.min(Math.max(x, 0), w - 1));
  const cy = Math.round(Math.min(Math.max(y, 0), h - 1));
  await send(`warp ${cx} ${cy}`);
}

function stopHelper() {
  stopped = true;
  startPromise = null;
  const p = proc;
  proc = null;
  failAll(new Error('helper stopped'));
  if (p) { try { p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 300).unref(); }
}

module.exports = { startHelper, getState, warp, stopHelper, EMPTY_STATE: EMPTY };
