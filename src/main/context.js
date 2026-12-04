'use strict';
// Polls the helper once a second and builds the `world` object for the renderer.
// world: { windows:[{id, app, title, x, y, w, h}], front:{app, title} | null,
//          idleSec, mouseDown, hour, appSwitches, cursor, screen }

const POLL_MS = 1000;
const SWITCH_WINDOW_MS = 5 * 60 * 1000;

function createContext({ helper, getSettings = () => ({}), getIdleSec = () => 0 } = {}) {
  let timer = null;
  let running = false;
  let busy = false;
  let last = null;
  let lastFrontApp = null;
  let switches = []; // timestamps of front-app changes

  function settings() {
    try { return getSettings() || {}; } catch { return {}; }
  }

  function idle() {
    try { const v = Number(getIdleSec()); return Number.isFinite(v) && v >= 0 ? v : 0; } catch { return 0; }
  }

  function build(state, now) {
    const sendTitles = settings().sendTitles !== false;
    const windows = (state && Array.isArray(state.windows) ? state.windows : []).map((w) => ({
      id: w.id,
      app: String(w.app || ''),
      title: sendTitles ? String(w.title || '') : '',
      x: w.x, y: w.y, w: w.w, h: w.h,
    }));
    const front = windows.length ? { app: windows[0].app, title: windows[0].title } : null;
    if (front && front.app && front.app !== lastFrontApp) {
      if (lastFrontApp !== null) switches.push(now);
      lastFrontApp = front.app;
    }
    switches = switches.filter((t) => now - t <= SWITCH_WINDOW_MS);
    return {
      windows,
      front,
      idleSec: idle(),
      mouseDown: !!(state && state.mouseDown),
      hour: new Date(now).getHours(),
      appSwitches: switches.length,
      cursor: state && state.cursor ? { x: state.cursor.x, y: state.cursor.y } : null,
      screen: state && state.screen ? { w: state.screen.w, h: state.screen.h } : null,
    };
  }

  async function tick(onWorld) {
    if (!running || busy) return;
    busy = true;
    try {
      let state = null;
      try { state = helper && helper.getState ? await helper.getState() : null; } catch { state = null; }
      if (!running) return;
      last = build(state, Date.now());
      if (onWorld) { try { onWorld(last); } catch (e) { /* a bad listener must not stop polling */ } }
    } finally {
      busy = false;
    }
  }

  return {
    start(onWorld) {
      if (running) return;
      running = true;
      tick(onWorld);
      timer = setInterval(() => tick(onWorld), POLL_MS);
    },
    stop() {
      running = false;
      if (timer) clearInterval(timer);
      timer = null;
    },
    latest() { return last; },
  };
}

module.exports = { createContext };
