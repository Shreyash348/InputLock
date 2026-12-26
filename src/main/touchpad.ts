import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

// HKCU\Software\Microsoft\Windows\CurrentVersion\PrecisionTouchPad\Status
// Enabled = 1 (on), 2 (off). This is the user-visible Precision Touchpad switch.
// Windows applies it live; no sign-out needed on most builds.
const KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PrecisionTouchPad\\Status';

export async function readTouchpadEnabled(): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', KEY, '/v', 'Enabled'], { windowsHide: true });
    const m = stdout.match(/Enabled\s+REG_DWORD\s+0x([0-9a-fA-F]+)/);
    return m ? parseInt(m[1], 16) : null;
  } catch {
    return null;
  }
}

export async function setTouchpadEnabled(enabled: boolean): Promise<{ ok: boolean; note: string }> {
  const value = enabled ? '1' : '2';
  try {
    await execFileAsync('reg.exe', ['add', KEY, '/v', 'Enabled', '/t', 'REG_DWORD', '/d', value, '/f'], {
      windowsHide: true,
    });
    const now = await readTouchpadEnabled();
    if (now === (enabled ? 1 : 2)) {
      return { ok: true, note: enabled ? 'Touchpad turned on.' : 'Touchpad turned off.' };
    }
    return { ok: false, note: 'Windows accepted the setting but did not confirm it. The touchpad may need a Precision Touchpad driver.' };
  } catch (e) {
    return { ok: false, note: `Could not change the touchpad setting (${(e as Error).message}). The hook lock still blocks mouse input.` };
  }
}
