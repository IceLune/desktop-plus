const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('maintenance', {
  snapshot: () => ipcRenderer.invoke('snapshot'),
  execute: name => ipcRenderer.invoke('execute', name),
  open: key => ipcRenderer.invoke('open', key),
  output: fn => ipcRenderer.on('output', (_, text) => fn(text)),
})
