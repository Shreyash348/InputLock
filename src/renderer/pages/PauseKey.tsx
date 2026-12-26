import React from 'react';
import PauseKeyCapture from '../components/PauseKeyCapture';
import type { AppSettings, LockSnapshot } from '../types';

interface Props {
  state: LockSnapshot;
  onDuration: (key: keyof AppSettings, value: number) => void;
  onPauseKey: (vk: number, label: string) => void;
  onSetPaused: (p: boolean) => void;
}

const RESUME_OPTIONS = [
  { label: '3 seconds', value: 3 },
  { label: '5 seconds', value: 5 },
  { label: '10 seconds', value: 10 },
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
];

export default function PauseKeyPage({ state, onDuration, onPauseKey, onSetPaused }: Props) {
  const s = state.settings;
  const locked = state.mode !== 'none';
  return (
    <div className="page fade-in">
      <h1>Pause Key</h1>
      <p className="sub">
        Pick a single key. During any lock, press Ctrl+Alt+that key to pause the lock, use the
        keyboard or mouse, then let it resume by itself.
      </p>

      <div className="card">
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
          The key is stored as a Windows key code, so it works even when other apps have focus.
          Ctrl+Alt prevents most accidental presses. Esc alone cannot be the pause key.
        </div>
      </div>

      <div className="card">
        <h3>Current lock</h3>
        {locked ? (
          <>
            <p>
              Lock is {state.status === 'paused' ? 'paused' : 'active'}.
              {state.status === 'paused' && state.resumeInSeconds >= 0
                ? ` It resumes in ${state.resumeInSeconds}s.`
                : ''}
              {state.secondsLeft >= 0 ? ` Auto-unlock in ${state.secondsLeft}s.` : ' No auto-unlock timer.'}
            </p>
            <div className="row mt">
              <button type="button" className="btn-ghost" onClick={() => onSetPaused(state.status !== 'paused')}>
                {state.status === 'paused' ? 'Resume lock now' : 'Pause lock now'}
              </button>
            </div>
          </>
        ) : (
          <p>No lock is active. Start one from Lock &amp; Clean, then press Ctrl+Alt+{s.pauseKeyLabel} to pause it.</p>
        )}
      </div>
    </div>
  );
}
