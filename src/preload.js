const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nandor', {
  platform: process.platform,
  saveImage: (image) => ipcRenderer.invoke('image:save', image),
  copyImage: (png) => ipcRenderer.invoke('image:copy', png),
});
