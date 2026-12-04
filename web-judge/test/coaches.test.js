const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const coaches = require('../coaches');
const { classifyOne } = require('../analyzer');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function start(t, env = {}) {
  const probe = http.createServer();
  probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), TOKEN_BUDGET: '0', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  t.after(async () => { if (child.exitCode === null) { child.kill(); await once(child, 'exit'); } });
  let output = '';
  child.stdout.on('data', data => output += data);
  child.stderr.on('data', data => output += data);
  for (let i = 0; i < 100; i++) {
    if (output.includes('Judge Biasworth on')) return `http://127.0.0.1:${port}`;
    if (child.exitCode !== null) throw new Error(output);
    await delay(50);
  }
  throw new Error('Server did not start: ' + output);
}
async function post(base, route, body = {}) {
  const r = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
}
async function init(t, base, room, key = '') {
  const abort = new AbortController(); t.after(() => abort.abort());
  const response = await fetch(`${base}/api/events?room=${room}&key=${key}`, { signal: abort.signal });
  const reader = response.body.getReader();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) throw new Error('Stream closed without init');
    buffer += new TextDecoder().decode(value);
    const match = buffer.match(/data: (.+)\n\n/);
    if (match) return JSON.parse(match[1]);
  }
}

test('coaches stay private, fill context literally, and avoid consecutive offline repeats', async t => {
  const base = await start(t);
  const list = await (await fetch(base + '/api/coaches')).json();
  assert.deepEqual(list, coaches.map(({ id, emoji, name, tag }) => ({ id, emoji, name, tag })));
  const { data: room } = await post(base, '/api/room', { name: 'Main' });
  const route = `/api/coach?room=${room.code}`;
  assert.equal((await post(base, route, { coach: 'rizz' })).status, 403);
  assert.equal((await post(base, route, { key: 'wrong', coach: 'rizz' })).status, 403);
  assert.equal((await post(base, route, { key: room.mainKey, coach: 'unknown' })).status, 404);
  const partner = 'Partner {x} $&';
  await post(base, `/api/join?room=${room.code}`, { name: partner });
  const text = 'The extraordinary anniversary fries disappeared.';
  await post(base, `/api/message?room=${room.code}`, { text });
  for (const coach of coaches) {
    let previous;
    const expected = coach.lines.map(line => line.replace(/\{([pqx])\}/g, (_, key) => ({ p: partner, q: text.slice(0, 40), x: 'extraordinary' })[key]));
    for (let i = 0; i < 15; i++) {
      const { status, data } = await post(base, route, { key: room.mainKey, coach: coach.id });
      assert.equal(status, 200); assert.equal(data.source, 'offline');
      assert(expected.includes(data.text)); assert.notEqual(data.text, previous);
      assert.deepEqual(data.detect, classifyOne(data.text)); previous = data.text;
    }
  }
  const p = await init(t, base, room.code);
  assert.equal(p.role, 'partner'); assert.equal(p.history.length, 1);
  assert.deepEqual(Object.keys(p.history[0]).sort(), ['from', 'id', 'text', 'ts']);
});

test('busy state survives reconnect and rejects coach/message requests without altering history', async t => {
  const base = await start(t);
  const { data: room } = await post(base, '/api/room');
  await post(base, `/api/judge?room=${room.code}`, { key: room.mainKey });
  const snapshot = await init(t, base, room.code, room.mainKey);
  assert.equal(snapshot.busy, true);
  for (const route of ['/api/message', '/api/coach']) {
    assert.equal((await post(base, `${route}?room=${room.code}`, { key: room.mainKey, text: 'Keep my draft', coach: 'rizz' })).status, 409);
  }
  assert.equal((await init(t, base, room.code)).history.length, 0);
});

test('AI uses six chat messages and falls back after failure or exhausted budget', async t => {
  const calls = []; let fail = true;
  const upstream = http.createServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    calls.push({ url: req.url, body: JSON.parse(body) });
    res.setHeader('Content-Type', 'application/json');
    if (fail) { res.statusCode = 503; res.end(JSON.stringify({ error: 'unavailable', usage: { total_tokens: 10 } })); }
    else res.end(JSON.stringify({ choices: [{ message: { content: 'Let us settle this over fries.' } }], usage: { total_tokens: 850 } }));
  });
  upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening');
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const base = await start(t, { TOKEN_BUDGET: '1000', LLM_API_URL: `http://127.0.0.1:${upstream.address().port}/v1/`, LLM_API_KEY: 'test-key', LLM_MODEL: 'test-model' });
  const { data: room } = await post(base, '/api/room', { name: 'Main' });
  for (let i = 0; i < 8; i++) await post(base, `/api/message?room=${room.code}`, { text: 'message-' + i });
  await post(base, `/api/bribe?room=${room.code}`, { key: room.mainKey });
  const route = `/api/coach?room=${room.code}`, input = { key: room.mainKey, coach: 'guilt' };
  assert.equal((await post(base, route, input)).data.source, 'offline');
  fail = false;
  assert.equal((await post(base, route, input)).data.source, 'ai');
  assert.equal((await post(base, route, input)).data.source, 'offline');
  assert.equal(calls.length, 2);
  const { url, body } = calls[1];
  assert.equal(url, '/v1/chat/completions'); assert.equal(body.max_tokens, 60); assert.equal(body.temperature, 1.1);
  assert.equal(body.model, 'test-model'); assert(body.messages[0].content.includes('Guilt Grandma'));
  assert(!body.messages[1].content.includes('message-1')); assert(!body.messages[1].content.includes('Donut'));
  assert.equal(body.messages[1].content.split('\n').length, 6);
});

