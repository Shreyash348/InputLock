import React from 'react';
import { Keyboard, Mouse, Touchpad, Sparkles } from 'lucide-react';
import StatusPill from '../components/StatusPill';
import type { LockSnapshot } from '../types';

interface Props {
  state: LockSnapshot;
  onStartCleaning: () => void;
  onStop: () => void;
  onCleaningDuration: (s: number) => void;
}

const CLEANING_OPTIONS = [
  { label: '15 seconds', value: 15 },
  { label: '30 seconds', value: 30 },
  { label: '60 seconds', value: 60 },
  { label: '2 minutes', value: 120 },
  { label: '5 minutes', value: 300 },
];

function modeText(s: LockSnapshot): string {
  if (s.mode === 'none') return 'Unlocked';
  if (s.status === 'paused') return 'Paused';
  return 'Locked';
}

export default function Overview({ state, onStartCleaning, onStop, onCleaningDuration }: Props) {
  const isLocked = state.mode !== 'none';
  const cleaningActive = state.mode === 'cleaning';
  return (
    <div className="page fade-in">
      <h1>Overview</h1>
      <p className="sub">Lock the keyboard, mouse or touchpad while your laptop stays on.</p>

      <div className="card" style={{ borderLeft: '3px solid var(--accent-bg)' }}>
        <div className="card-top">
          <div className="grow">
            <h3>Cleaning Mode</h3>
            <p>
              Locks the keyboard and mouse together so you can clean the keyboard without typing
              anything. A countdown shows on screen and the lock releases automatically.
            </p>
          </div>
          <StatusPill text={cleaningActive ? (state.status === 'paused' ? 'Paused' : 'Locked') : 'Off'} kind={cleaningActive ? (state.status === 'paused' ? 'on' : 'warn') : 'off'} />
        </div>
        <div className="row mt">
          <span className="field-label">Auto-unlock after</span>
          <select
            className="select"
            value={state.settings.cleaningSeconds}
            onChange={(e) => onCleaningDuration(Number(e.target.value))}
            aria-label="Cleaning auto-unlock"
          >
            {CLEANING_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button type="button" className={cleaningActive ? 'btn-danger' : 'btn-primary'} onClick={cleaningActive ? onStop : onStartCleaning}>
            {cleaningActive ? 'Stop Cleaning' : 'Start Cleaning'}
          </button>
        </div>
        <div className="note-small">
          Hold the mouse button for 2 seconds, or press Ctrl+Alt+Esc, to unlock early. Press
          Ctrl+Alt+{state.settings.pauseKeyLabel} to pause and resume.
        </div>
      </div>

      <div className="status-grid">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}><Keyboard size={16} /> </span>
            <span style={{ fontWeight: 600 }}>Keyboard</span>
          </div>
          <div className={`big-status ${state.mode === 'keyboard' ? (state.status === 'paused' ? 'paused' : 'locked') : ''}`}>
            {state.mode === 'keyboard' ? modeText(state) : 'Unlocked'}
          </div>
          <div className="note-small">Typing and shortcuts are blocked.</div>
        </div>
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}><Mouse size={16} /> </span>
            <span style={{ fontWeight: 600 }}>Mouse</span>
          </div>
          <div className={`big-status ${state.mode === 'mouse' ? (state.status === 'paused' ? 'paused' : 'locked') : ''}`}>
            {state.mode === 'mouse' ? modeText(state) : 'Unlocked'}
          </div>
          <div className="note-small">Clicks and movement are blocked. Esc unlocks.</div>
        </div>
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--muted)' }}><Touchpad size={16} /> </span>
            <span style={{ fontWeight: 600 }}>Touchpad</span>
          </div>
          <div className={`big-status ${state.mode === 'touchpad' ? (state.status === 'paused' ? 'paused' : 'locked') : ''}`}>
            {state.mode === 'touchpad' ? modeText(state) : 'Unlocked'}
          </div>
          <div className="note-small">Turns the Precision Touchpad off, plus blocks mouse input.</div>
        </div>
      </div>

      <div className="card">
        <p style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <Sparkles size={16} style={{ flex: 'none', marginTop: 2, color: 'var(--accent)' }} />
          <span>
            Nothing is installed and nothing is deleted. Unlocking removes the hooks immediately and
            turns the touchpad back on.
          </span>
        </p>
      </div>

      {isLocked && state.secondsLeft >= 0 ? (
        <div className="note-small">Auto-unlock in {state.secondsLeft}s.</div>
      ) : null}
      {isLocked && state.status === 'paused' && state.resumeInSeconds >= 0 ? (
        <div className="note-small">Paused — lock resumes in {state.resumeInSeconds}s.</div>
      ) : null}
    </div>
  );
}
