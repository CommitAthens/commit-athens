'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createBrain, extractJson } = require('../src/main/brain');
const { canned, EVENTS } = require('../src/main/lines');
const { loadEnv } = require('../src/main/env');

const ENV = { LLM_BASE_URL: 'https://example.test/v1', LLM_API_KEY: 'test-key', LLM_MODEL: 'test-model' };
const realFetch = globalThis.fetch;

function reply(content, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ choices: [{ message: { content } }] }),
  };
}
function stub(fn) { globalThis.fetch = fn; }
function brain(opts = {}) {
  return createBrain({ env: ENV, getSettings: () => ({ useLLM: true, sendTitles: true, ...(opts.settings || {}) }),
    timeoutMs: opts.timeoutMs || 1500, backoffMs: 10 });
}
const GOOD = JSON.stringify({ lines: [{ who: 'rogue', text: 'Nice tabs.' }, { who: 'good', text: 'Drink water!' }] });

test.afterEach(() => { globalThis.fetch = realFetch; });

test('good JSON passes', async () => {
  let calls = 0, sent;
  stub(async (url, init) => { calls++; sent = { url, init }; return reply(GOOD); });
  const r = await brain().banter({ event: 'ambient', app: 'Safari' });
  assert.strictEqual(r.source, 'llm');
  assert.deepStrictEqual(r.lines, [{ who: 'rogue', text: 'Nice tabs.' }, { who: 'good', text: 'Drink water!' }]);
  assert.strictEqual(calls, 1);
  assert.strictEqual(sent.url, 'https://example.test/v1/chat/completions');
  assert.strictEqual(JSON.parse(sent.init.body).model, 'test-model');
});

test('fenced JSON with prose passes', async () => {
  stub(async () => reply('Sure! Here you go:\n```json\n' + GOOD + '\n```\nEnjoy'));
  const r = await brain().banter({ event: 'heist', file: 'a.txt' });
  assert.strictEqual(r.source, 'llm');
  assert.strictEqual(r.lines.length, 2);
});

test('bad lines are dropped and long lines clamped', async () => {
  const long = 'word '.repeat(40);
  stub(async () => reply(JSON.stringify({ lines: [{ who: 'narrator', text: 'x' }, { who: 'good', text: long }, { who: 'rogue', text: '' }] })));
  const r = await brain().banter({ event: 'ambient' });
  assert.strictEqual(r.source, 'llm');
  assert.strictEqual(r.lines.length, 1);
  assert.ok(r.lines[0].text.length <= 90);
});

test('file names keep underscores, markdown and emoji are stripped', async () => {
  stub(async () => reply(JSON.stringify({ lines: [{ who: 'Red', text: '**final_final_v3.docx** 😏' }] })));
  const r = await brain().banter({ event: 'file_roast' });
  assert.deepStrictEqual(r.lines, [{ who: 'rogue', text: 'final_final_v3.docx' }]);
});

test('garbage falls back to canned', async () => {
  stub(async () => reply('lol no json here'));
  const r = await brain().banter({ event: 'graffiti' });
  assert.strictEqual(r.source, 'canned');
  assert.ok(r.lines.length >= 1);
});

test('timeout falls back without stalling', async () => {
  stub((url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  }));
  const b = brain({ timeoutMs: 200 });
  const t0 = Date.now();
  const r = await b.banter({ event: 'intro' });
  assert.strictEqual(r.source, 'canned');
  assert.ok(Date.now() - t0 < 1000, 'took too long');
  assert.strictEqual(b.status().lastError, 'timeout');
});

test('500 then 200 succeeds on retry', async () => {
  let calls = 0;
  stub(async () => (++calls === 1 ? reply('oops', 500) : reply(GOOD)));
  const r = await brain().banter({ event: 'ambient' });
  assert.strictEqual(r.source, 'llm');
  assert.strictEqual(calls, 2);
});

test('network error then 200 succeeds on retry', async () => {
  let calls = 0;
  stub(async () => { if (++calls === 1) throw new TypeError('fetch failed'); return reply(GOOD); });
  const r = await brain().banter({ event: 'ambient' });
  assert.strictEqual(r.source, 'llm');
});

