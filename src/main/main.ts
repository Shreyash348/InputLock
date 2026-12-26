import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { join } from 'path';
import { LockEngine, LockMode } from './lockEngine';
import { loadSettings } from './settings';

const isDev = process.env.NODE_ENV === 'development';
const settings = loadSettings();
const engine = new LockEngine(settings);

let mainWin: BrowserWindow | null = null;
let overlayWin: BrowserWindow | null = null;

function devUrl(win: BrowserWindow, query = '') {
  win.loadURL(`http://localhost:5173/${query}`);
}

function fileUrl(win: BrowserWindow, query = '') {
  win.loadFile(join(__dirname, '../renderer/index.html'), { search: query });
}

function load(win: BrowserWindow, query = '') {
  if (isDev) devUrl(win, query);
  else fileUrl(win, query);
}

function createMainWindow() {
  mainWin = new BrowserWindow({
    width: 980,
    height: 600,
    minWidth: 860,
    minHeight: 520,
    frame: false,
    backgroundColor: '#171717',
    title: 'InputLock',
    icon: join(__dirname, '../../assets/icon.ico'),
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  engine.attachWindow(mainWin);
  load(mainWin);
  mainWin.on('closed', () => {
    mainWin = null;
  });
}

function createOverlayWindow() {
  if (overlayWin && !overlayWin.isDestroyed()) return overlayWin;
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workAreaSize
    ? { ...display.bounds }
    : display.bounds;
  overlayWin = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: false,
    backgroundColor: '#111111',
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  load(overlayWin, '?overlay=1');
  overlayWin.webContents.once('did-finish-load', () => {
    overlayWin?.showInactive();
  });
  engine.attachOverlay(overlayWin, () => {
    if (overlayWin && !overlayWin.isDestroyed()) overlayWin.close();
  });
  overlayWin.on('closed', () => {
    overlayWin = null;
    engine.attachOverlay(null);
  });
  return overlayWin;
}

function registerIpc() {
  ipcMain.handle('lock:getState', () => engine.snapshot());
  ipcMain.handle('lock:start', async (_e, mode: string) => {
    const m = mode as LockMode;
    if (!['keyboard', 'mouse', 'cleaning', 'touchpad'].includes(m)) {
      return { ok: false, error: 'Unknown lock mode.' };
    }
    const r = await engine.start(m);
    if (r.ok && m === 'cleaning') {
      createOverlayWindow();
    }
    return r;
  });
  ipcMain.handle('lock:stop', () => {
    engine.stop('manual'); // also closes the overlay window
  });
  ipcMain.handle('lock:setPaused', (_e, paused: boolean) => {
    engine.setPaused(Boolean(paused));
  });
  ipcMain.handle('lock:setPauseKey', (_e, vk: number, label: string) => {
    engine.setPauseKey(Number(vk) || 0, String(label || ''));
  });
  ipcMain.handle('lock:updateSettings', (_e, patch: Partial<typeof settings>) => {
    engine.updateSettings(patch || {});
  });
  ipcMain.handle('overlay:open', () => {
    createOverlayWindow();
  });
  ipcMain.handle('overlay:close', () => {
    engine.stop('manual'); // closing the overlay always unlocks
  });
  ipcMain.handle('window:minimize', (e) => {
    BrowserWindow.fromWebContents(e.sender)?.minimize();
  });
  ipcMain.handle('window:close', (e) => {
    BrowserWindow.fromWebContents(e.sender)?.close();
  });
}

app.whenReady().then(() => {
  registerIpc();
  createMainWindow();
}).catch((e) => {
  // eslint-disable-next-line no-console
  console.error('[InputLock] startup failed:', e);
});

app.on('window-all-closed', () => {
  engine.dispose();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  engine.dispose();
});
