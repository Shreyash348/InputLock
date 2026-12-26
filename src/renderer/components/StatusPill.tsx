import React from 'react';

export type PillKind = 'off' | 'on' | 'warn';

export default function StatusPill({ text, kind }: { text: string; kind: PillKind }) {
  return <span className={`pill${kind === 'on' ? ' on' : kind === 'warn' ? ' warn' : ''}`}>{text}</span>;
}
