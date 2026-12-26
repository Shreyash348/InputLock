export type LockMode = 'none' | 'keyboard' | 'mouse' | 'cleaning' | 'touchpad';
export type LockStatus = 'off' | 'locked' | 'paused';

export interface AppSettings {
  cleaningSeconds: number;
  keyboardSeconds: number;
  mouseSeconds: number;
  touchpadSeconds: number;
  resumeDelaySeconds: number;
  pauseKeyVk: number;
  pauseKeyLabel: string;
}

export interface LockSnapshot {
  mode: LockMode;
  status: LockStatus;
  secondsLeft: number;
  resumeInSeconds: number;
  holdMsLeft: number;
  settings: AppSettings;
  touchpadNote: string;
}

export interface InputLockBridge {
  isOverlay: boolean;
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
}

declare global {
  interface Window {
    inputlock?: InputLockBridge;
  }
}