test('breaker opens after 3 failures', async () => {
  let calls = 0;
  stub(async () => { calls++; return reply('nope', 400); });
  const b = brain();
  for (let i = 0; i < 3; i++) assert.strictEqual((await b.banter({ event: 'ambient' })).source, 'canned');
  assert.strictEqual(calls, 3);
  assert.strictEqual(b.status().failures, 3);
  const r = await b.banter({ event: 'ambient' });
  assert.strictEqual(r.source, 'canned');
  assert.strictEqual(calls, 3, 'network should be skipped while breaker is open');
});

test('useLLM false or empty key returns canned without network', async () => {
  let calls = 0;
  stub(async () => { calls++; return reply(GOOD); });
  const off = createBrain({ env: ENV, getSettings: () => ({ useLLM: false }) });
  assert.strictEqual((await off.banter({ event: 'ambient' })).source, 'canned');
  const nokey = createBrain({ env: { ...ENV, LLM_API_KEY: '' }, getSettings: () => ({ useLLM: true }) });
  assert.strictEqual((await nokey.banter({ event: 'ambient' })).source, 'canned');
  assert.strictEqual(calls, 0);
});

test('sendTitles false keeps the title out of the request', async () => {
  let body = '';
  stub(async (url, init) => { body = init.body; return reply(GOOD); });
  await brain({ settings: { sendTitles: false } }).banter({ event: 'loiter_window', app: 'Safari', title: 'SECRET-TITLE' });
  assert.ok(!body.includes('SECRET-TITLE'));
  await brain().banter({ event: 'loiter_window', app: 'Safari', title: 'SECRET-TITLE' });
  assert.ok(body.includes('SECRET-TITLE'));
});

test('prefetch is reused by banter', async () => {
  let calls = 0;
  stub(async () => { calls++; return reply(GOOD); });
  const b = brain();
  b.prefetch({ event: 'auction' });
  const r = await b.banter({ event: 'auction' });
  assert.strictEqual(r.source, 'llm');
  assert.strictEqual(calls, 1);
});

test('status has no secret', async () => {
  stub(async () => reply(GOOD));
  const b = brain();
  await b.banter({ event: 'ambient' });
  const s = b.status();
  assert.ok(!JSON.stringify(s).includes('test-key'));
  assert.deepStrictEqual(Object.keys(s).slice(0, 5), ['enabled', 'model', 'lastSource', 'lastError', 'failures']);
});

test('banter never rejects even if fetch throws synchronously', async () => {
  stub(() => { throw new Error('boom'); });
  const r = await brain().banter(null);
  assert.strictEqual(r.source, 'canned');
});

test('extractJson handles braces inside strings', () => {
  assert.deepStrictEqual(extractJson('x {"a":"}{"} y'), { a: '}{' });
});

test('canned covers every event with valid lines', () => {
  const vars = { file: 'final_final_v3.docx', app: 'Safari', title: 'Inbox', winner: 'good', files: ['a', 'b'], hour: 23 };
  for (const ev of EVENTS) {
    for (let i = 0; i < 20; i++) {
      const r = canned(ev, vars);
      assert.ok(r.lines.length >= 1 && r.lines.length <= 3, ev);
      for (const l of r.lines) {
        assert.ok(l.who === 'rogue' || l.who === 'good', ev);
        assert.ok(l.text.length > 0 && l.text.length <= 90, `${ev}: ${l.text}`);
        assert.ok(!/\{(file|app|title|winner)\}/.test(l.text), `unfilled placeholder in ${ev}`);
      }
    }
  }
});

test('loadEnv parses KEY=VALUE and tolerates missing file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frayme-env-'));
  const f = path.join(dir, 'x.env');
  fs.writeFileSync(f, '# c\nA=1\nexport B="two words"\nC = three # note\n\nbad line\n');
  assert.deepStrictEqual(loadEnv(f), { A: '1', B: 'two words', C: 'three' });
  assert.deepStrictEqual(loadEnv(path.join(dir, 'missing.env')), {});
});
