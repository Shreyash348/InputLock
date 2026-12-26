import React, { useEffect, useRef, useState } from 'react';
import { vkLabel } from '../hooks';

interface Props {
  currentLabel: string;
  onCapture: (vk: number, label: string) => void;
}

// Physical code -> Windows VK. `code` is layout-independent and reliable in
// Chromium/Electron; the deprecated `keyCode` is not.
const CODE_TO_VK: Record<string, number> = {
  Backspace: 0x08, Tab: 0x09, Enter: 0x0d, NumpadEnter: 0x0d,
  ShiftLeft: 0xa0, ShiftRight: 0xa1, ControlLeft: 0xa2, ControlRight: 0xa3,
  AltLeft: 0xa4, AltRight: 0xa5, Pause: 0x13, CapsLock: 0x14, Escape: 0x1b,
  Space: 0x20, PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24,
  ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28,
  PrintScreen: 0x2c, Insert: 0x2d, Delete: 0x2e,
  MetaLeft: 0x5b, MetaRight: 0x5c,
  NumpadMultiply: 0x6a, NumpadAdd: 0x6b, NumpadSubtract: 0x6d,
  NumpadDecimal: 0x6e, NumpadDivide: 0x6f,
};
// Ctrl/Alt/Shift/Win cannot be the pause key (they are part of the combo).
const MODIFIER_CODES = new Set([
  'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
  'ShiftLeft', 'ShiftRight', 'MetaLeft', 'MetaRight',
]);

export default function PauseKeyCapture({ currentLabel, onCapture }: Props) {
  const [listening, setListening] = useState(false);
  const [pressed, setPressed] = useState('');
  const timeoutRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!listening) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // The click that started listening must not be captured as the key.
      if (performance.now() - startedAtRef.current < 300) return;
      const code = e.code || '';
      const vk = CODE_TO_VK[code]
        ?? (/^Key[A-Z]$/.test(code) ? code.charCodeAt(3) : 0)
        ?? (/^Digit[0-9]$/.test(code) ? code.charCodeAt(5) : 0)
        ?? (/^F([1-9]|1[0-2])$/.test(code) ? 0x70 + Number(code.slice(1)) - 1 : 0)
        ?? (/^Numpad[0-9]$/.test(code) ? 0x60 + Number(code.slice(6)) : 0);

      if (MODIFIER_CODES.has(code)) {
        setPressed('Ctrl, Alt, Shift and Win cannot be the pause key — that is part of the combo. Press another key…');
        return;
      }
      if (code === 'Escape') {
        setListening(false);
        setPressed('');
        return;
      }
      if (!vk) {
        // Mouse buttons / media keys etc. arrive with odd codes — ignore them.
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setListening(false);
      setPressed('');
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      onCapture(vk, vkLabel(vk));
    };
    window.addEventListener('keydown', onDown, true);
    return () => window.removeEventListener('keydown', onDown, true);
  }, [listening, onCapture]);

  const start = () => {
    startedAtRef.current = performance.now();
    setListening(true);
    setPressed('Now press a single key… (Esc to cancel)');
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      setListening(false);
      setPressed('');
    }, 15000);
  };

  return (
    <div className={`capture-box${listening ? ' listening' : ''}`}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>Pause key</div>
        <div style={{ color: 'var(--text2)', fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>
          While a lock is active, press <b>Ctrl + Alt + your key</b> to pause the lock and use the
          keyboard/mouse. The lock resumes automatically after the delay below. Press it again to
          enter/exit pause manually.
        </div>
      </div>
      <div className={`key-chip${listening ? ' listening' : ''}`}>{listening ? 'Press a key…' : currentLabel}</div>
      <div className="row">
        <button type="button" className="btn-primary" onClick={start} disabled={listening}>
          {listening ? 'Listening…' : 'Press key to set'}
        </button>
        {pressed ? <span style={{ color: 'var(--muted)', fontSize: 12.5 }}>{pressed}</span> : null}
      </div>
    </div>
  );
}
