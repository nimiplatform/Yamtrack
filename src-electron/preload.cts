import { installNimiElectronRuntimeBridge } from '@nimiplatform/kit/shell/electron/preload-cjs';
import { contextBridge, ipcRenderer } from 'electron';

installNimiElectronRuntimeBridge({ contextBridge, ipcRenderer });

contextBridge.exposeInMainWorld('yamtrackNimiHost', {
  connect: (payload: { serverUrl: string; apiKey: string; authScheme: 'api-key' | 'bearer' }) =>
    ipcRenderer.invoke('yamtrack:connect', payload),
  disconnect: () => ipcRenderer.invoke('yamtrack:disconnect'),
  getConnection: () => ipcRenderer.invoke('yamtrack:get-connection'),
  getReconnectHint: () => ipcRenderer.invoke('yamtrack:get-reconnect-hint'),
  openExternal: (url: string) => ipcRenderer.invoke('yamtrack:open-external', { url }),
  testConnection: (payload: { serverUrl: string; apiKey: string; authScheme: 'api-key' | 'bearer' }) =>
    ipcRenderer.invoke('yamtrack:test-connection', payload),
});
