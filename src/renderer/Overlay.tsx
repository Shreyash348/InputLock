import React from 'react';
import Ring from './components/Ring';
import type { LockSnapshot } from './types';

const HOLD_MS = 2000;

export default function Overlay({ state }: { state: LockSnapshot }) {
  const total = state.settings.cleaningSeconds || 30;
  const paused = state.status === 'paused';
  const fraction = state.secondsLeft >= 0 && total > 0 ? state.secondsLeft / total : 1;
  const label = state.secondsLeft >= 0 ? `${state.secondsLeft}s` : '…';
  const keyLabel = state.settings.pauseKeyLabel;
  const holdLeft = typeof state.holdMsLeft === 'number' ? state.holdMsLeft : HOLD_MS;
  const holding = holdLeft < HOLD_MS;

  return (
    <div className="overlay">
      <h1>Cleaning Mode</h1>
      <div className="sub">Keyboard and mouse are locked. Clean safely — nothing will be typed.</div>
      <Ring fraction={paused ? 1 : fraction} holdFraction={paused ? 0 : 1 - holdLeft / HOLD_MS} label={label} size={210} />
      <div className="count">
        {state.secondsLeft >= 0 ? `${state.secondsLeft}s` : ''}
      </div>
      {paused ? (
        <div className="paused-note">
          Paused — lock resumes in {state.resumeInSeconds >= 0 ? state.resumeInSeconds : state.settings.resumeDelaySeconds}s
        </div>
      ) : holding ? (
        <div className="paused-note">Keep holding to unlock…</div>
      ) : null}
      <div className="hint">
        Auto-unlocks when the timer ends. Hold the mouse button for 2 seconds to exit early, press
        Ctrl+Alt+Esc to unlock now, or Ctrl+Alt+{keyLabel} to pause and use the keyboard/mouse.
      </div>
    </div>
  );
}
