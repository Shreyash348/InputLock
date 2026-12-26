import { useEffect, useState } from 'react';
import type { AppSettings, LockSnapshot } from './types';

const DEFAULT_SETTINGS: AppSettings = {
  cleaningSeconds: 30,
  keyboardSeconds: 0,
  mouseSeconds: 0,
  touchpadSeconds: 0,
  resumeDelaySeconds: 5,
  pauseKeyVk: 20,
  pauseKeyLabel: 'Caps Lock',
};

const DEFAULT_STATE: LockSnapshot = {
  mode: 'none',
  status: 'off',
  secondsLeft: -1,
  resumeInSeconds: -1,
  holdMsLeft: 2000,
  settings: DEFAULT_SETTINGS,
  touchpadNote: '',
};

export function useLockState() {
  const [state, setState] = useState<LockSnapshot>(DEFAULT_STATE);

  useEffect(() => {
    const bridge = window.inputlock;
    if (!bridge) return;
    let alive = true;
    bridge.getState().then((s) => {
      if (alive) setState(s);
    }).catch(() => undefined);
    const off = bridge.onState((s) => setState(s));
    return () => {
      alive = false;
      off();
    };
  }, []);

  return state;
}

/** VK code -> display name, mirroring the native helper's expectations. */
export function vkLabel(vk: number): string {
  if (vk <= 0) return 'Not set';
  if (vk >= 0x41 && vk <= 0x5a) return String.fromCharCode(vk); // A-Z
  if (vk >= 0x30 && vk <= 0x39) return String.fromCharCode(vk); // 0-9
  if (vk >= 0x70 && vk <= 0x7b) return `F${vk - 0x6f}`; // F1-F12
  const names: Record<number, string> = {
    0x08: 'Backspace',
    0x09: 'Tab',
    0x0d: 'Enter',
    0x10: 'Shift',
    0x11: 'Ctrl',
    0x12: 'Alt',
    0x13: 'Pause',
    0x14: 'Caps Lock',
    0x1b: 'Esc',
    0x20: 'Space',
    0x21: 'Page Up',
    0x22: 'Page Down',
    0x23: 'End',
    0x24: 'Home',
    0x25: 'Left Arrow',
    0x26: 'Up Arrow',
    0x27: 'Right Arrow',
    0x28: 'Down Arrow',
    0x2c: 'Print Screen',
    0x2d: 'Insert',
    0x2e: 'Delete',
    0x5b: 'Left Win',
    0x5c: 'Right Win',
    0x6a: 'Num *',
    0x6b: 'Num +',
    0x6d: 'Num -',
    0x6e: 'Num .',
    0x6f: 'Num /',
    0xa0: 'Left Shift',
    0xa1: 'Right Shift',
    0xa2: 'Left Ctrl',
    0xa3: 'Right Ctrl',
    0xa4: 'Left Alt',
    0xa5: 'Right Alt',
  };
  if (names[vk]) return names[vk];
  if (vk >= 0x60 && vk <= 0x69) return `Num ${vk - 0x60}`;
  return `Key ${vk}`;
}
