'use strict';
// Settings window. Talks to main only through window.frayme.invoke.
(() => {
  const DEFAULTS = {
    sandboxDir: '', chaos: 2, popMinSec: 20, popMaxSec: 60, mouseKick: false,
    sendTitles: true, useLLM: true, sfx: true, fakeDialogs: true, graffiti: true, bets: true,
  };
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const api = window.frayme || { invoke: () => Promise.resolve(null), on: () => () => {} };
  let settings = { ...DEFAULTS };

  async function call(channel, data) {
    try { return await api.invoke(channel, data); } catch (err) { console.warn(channel, 'failed'); return null; }
  }

  // ---- render ----
  function renderSettings() {
    $('#sandboxPath').textContent = settings.sandboxDir || 'No folder chosen';
    $('#sandboxPath').title = settings.sandboxDir || '';
    for (const b of $$('#chaos button')) b.setAttribute('aria-checked', String(+b.dataset.v === +settings.chaos));
    if (document.activeElement !== $('#popMinSec')) $('#popMinSec').value = settings.popMinSec;
    if (document.activeElement !== $('#popMaxSec')) $('#popMaxSec').value = settings.popMaxSec;
    for (const cb of $$('input[data-key]')) cb.checked = !!settings[cb.dataset.key];
    document.querySelector('[data-key="sendTitles"]').disabled = !settings.useLLM;
    document.querySelector('[data-key="sendTitles"]').closest('.toggle').style.opacity = settings.useLLM ? '' : '.5';
  }

  function setStatus(el, text, cls) {
    el.textContent = text || '';
    el.className = 'status' + (cls ? ' ' + cls : '');
  }

  function renderInfo(info) {
    if (!info) { setStatus($('#sandboxStatus'), ''); return; }
    if (info.panicKey) $('#panicKey').textContent = prettyKey(info.panicKey);
    const sb = $('#sandboxStatus');
    if (!settings.sandboxDir && !info.sandboxDir) setStatus(sb, 'Pick a folder with a few junk files. Desktop clutter works great.', 'warn');
    else if (info.sandboxOk) setStatus(sb, `Looks good: ${info.fileCount ?? 0} file${info.fileCount === 1 ? '' : 's'} for the rogue to eye up.`, 'ok');
    else setStatus(sb, info.reason || 'That folder cannot be used.', 'bad');
    const llm = info.llm || {};
    let t;
    if (!settings.useLLM) t = 'Using the built-in line bank. Still rude, just offline.';
    else if (!llm.enabled) t = 'No model configured. Falling back to the built-in line bank.';
    else t = `Model: ${llm.model || 'unknown'}` + (llm.lastSource ? ` · last line from ${llm.lastSource === 'llm' ? 'the model' : 'the line bank'}` : '');
    setStatus($('#llmStatus'), t, llm.enabled && settings.useLLM ? 'ok' : '');
  }

  function prettyKey(k) {
    return String(k).replace(/CommandOrControl|CmdOrCtrl|Command|Cmd/gi, '⌘').replace(/Control|Ctrl/gi, '⌃')
      .replace(/Option|Alt/gi, '⌥').replace(/Shift/gi, '⇧').replace(/\+/g, ' ');
  }

  async function refreshInfo() { renderInfo(await call('app:info')); }

  // ---- save ----
  let pulseTimer = 0;
  function pulseSaved(text = 'Saved.') {
    const el = $('#saved');
    el.textContent = text; el.classList.add('pulse');
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(() => { el.classList.remove('pulse'); el.textContent = 'Changes save instantly.'; }, 1400);
  }

  async function save(patch) {
    settings = { ...settings, ...patch };
    renderSettings();
    const res = await call('settings:set', patch);
    if (res && typeof res === 'object' && !Array.isArray(res)) { settings = { ...DEFAULTS, ...settings, ...res }; renderSettings(); }
    pulseSaved();
    refreshInfo();
  }

  // ---- wire ----
  function wire() {
    $('#pickSandbox').addEventListener('click', async () => {
      const res = await call('settings:pickSandbox');
      if (!res) return;
      if (res.ok) { settings.sandboxDir = res.root; renderSettings(); pulseSaved('Folder set.'); refreshInfo(); }
      else if (res.reason && res.reason !== 'cancelled' && res.reason !== 'canceled') setStatus($('#sandboxStatus'), res.reason, 'bad');
    });

    for (const b of $$('#chaos button')) b.addEventListener('click', () => save({ chaos: +b.dataset.v }));

    for (const cb of $$('input[data-key]')) cb.addEventListener('change', () => save({ [cb.dataset.key]: cb.checked }));

    const numTimer = {};
    function onNum(id) {
      const el = $('#' + id);
      const commit = () => {
        clearTimeout(numTimer[id]);
        let min = Math.round(+$('#popMinSec').value), max = Math.round(+$('#popMaxSec').value);
        if (!Number.isFinite(min) || min < 5) min = 5;
        if (!Number.isFinite(max) || max < 5) max = 5;
        min = Math.min(min, 600); max = Math.min(max, 1200);
        const warn = $('#popWarn');
        if (max < min) { if (id === 'popMinSec') max = min; else min = max; }
        warn.hidden = !(min < 10);
        warn.textContent = min < 10 ? 'Under 10 seconds is a lot of sibling. You were warned.' : '';
        if (min === settings.popMinSec && max === settings.popMaxSec) return;
        save({ popMinSec: min, popMaxSec: max });
      };
      el.addEventListener('input', () => { clearTimeout(numTimer[id]); numTimer[id] = setTimeout(commit, 500); });
      el.addEventListener('change', commit);
      el.addEventListener('blur', () => { $('#popMinSec').value = settings.popMinSec; $('#popMaxSec').value = settings.popMaxSec; });
    }
    onNum('popMinSec'); onNum('popMaxSec');

    for (const b of $$('[data-cmd]')) {
      b.addEventListener('click', async () => {
        b.classList.add('flash');
        setTimeout(() => b.classList.remove('flash'), 400);
        await call('app:command', { type: b.dataset.cmd });
      });
    }

    api.on('settings', (s) => { if (s && typeof s === 'object') { settings = { ...DEFAULTS, ...s }; renderSettings(); refreshInfo(); } });
  }

  async function init() {
    wire();
    renderSettings();
    const s = await call('settings:get');
    if (s && typeof s === 'object') settings = { ...DEFAULTS, ...s };
    renderSettings();
    await refreshInfo();
    setInterval(refreshInfo, 5000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
