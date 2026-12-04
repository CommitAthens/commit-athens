'use strict';
// LLM banter with canned fallback. Never throws, never rejects, never logs secrets.
const { canned } = require('./lines');

const TIMEOUT_MS = 4500;
const BREAKER_AFTER = 3;
const BREAKER_MS = 60000;
const CACHE_MS = 30000;
const MAX_LINE = 90;

const SYSTEM_PROMPT = [
  'You write dialogue for two tiny stick-figure assistants who live on the user\'s Mac desktop.',
  'RED ("rogue"): smug, passive-aggressive, petty, deadpan. Mocks the user\'s file names, app choice,',
  'time of day and productivity. Example: "Still on this tab? Brave." or "final_final_v3. Bold."',
  'Never slurs, never cruel about real personal traits, nothing sexual, no profanity.',
  'BLUE ("good"): earnest, over-helpful, loyal to the user, slightly exhausted by Red.',
  'Gives real, short, useful tips when asked (save work, stretch, water, real shortcuts for the',
  'front app), apologises for Red, cheers the user on.',
  'Blue gets equal time: Blue must speak in at least half of your replies, usually answering Red.',
  'Reply with STRICT JSON only, no prose, no code fences:',
  '{"lines":[{"who":"rogue"|"good","text":"..."}]}',
  '1 to 4 lines. Each text at most 90 characters, plain text, no emoji, no markdown, no quotes around it.',
  'Be specific to the event and context you are given. Be genuinely funny. Short beats long.',
].join('\n');

const EVENT_HINTS = {
  ambient: 'Idle chatter about what the user is doing right now.',
  heist: 'Red is stealing a (drawn copy of a) file; Blue objects.',
  file_roast: 'Red roasts a file name.',
  fight_start: 'A fight between Red and Blue is about to begin.',
  rogue_wins: 'Red just won the fight.',
  good_wins: 'Blue just won the fight.',
  fake_dialogs: 'Red spawned fake scary system alerts; Blue tears them up.',
  graffiti: 'Red is spray-painting the screen; Blue mops it.',
  loiter_window: 'Red is sitting on top of the user\'s window.',
  sleep_on_cursor: 'Red is napping on the mouse pointer while the user is idle.',
  woken: 'The user moved the mouse and woke Red up.',
  auction: 'Red is auctioning the user\'s files on a parody dark web; Blue seizes it.',
  mouse_kick: 'Red just kicked the user\'s mouse pointer.',
  user_slap: 'The user clicked (slapped) one of them.',
  user_fling: 'The user grabbed and threw one of them.',
  user_highfive: 'The user high-fived Blue.',
  good_tip: 'Blue gives one real, short, useful tip, ideally a real shortcut for the front app.',
  good_tidy: 'Blue is cleaning up the screen.',
  good_apology: 'Blue apologises to the user for Red.',
  bet_won: 'The user bet on the fight and won.',
  bet_lost: 'The user bet on the fight and lost.',
  intro: 'They appear on screen for the first time and introduce themselves.',
  outro: 'They are leaving the screen.',
};

function clip(s, n) {
  s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) : s;
}

function buildUserMessage(req, sendTitles) {
  const ctx = { event: req.event, about: EVENT_HINTS[req.event] || '' };
  if (req.app) ctx.frontApp = clip(req.app, 40);
  if (sendTitles && req.title) ctx.windowTitle = clip(req.title, 80);
  if (Array.isArray(req.files) && req.files.length) ctx.files = req.files.slice(0, 12).map((f) => clip(f, 60));
  if (req.file) ctx.file = clip(req.file, 60);
  if (req.winner) ctx.winner = req.winner === 'good' ? 'Blue' : req.winner === 'rogue' ? 'Red' : clip(req.winner, 20);
  if (req.bet) ctx.userBetOn = req.bet === 'good' ? 'Blue' : req.bet === 'rogue' ? 'Red' : clip(req.bet, 20);
  if (req.score && typeof req.score === 'object') ctx.score = { red: +req.score.rogue || 0, blue: +req.score.good || 0 };
  if (Number.isFinite(+req.idleSec) && req.idleSec != null) ctx.userIdleSeconds = Math.round(+req.idleSec);
  if (Number.isFinite(+req.hour) && req.hour != null) ctx.localHour = +req.hour;
  if (req.extra != null) ctx.extra = clip(typeof req.extra === 'string' ? req.extra : JSON.stringify(req.extra), 200);
  return 'Event and context:\n' + JSON.stringify(ctx) + '\nWrite the lines now. JSON only.';
}

