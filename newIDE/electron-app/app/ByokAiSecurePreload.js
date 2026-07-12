const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, payload) => ipcRenderer.invoke(channel, payload);

contextBridge.exposeInMainWorld('gdevelopByokAi', {
  getSettings: () => invoke('byok-ai-get-settings'),
  configure: settings => invoke('byok-ai-configure', settings),
  complete: request => invoke('byok-ai-complete', request),
});
