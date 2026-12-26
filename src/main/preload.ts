import { contextBridge, ipcRenderer } from 'electron';
import type { LockSnapshot } from './lockEngine';
import type { AppSettings } from './settings';

export interface InputLockBridge {
  getState(): Promise<LockSnapshot>;
  startLock(mode: string): Promise<{ ok: boolean; error?: string }>;
  stopLock(): Promise<void>;
  setPaused(paused: boolean): Promise<void>;
  setPauseKey(vk: number, label: string): Promise<void>;
  updateSettings(patch: Partial<AppSettings>): Promise<void>;
  openOverlay(): Promise<void>;
  closeOverlay(): Promise<void>;
  onState(cb: (s: LockSnapshot) => void): () => void;
  minimize(): Promise<void>;
  close(): Promise<void>;
  isOverlay: boolean;
}

const isOverlay = new URLSearchParams(window.location.search).get('overlay') === '1';

contextBridge.exposeInMainWorld('inputlock', {
  isOverlay,
  getState: () => ipcRenderer.invoke('lock:getState'),
  startLock: (mode: string) => ipcRenderer.invoke('lock:start', mode),
  stopLock: () => ipcRenderer.invoke('lock:stop'),
  setPaused: (paused: boolean) => ipcRenderer.invoke('lock:setPaused', paused),
  setPauseKey: (vk: number, label: string) => ipcRenderer.invoke('lock:setPauseKey', vk, label),
  updateSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke('lock:updateSettings', patch),
  openOverlay: () => ipcRenderer.invoke('overlay:open'),
  closeOverlay: () => ipcRenderer.invoke('overlay:close'),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  close: () => ipcRenderer.invoke('window:close'),
  onState: (cb: (s: LockSnapshot) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, s: LockSnapshot) => cb(s);
    ipcRenderer.on('lock:state', listener);
    return () => ipcRenderer.removeListener('lock:state', listener);
  },
} as InputLockBridge);