function ui() {
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, { value: '', textContent: '', disabled: false, classList: { toggle() {}, add() {}, remove() {} }, appendChild() {}, replaceChildren() {}, focus() {} });
    return nodes.get(id);
  };
  const context = vm.createContext({ URLSearchParams, location: { search: '' }, localStorage: { getItem() { return null; } },
    document: { body: element('body'), getElementById: element, querySelectorAll: () => [], createElement: () => element(Symbol()) },
    fetch: async () => ({ json: async () => [] }), confirm: () => true,
  });
  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  return { context, element, run: source => vm.runInContext(source, context) };
}

test('failed sends preserve drafts and allow retry', async () => {
  const { context, element, run } = ui();
  element('text').value = 'My unsent draft';
  context.fetch = async () => ({ json: async () => ({ error: 'Court is busy' }) });
  await run('send()');
  assert.equal(element('text').value, 'My unsent draft');
  assert.match(element('messageStatus').textContent, /Message not sent/);
  assert.equal(element('send').disabled, false);
  context.fetch = async () => { throw new Error('Offline'); };
  await run('send()'); assert.equal(element('text').value, 'My unsent draft');
});

test('pending sends prevent duplicates and preserve a newly typed draft', async () => {
  const { context, element, run } = ui();
  let resolve; let calls = 0;
  context.fetch = () => { calls++; return new Promise(r => resolve = r); };
  element('text').value = 'First message';
  const pending = run('send()'); await run('send()');
  assert.equal(calls, 1); assert.equal(element('send').disabled, true);
  element('text').value = 'Next message';
  resolve({ json: async () => ({ ok: true }) }); await pending;
  assert.equal(element('text').value, 'Next message');
  run('setCourtBusy(true)'); await run('send()'); assert.equal(calls, 1);
});

test('editing a coach reply protects an existing draft', () => {
  const { context, element, run } = ui();
  run('suggestion = "Suggested reply"'); element('text').value = 'Existing draft';
  context.confirm = () => false; element('coachEdit').onclick();
  assert.equal(element('text').value, 'Existing draft');
  context.confirm = () => true; element('coachEdit').onclick();
  assert.equal(element('text').value, 'Suggested reply');
  assert.equal(run('suggestion'), '');
});


test('reconnecting renders history without treating array indexes as live-message flags', () => {
  const { context, run } = ui();
  context.flags = [];
  run(`
    EventSource = function () {};
    addMsg = (message, live) => flags.push(live);
    connect();
    es.onmessage({ data: JSON.stringify({
      type: "init", role: "partner", names: {}, score: { main: 1, partner: 0 },
      history: [{ text: "hello" }, { text: "VERDICT: Main wins." }],
      model: { accuracy: 0.92, conversations: 10000 }
    }) });
  `);
  assert.deepEqual(Array.from(context.flags), [undefined, undefined]);
});


test('GaslAIght import preserves speakers and only the owner can access the case', async t => {
  const base = await start(t);
  const transcript = {
    names: { main: 'Alex', partner: 'Sam' },
    messages: [{ from: 'partner', text: 'Who ate the fries?' }, { from: 'main', text: 'Define ate.' }],
  };
  assert.equal((await post(base, '/api/import', { messages: [{ from: 'judge', text: 'Invalid sender' }] })).status, 400);
  assert.equal((await post(base, '/api/import', { messages: Array(13).fill(transcript.messages[0]) })).status, 400);
  const result = await post(base, '/api/import', transcript);
  assert.equal(result.status, 201);
  const { code, mainKey } = result.data;
  const snapshot = await init(t, base, code, mainKey);
  assert.equal(snapshot.privateCase, true);
  assert.equal(snapshot.role, 'main');
  assert.deepEqual(snapshot.names, transcript.names);
  assert.deepEqual(snapshot.history.map(({ from, text }) => ({ from, text })), transcript.messages);
  assert.equal((await fetch(`${base}/api/events?room=${code}`)).status, 404);
  for (const route of ['join', 'message', 'judge', 'coach']) {
    assert.equal((await post(base, `/api/${route}?room=${code}`, { key: 'wrong', text: 'fail' })).status, 404);
  }
  assert.equal((await post(base, `/api/demo?room=${code}`, { key: mainKey })).status, 404);
  const reply = await post(base, `/api/coach?room=${code}`, { key: mainKey, coach: 'sorry' });
  assert.equal(reply.status, 200);
  assert.equal(reply.data.source, 'offline');
});
