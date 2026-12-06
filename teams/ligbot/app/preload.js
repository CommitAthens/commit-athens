const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nuisance', {
  on: (channel, fn) => ipcRenderer.on(channel, (_e, data) => fn(data)),
  done: () => ipcRenderer.send('done'),
  mouse: (overCharacter) => ipcRenderer.send('mouse', overCharacter),
  poke: () => ipcRenderer.send('poke'),
  helpAnswer: (answer) => ipcRenderer.send('help-answer', answer),
});
