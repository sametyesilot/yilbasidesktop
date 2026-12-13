// Sahne (renderer) ile ana süreç arasındaki küçük ve güvenli köprü
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('yilbasi', {
  init: () => ipcRenderer.invoke('scene:init'),
  setInteractive: (on) => ipcRenderer.send('scene:interactive', !!on),
  saveMode: (m) => ipcRenderer.send('scene:mode', m),
  onLayout: (cb) => ipcRenderer.on('scene:layout', (_e, l) => cb(l)),
  onSettings: (cb) => ipcRenderer.on('scene:settings', (_e, s) => cb(s)),
  onSend: (cb) => ipcRenderer.on('scene:send', () => cb()),
});
