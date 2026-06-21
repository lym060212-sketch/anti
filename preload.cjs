const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  readDb: () => ipcRenderer.invoke('db:read'),
  writeDb: (data) => ipcRenderer.invoke('db:write', data),
});
