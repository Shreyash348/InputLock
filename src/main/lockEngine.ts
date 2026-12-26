import { BrowserWindow, app } from 'electron';
import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { AppSettings, saveSettings } from './settings';
import { readTouchpadEnabled, setTouchpadEnabled } from './touchpad';

export type LockMode = 'none' | 'keyboard' | 'mouse' | 'cleaning' | 'touchpad';
export type LockStatus = 'off' | 'locked' | 'paused';

export interface LockSnapshot {
  mode: LockMode;
  status: LockStatus;
  secondsLeft: number; // -1 = no timer
  resumeInSeconds: number; // -1 = not paused
  holdMsLeft: number; // 2000 = not holding, counts down while the mouse button is held
  settings: AppSettings;
  touchpadNote: string;
}

interface HelperState {
  mode: number;
  paused: boolean;
  pauseCount: number;
  holdTriggered: boolean;
  holdMsLeft: number;
  keyDown: number;
  running: boolean;
}

const MODE_CODE: Record<LockMode, number> = {
  none: 0,
  keyboard: 1,
  mouse: 2,
  cleaning: 3,
  touchpad: 4,
};

export class LockEngine {
  mode: LockMode = 'none';
  status: LockStatus = 'off';
  settings: AppSettings;
  private win: BrowserWindow | null = null;
  private proc: ChildProcessWithoutNullStreams | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private totalSeconds = 0; // 0 = no timer
  private remainingMs: number | null = null; // frozen remaining while paused
  private runStartedAt = 0;
  private runDurationMs = 0;
  private resumeAtMs: number | null = null;
  private lastPauseCount = 0;
  private lastSent = '';
  private touchpadNote = '';
  private helper: HelperState = { mode: 0, paused: false, pauseCount: 0, holdTriggered: false, holdMsLeft: 2000, keyDown: 0, running: false };
  private readyWaiters: { resolve: (ok: boolean, error: string) => void }[] = [];
  private overlayWin: BrowserWindow | null = null;
  private onOverlayClose: (() => void) | null = null;

  constructor(settings: AppSettings) {
    this.settings = settings;
  }

  attachWindow(win: BrowserWindow) {
    this.win = win;
  }

  attachOverlay(overlay: BrowserWindow | null, onClose?: () => void) {
    this.overlayWin = overlay;
    this.onOverlayClose = onClose || null;
  }

  private closeOverlayWindow() {
    const w = this.overlayWin;
    this.overlayWin = null;
    if (w && !w.isDestroyed()) {
      try { w.close(); } catch { /* ignore */ }
    }
    if (this.onOverlayClose) {
      const cb = this.onOverlayClose;
      this.onOverlayClose = null;
      try { cb(); } catch { /* ignore */ }
    }
  }

  private helperPath(): string {
    const candidates = [
      app.isPackaged
        ? join(process.resourcesPath, 'helper', 'InputLockHelper.exe')
        : join(app.getAppPath(), 'helper', 'InputLockHelper.exe'),
      join(process.cwd(), 'helper', 'InputLockHelper.exe'),
    ];
    for (const c of candidates) if (existsSync(c)) return c;
    return candidates[0];
  }

