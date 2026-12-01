'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('suite', {
  platform: process.platform,
  status: () => ipcRenderer.invoke('suite:status'),
  launch: (id) => ipcRenderer.invoke('suite:launch', id),
  install: (id) => ipcRenderer.invoke('suite:install', id),
  sandbox: () => ipcRenderer.invoke('suite:sandbox'),
  minimize: () => ipcRenderer.invoke('win:minimize'),
  maximize: () => ipcRenderer.invoke('win:maximize'),
  close: () => ipcRenderer.invoke('win:close'),
  on: (ch, fn) => { if (['suite:refresh', 'suite:max'].includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d)); },
});
