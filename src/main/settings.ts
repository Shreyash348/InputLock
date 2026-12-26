import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export interface AppSettings {
  cleaningSeconds: number;
  keyboardSeconds: number; // 0 = until manually unlocked
  mouseSeconds: number; // 0 = until manually unlocked
  touchpadSeconds: number; // 0 = until manually unlocked
  resumeDelaySeconds: number;
  pauseKeyVk: number; // 0 = none captured yet
  pauseKeyLabel: string;
}

const DEFAULTS: AppSettings = {
  cleaningSeconds: 30,
  keyboardSeconds: 0,
  mouseSeconds: 0,
  touchpadSeconds: 0,
  resumeDelaySeconds: 5,
  pauseKeyVk: 20, // Caps Lock
  pauseKeyLabel: 'Caps Lock',
};

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json');
}

export function loadSettings(): AppSettings {
  try {
    const p = settingsPath();
    if (existsSync(p)) {
      const raw = JSON.parse(readFileSync(p, 'utf-8')) as Partial<AppSettings>;
      return { ...DEFAULTS, ...raw };
    }
  } catch {
    // corrupted settings must never block startup
  }
  return { ...DEFAULTS };
}

export function saveSettings(s: AppSettings): void {
  try {
    const dir = app.getPath('userData');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(settingsPath(), JSON.stringify(s, null, 2), 'utf-8');
  } catch {
    // ignore write failures; in-memory settings still apply for this session
  }
}
