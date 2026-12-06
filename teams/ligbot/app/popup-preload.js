// Popup windows (dialogs) only need to tell main "OK was clicked".
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('popup', {
  ok: (depth) => ipcRenderer.send('dialog-ok', depth),
});