  private ensureHelper(): ChildProcessWithoutNullStreams | null {
    if (this.proc && !this.proc.killed) return this.proc;
    const exe = this.helperPath();
    if (!existsSync(exe)) {
      // eslint-disable-next-line no-console
      console.warn('[InputLock] helper not found:', exe);
      return null;
    }
    const proc = spawn(exe, [], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    proc.stdout.setEncoding('utf-8');
    let buf = '';
    proc.stdout.on('data', (chunk: string) => {
      buf += chunk;
      let idx: number;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) this.onHelperLine(line);
      }
    });
    proc.stderr.on('data', () => undefined);
    proc.on('exit', () => {
      if (this.proc === proc) this.proc = null;
      this.helper.running = false;
      const waiters = this.readyWaiters.splice(0);
      waiters.forEach((w) => w.resolve(false, 'Input helper exited.'));
    });
    this.proc = proc;
    return proc;
  }

  private onHelperLine(line: string) {
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    const ev = String(obj.event || '');
    if (ev === 'state') {
      this.helper = {
        mode: Number(obj.mode || 0),
        paused: Boolean(obj.paused),
        pauseCount: Number(obj.pauseCount || 0),
        holdTriggered: Boolean(obj.holdTriggered),
        holdMsLeft: Number(obj.holdMsLeft ?? 2000),
        keyDown: Number(obj.keyDown || 0),
        running: Boolean(obj.running),
      };
    } else if (ev === 'ready') {
      const ok = Boolean(obj.ok);
      const error = String(obj.error || '');
      const waiters = this.readyWaiters.splice(0);
      waiters.forEach((w) => w.resolve(ok, error));
    } else if (ev === 'stopped') {
      this.helper.running = false;
      this.helper.mode = 0;
    }
  }

  private send(obj: Record<string, unknown>) {
    const proc = this.ensureHelper();
    if (!proc || proc.killed) return false;
    try {
      proc.stdin.write(`${JSON.stringify(obj)}\n`);
      return true;
    } catch {
      return false;
    }
  }

  private waitReady(timeoutMs = 2500): Promise<{ ok: boolean; error: string }> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.readyWaiters = this.readyWaiters.filter((w) => w.resolve !== wrapped);
        resolve({ ok: false, error: 'Input helper did not respond in time.' });
      }, timeoutMs);
      const wrapped = (ok: boolean, error: string) => {
        clearTimeout(timer);
        resolve({ ok, error });
      };
      this.readyWaiters.push({ resolve: wrapped });
    });
  }

  private secondsFor(mode: LockMode): number {
    switch (mode) {
      case 'cleaning': return this.settings.cleaningSeconds;
      case 'keyboard': return this.settings.keyboardSeconds;
      case 'mouse': return this.settings.mouseSeconds;
      case 'touchpad': return this.settings.touchpadSeconds;
      default: return 0;
    }
  }

  private currentRemainingMs(): number | null {
    if (this.totalSeconds <= 0) return null;
    if (this.status === 'paused') return this.remainingMs;
    const elapsed = Date.now() - this.runStartedAt;
    return Math.max(0, this.runDurationMs - elapsed);
  }

  async start(mode: LockMode): Promise<{ ok: boolean; error?: string }> {
    if (mode === 'none') {
      this.stop('manual');
      return { ok: true };
    }
    if (!this.ensureHelper()) {
      return { ok: false, error: 'Input helper executable not found. Rebuild: helper\\build-helper.bat' };
    }
    this.send({ cmd: 'stop' });
    const readyP = this.waitReady();
    const sent = this.send({ cmd: 'start', mode: MODE_CODE[mode], pauseVk: this.settings.pauseKeyVk, paused: false });
    if (!sent) return { ok: false, error: 'Could not reach the input helper.' };
    const ready = await readyP;
    if (!ready.ok) {
      this.mode = 'none';
      this.status = 'off';
      this.push();
      return { ok: false, error: ready.error || 'Failed to install input hook.' };
    }
    this.mode = mode;
    this.status = 'locked';
    this.lastPauseCount = 0;
    this.resumeAtMs = null;
    this.remainingMs = null;
    this.totalSeconds = this.secondsFor(mode);
    this.runDurationMs = this.totalSeconds * 1000;
    this.runStartedAt = Date.now();
    this.touchpadNote = '';
    if (mode === 'touchpad') {
      const enabled = await readTouchpadEnabled();
      if (enabled === null) {
        this.touchpadNote = 'Precision Touchpad setting not found on this PC. The mouse-hook lock is active.';
      } else if (enabled !== 2) {
        const r = await setTouchpadEnabled(false);
        this.touchpadNote = r.note;
      } else {
        this.touchpadNote = 'Touchpad is off.';
      }
    }
    this.startPolling();
    this.push();
    return { ok: true };
  }

  setPaused(paused: boolean) {
    if (this.mode === 'none') return;
    this.send({ cmd: 'setPaused', paused });
    if (paused) this.enterPaused();
    else this.enterLocked();
  }

  setPauseKey(vk: number, label: string) {
    this.settings.pauseKeyVk = vk;
    this.settings.pauseKeyLabel = label;
    saveSettings(this.settings);
    this.push();
  }

  updateSettings(patch: Partial<AppSettings>) {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.push();
  }

  stop(reason: 'manual' | 'timer' | 'hold' | 'error' = 'manual') {
    void reason;
    this.closeOverlayWindow();
    const wasTouchpad = this.mode === 'touchpad';
    try {
      this.send({ cmd: 'stop' });
    } catch { /* ignore */ }
    this.stopPolling();
    this.mode = 'none';
    this.status = 'off';
    this.totalSeconds = 0;
    this.remainingMs = null;
    this.resumeAtMs = null;
    if (wasTouchpad) {
      void setTouchpadEnabled(true).then((r) => {
        this.touchpadNote = r.ok ? 'Touchpad turned back on.' : r.note;
        this.push();
      });
    }
    this.push();
  }

  snapshot(): LockSnapshot {
    let secondsLeft = -1;
    if (this.mode !== 'none' && this.totalSeconds > 0) {
      const rem = this.currentRemainingMs();
      secondsLeft = rem === null ? -1 : Math.max(0, Math.ceil(rem / 1000));
    }
    let resumeInSeconds = -1;
    if (this.status === 'paused' && this.resumeAtMs) {
      resumeInSeconds = Math.max(0, Math.ceil((this.resumeAtMs - Date.now()) / 1000));
    }
    return {
      mode: this.mode,
      status: this.status,
      secondsLeft,
      resumeInSeconds,
      holdMsLeft: this.helper.holdMsLeft,
      settings: { ...this.settings },
      touchpadNote: this.touchpadNote,
    };
  }

  private push() {
    const snap = JSON.stringify(this.snapshot());
    const changed = snap !== this.lastSent;
    this.lastSent = snap;
    const targets = [this.win, this.overlayWin];
    for (const t of targets) {
      if (t && !t.isDestroyed()) {
        t.webContents.send('lock:state', this.snapshot());
      }
    }
    void changed;
  }

  private startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => this.tick(), 120);
  }

  private stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private tick() {
    if (this.mode === 'none') {
      this.stopPolling();
      return;
    }
    this.send({ cmd: 'getState' });
    const st = this.helper;
    if (st.holdTriggered) {
      this.stop('hold');
      return;
    }
    if (st.pauseCount !== this.lastPauseCount) {
      this.lastPauseCount = st.pauseCount;
      if (st.paused) this.enterPaused();
      else this.enterLocked();
      return;
    }
    if (this.status === 'locked' && this.totalSeconds > 0) {
      const rem = this.currentRemainingMs();
      if (rem !== null && rem <= 0) {
        this.stop('timer');
        return;
      }
    }
    if (this.status === 'paused' && this.resumeAtMs && Date.now() >= this.resumeAtMs) {
      this.enterLocked();
      return;
    }
    this.push();
  }

  private enterPaused() {
    if (this.mode === 'none') return;
    const rem = this.currentRemainingMs();
    this.remainingMs = rem;
    this.status = 'paused';
    this.resumeAtMs = Date.now() + this.settings.resumeDelaySeconds * 1000;
    this.push();
  }

  private enterLocked() {
    if (this.mode === 'none') return;
    this.status = 'locked';
    this.resumeAtMs = null;
    if (this.remainingMs !== null) {
      this.runDurationMs = this.remainingMs;
      this.runStartedAt = Date.now();
      this.remainingMs = null;
    }
    try {
      this.send({ cmd: 'setPaused', paused: false });
    } catch { /* ignore */ }
    this.push();
  }

  dispose() {
    this.stopPolling();
    try {
      this.send({ cmd: 'quit' });
    } catch { /* ignore */ }
    if (this.proc && !this.proc.killed) {
      try { this.proc.kill(); } catch { /* ignore */ }
    }
    this.proc = null;
  }
}
