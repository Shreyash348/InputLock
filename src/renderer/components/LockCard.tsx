import React from 'react';
import StatusPill from './StatusPill';
import type { LockMode } from '../types';

export interface LockCardProps {
  id: LockMode;
  title: string;
  description: string;
  durationLabel: string;
  durationValue: number;
  durationOptions: { label: string; value: number }[];
  onDurationChange: (v: number) => void;
  active: boolean;
  paused: boolean;
  buttonText: string;
  buttonDanger?: boolean;
  onToggle: () => void;
  note?: string;
}

export default function LockCard(p: LockCardProps) {
  const pillKind = p.active ? (p.paused ? 'on' : 'warn') : 'off';
  const pillText = p.active ? (p.paused ? 'Paused' : 'Locked') : 'Off';
  return (
    <div className="card">
      <div className="card-top">
        <div className="grow">
          <h3>{p.title}</h3>
        </div>
        <StatusPill text={pillText} kind={pillKind} />
      </div>
      <p>{p.description}</p>
      <div className="row mt">
        <span className="field-label">{p.durationLabel}</span>
        <select
          className="select"
          value={p.durationValue}
          onChange={(e) => p.onDurationChange(Number(e.target.value))}
          aria-label={`${p.title} auto-unlock`}
        >
          {p.durationOptions.map((o) => (
            <option key={`${o.label}-${o.value}`} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={p.active ? 'btn-danger' : 'btn-primary'}
          onClick={p.onToggle}
        >
          {p.buttonText}
        </button>
        {p.note ? <span className="note-small" style={{ marginTop: 0 }}>{p.note}</span> : null}
      </div>
    </div>
  );
}
