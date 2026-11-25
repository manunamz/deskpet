import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('sprig', {
  send: (channel: string, ...a: unknown[]) => ipcRenderer.send(`sprig:${channel}`, ...a),
  invoke: (channel: string, ...a: unknown[]) => ipcRenderer.invoke(`sprig:${channel}`, ...a),
  on: (channel: string, fn: (...a: any[]) => void) => { ipcRenderer.on(`sprig:${channel}`, (_e, ...a) => fn(...a)); },
});
