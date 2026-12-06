// The only bridge between a renderer page and the main process.
// Renderer pages get no Node access; they can use these named channels only.
const { contextBridge, ipcRenderer } = require('electron');

const ON = new Set(['cursor', 'world', 'settings', 'files', 'command']);
const SEND = new Set(['ready', 'mouse-capture', 'warp', 'log']);
const INVOKE = new Set([
  'banter',
  'files:list',
  'settings:get',
  'settings:set',
  'settings:pickSandbox',
  'app:info',
  'app:command',
]);

contextBridge.exposeInMainWorld('frayme', {
  on(channel, cb) {
    if (!ON.has(channel)) return () => {};
    const fn = (_event, data) => cb(data);
    ipcRenderer.on(channel, fn);
    return () => ipcRenderer.removeListener(channel, fn);
  },
  send(channel, data) {
    if (SEND.has(channel)) ipcRenderer.send(channel, data);
  },
  invoke(channel, data) {
    if (!INVOKE.has(channel)) return Promise.reject(new Error(`channel not allowed: ${channel}`));
    return ipcRenderer.invoke(channel, data);
  },
});
