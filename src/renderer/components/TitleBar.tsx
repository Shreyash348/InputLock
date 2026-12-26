import React from 'react';
import { Minus, X, Zap } from 'lucide-react';
import StatusPill from './StatusPill';
import type { LockSnapshot } from '../types';

interface Props {
  state: LockSnapshot;
  onMinimize: () => void;
  onClose: () => void;
}

export default function TitleBar({ state, onMinimize, onClose }: Props) {
  const locked = state.mode !== 'none';
  const label = !locked ? 'Unlocked' : state.status === 'paused' ? 'Paused' : 'Locked';
  const kind = !locked ? 'off' : state.status === 'paused' ? 'on' : 'warn';
  return (
    <div className="titlebar">
      <span style={{ color: 'var(--accent)', display: 'inline-flex' }}>
        <Zap size={16} />
      </span>
      <span className="app-name">InputLock</span>
      <span className="app-ver">v1.0.0</span>
      <div className="spacer" />
      <StatusPill text={label} kind={kind} />
      <button type="button" className="icon-btn" onClick={onMinimize} aria-label="Minimize">
        <Minus size={14} />
      </button>
      <button type="button" className="icon-btn close" onClick={onClose} aria-label="Close">
        <X size={14} />
      </button>
    </div>
  );
}
