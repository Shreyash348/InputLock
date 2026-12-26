import React from 'react';
import { Home, Lock, PauseCircle } from 'lucide-react';

export type Page = 'overview' | 'locks' | 'pause';

interface Props {
  page: Page;
  onNavigate: (p: Page) => void;
}

const ITEMS: { id: Page; label: string; Icon: typeof Home }[] = [
  { id: 'overview', label: 'Overview', Icon: Home },
  { id: 'locks', label: 'Lock & Clean', Icon: Lock },
  { id: 'pause', label: 'Pause Key', Icon: PauseCircle },
];

export default function Sidebar({ page, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      {ITEMS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`nav-btn${page === id ? ' active' : ''}`}
          onClick={() => onNavigate(id)}
        >
          <Icon size={16} />
          <span>{label}</span>
        </button>
      ))}
      <div className="grow" />
      <div className="sidebar-note">
        Locks release on timer, on hold, or with Ctrl+Alt+Esc. Nothing is deleted.
      </div>
    </aside>
  );
}
