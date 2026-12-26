import React from 'react';
import LockCard from '../components/LockCard';
import PauseKeyCapture from '../components/PauseKeyCapture';
import type { AppSettings, LockSnapshot } from '../types';

interface Props {
  state: LockSnapshot;
  onToggle: (mode: 'keyboard' | 'mouse' | 'cleaning' | 'touchpad') => void;
  onStop: () => void;
  onDuration: (key: keyof AppSettings, value: number) => void;
  onPauseKey: (vk: number, label: string) => void;
}

const CLEANING_OPTIONS = [
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
  { label: '60 seconds', value: 60 },
  { label: '2 minutes', value: 120 },
  { label: '5 minutes', value: 300 },
];
const UNTIL_OPTIONS = [
  { label: 'Until I unlock it', value: 0 },
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
  { label: '60 seconds', value: 60 },
  { label: '2 minutes', value: 120 },
  { label: '5 minutes', value: 300 },
];
const RESUME_OPTIONS = [
  { label: '3 seconds', value: 3 },
  { label: '5 seconds', value: 5 },
  { label: '10 seconds', value: 10 },
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
];

export default function Locks({ state, onToggle, onStop, onDuration, onPauseKey }: Props) {
  const s = state.settings;
  return (
    <div className="page fade-in">
      <h1>Lock &amp; Clean</h1>
      <p className="sub">One lock at a time. Every lock has an auto-unlock timer and an emergency exit.</p>

      <LockCard
        id="cleaning"
        title="Cleaning Mode"
        description="Locks keyboard and mouse together with a full-screen countdown. For cleaning the keyboard while the laptop is on."
        durationLabel="Auto-unlock"
        durationValue={s.cleaningSeconds}
        durationOptions={CLEANING_OPTIONS}
        onDurationChange={(v) => onDuration('cleaningSeconds', v)}
        active={state.mode === 'cleaning'}
        paused={state.status === 'paused'}
        buttonText={state.mode === 'cleaning' ? 'Stop Cleaning' : 'Start Cleaning'}
        buttonDanger={state.mode === 'cleaning'}
        onToggle={() => (state.mode === 'cleaning' ? onStop() : onToggle('cleaning'))}
      />

      <LockCard
        id="keyboard"
        title="Lock Keyboard Only"
        description="Typing and shortcuts are blocked. The mouse stays free — click Stop here, or press Ctrl+Alt+Esc, to unlock."
        durationLabel="Auto-unlock"
        durationValue={s.keyboardSeconds}
        durationOptions={UNTIL_OPTIONS}
        onDurationChange={(v) => onDuration('keyboardSeconds', v)}
        active={state.mode === 'keyboard'}
        paused={state.status === 'paused'}
        buttonText={state.mode === 'keyboard' ? 'Unlock Keyboard' : 'Lock Keyboard'}
        buttonDanger={state.mode === 'keyboard'}
        onToggle={() => (state.mode === 'keyboard' ? onStop() : onToggle('keyboard'))}
      />

      <LockCard
        id="mouse"
        title="Lock Mouse Only"
        description="Clicks and movement are blocked. The keyboard stays free. Press Esc, hold the mouse button for 2 seconds, or Ctrl+Alt+Esc to unlock."
        durationLabel="Auto-unlock"
        durationValue={s.mouseSeconds}
        durationOptions={UNTIL_OPTIONS}
        onDurationChange={(v) => onDuration('mouseSeconds', v)}
        active={state.mode === 'mouse'}
        paused={state.status === 'paused'}
        buttonText={state.mode === 'mouse' ? 'Unlock Mouse' : 'Lock Mouse'}
        buttonDanger={state.mode === 'mouse'}
        onToggle={() => (state.mode === 'mouse' ? onStop() : onToggle('mouse'))}
      />

      <LockCard
        id="touchpad"
        title="Lock Touchpad"
        description="Turns the Precision Touchpad off in Windows and blocks mouse input. The touchpad comes back on when you unlock. On laptops without a Precision Touchpad, only the input block applies."
        durationLabel="Auto-unlock"
        durationValue={s.touchpadSeconds}
        durationOptions={UNTIL_OPTIONS}
        onDurationChange={(v) => onDuration('touchpadSeconds', v)}
        active={state.mode === 'touchpad'}
        paused={state.status === 'paused'}
        buttonText={state.mode === 'touchpad' ? 'Unlock Touchpad' : 'Lock Touchpad'}
        buttonDanger={state.mode === 'touchpad'}
        onToggle={() => (state.mode === 'touchpad' ? onStop() : onToggle('touchpad'))}
        note={state.mode === 'touchpad' && state.touchpadNote ? state.touchpadNote : undefined}
      />

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Pause key</h3>
        <PauseKeyCapture currentLabel={s.pauseKeyLabel} onCapture={onPauseKey} />
        <div className="row mt">
          <span className="field-label">Resume lock after pausing</span>
          <select
            className="select"
            value={s.resumeDelaySeconds}
            onChange={(e) => onDuration('resumeDelaySeconds', Number(e.target.value))}
            aria-label="Resume delay"
          >
            {RESUME_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div className="note-small">
          While paused, the countdown stops and the locked input works again. The lock resumes by itself
          after the delay above — press Ctrl+Alt+{s.pauseKeyLabel} again any time to resume earlier.
        </div>
      </div>
    </div>
  );
}
