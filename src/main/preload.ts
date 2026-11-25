import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('deskpet', {
  send: (channel: string, ...a: unknown[]) => ipcRenderer.send(`deskpet:${channel}`, ...a),
  invoke: (channel: string, ...a: unknown[]) => ipcRenderer.invoke(`deskpet:${channel}`, ...a),
  on: (channel: string, fn: (...a: any[]) => void) => { ipcRenderer.on(`deskpet:${channel}`, (_e, ...a) => fn(...a)); },
});