// Tolerant: strip code fences, find the first balanced {...}.
function extractJson(text) {
  if (typeof text !== 'string') return null;
  let s = text.replace(/```(?:json)?/gi, '').trim();
  try { return JSON.parse(s); } catch { /* fall through */ }
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try { return JSON.parse(s.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;

function cleanLines(obj) {
  const arr = obj && Array.isArray(obj.lines) ? obj.lines : Array.isArray(obj) ? obj : null;
  if (!arr) return null;
  const out = [];
  for (const l of arr) {
    if (!l || typeof l !== 'object') continue;
    let who = String(l.who || '').toLowerCase().trim();
    if (who === 'red') who = 'rogue';
    if (who === 'blue') who = 'good';
    if (who !== 'rogue' && who !== 'good') continue;
    let text = String(l.text == null ? '' : l.text)
      .replace(EMOJI, '').replace(/\*\*|__|[*`]/g, '').replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim()
      .replace(/^["'“]+|["'”]+$/g, '').trim();
    if (!text) continue;
    if (text.length > MAX_LINE) {
      const cut = text.slice(0, MAX_LINE - 1);
      const sp = cut.lastIndexOf(' ');
      text = (sp > 50 ? cut.slice(0, sp) : cut).replace(/[\s,;:-]+$/, '') + '…';
    }
    out.push({ who, text });
    if (out.length >= 4) break;
  }
  return out.length ? out : null;
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

class CallError extends Error {
  constructor(code, retryable) { super(code); this.code = code; this.retryable = retryable; }
}

function createBrain({ env = {}, getSettings = () => ({}), timeoutMs = TIMEOUT_MS, backoffMs = 250, breakerMs = BREAKER_MS } = {}) {
  env = env || {};
  const st = { lastSource: null, lastError: null, failures: 0, openUntil: 0, lastLatencyMs: null };
  const cache = new Map(); // event -> { promise, t }

  const settings = () => { try { return getSettings() || {}; } catch { return {}; } };
  const baseUrl = () => String(env.LLM_BASE_URL || '').trim().replace(/\/+$/, '');
  const key = () => String(env.LLM_API_KEY || '').trim();
  const model = () => String(env.LLM_MODEL || '').trim();
  const enabled = () => settings().useLLM !== false && !!key() && !!baseUrl() && !!model();

  const fallback = (req) => {
    let res;
    try { res = canned(req.event, req); } catch { res = { lines: [{ who: 'rogue', text: '...' }] }; }
    st.lastSource = 'canned';
    return { lines: res.lines, source: 'canned' };
  };

  async function attempt(req, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Math.max(1, ms));
    let res;
    try {
      res = await fetch(`${baseUrl()}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key()}` },
        body: JSON.stringify({
          model: model(),
          temperature: 0.95,
          max_tokens: 300,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildUserMessage(req, settings().sendTitles !== false) },
          ],
        }),
        signal: ctrl.signal,
      });
      if (res.status === 429 || res.status >= 500) throw new CallError(`http ${res.status}`, true);
      if (!res.ok) throw new CallError(`http ${res.status}`, false);
      let data;
      try { data = await res.json(); } catch { throw new CallError('bad response', false); }
      const msg = data && data.choices && data.choices[0] && data.choices[0].message;
      const content = msg && (typeof msg.content === 'string' ? msg.content
        : Array.isArray(msg.content) ? msg.content.map((p) => (p && p.text) || '').join('') : '');
      const lines = cleanLines(extractJson(content));
      if (!lines) throw new CallError('bad json', false);
      return lines;
    } catch (err) {
      if (err instanceof CallError) throw err;
      if (ctrl.signal.aborted) throw new CallError('timeout', false);
      throw new CallError('network', true);
    } finally {
      clearTimeout(timer);
    }
  }

  // Resolves to lines or null. Never rejects. Overall budget is timeoutMs.
  async function fetchLines(req) {
    const now = Date.now();
    if (st.failures >= BREAKER_AFTER && now < st.openUntil) { st.lastError = 'breaker open'; return null; }
    const deadline = now + timeoutMs;
    for (let i = 0; i < 2; i++) {
      try {
        const lines = await attempt(req, deadline - Date.now());
        st.failures = 0; st.openUntil = 0; st.lastError = null;
        st.lastLatencyMs = Date.now() - now;
        return lines;
      } catch (err) {
        const code = (err && err.code) || 'error';
        st.lastError = code;
        const left = deadline - Date.now();
        if (i === 0 && err && err.retryable && left > backoffMs + 600) { await sleep(backoffMs); continue; }
        break;
      }
    }
    st.failures++;
    if (st.failures >= BREAKER_AFTER) st.openUntil = Date.now() + breakerMs;
    return null;
  }

  function safeFetch(req) {
    return fetchLines(req).catch(() => null);
  }

  function shape(req) {
    req = req && typeof req === 'object' ? { ...req } : {};
    if (settings().sendTitles === false) delete req.title;
    return req;
  }

  function prefetch(req) {
    try {
      req = shape(req);
      if (!req.event || !enabled()) return;
      if (st.failures >= BREAKER_AFTER && Date.now() < st.openUntil) return;
      cache.set(req.event, { promise: safeFetch(req), t: Date.now() });
    } catch { /* never throw */ }
  }

  async function banter(rawReq) {
    let req;
    try {
      req = shape(rawReq);
      if (!enabled()) return fallback(req);
      let promise;
      const hit = cache.get(req.event);
      if (hit && Date.now() - hit.t < CACHE_MS) { cache.delete(req.event); promise = hit.promise; }
      else { if (hit) cache.delete(req.event); promise = safeFetch(req); }
      const lines = await promise;
      if (!lines) return fallback(req);
      st.lastSource = 'llm';
      return { lines, source: 'llm' };
    } catch {
      try { return fallback(req || {}); } catch { return { lines: [], source: 'canned' }; }
    }
  }

  function status() {
    return {
      enabled: enabled(),
      model: model(),
      lastSource: st.lastSource,
      lastError: st.lastError,
      failures: st.failures,
      lastLatencyMs: st.lastLatencyMs,
    };
  }

  return { banter, prefetch, status };
}

module.exports = { createBrain, SYSTEM_PROMPT, EVENT_HINTS, extractJson, cleanLines, buildUserMessage };
