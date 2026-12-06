// Stand-in for src/main/preload.js when a page is rendered by scripts/snap.js.
// There is no main process behind it, so every call is a harmless no-op.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('frayme', {
  on: () => () => {},
  send: () => {},
  invoke: (channel) => {
    if (channel === 'banter') return Promise.resolve({ lines: [], source: 'none' });
    if (channel === 'files:list') return Promise.resolve([]);
    return Promise.resolve(null);
  },
});
