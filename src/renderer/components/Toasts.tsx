import React, { useCallback, useEffect, useState } from 'react';

export interface ToastItem {
  id: number;
  title: string;
  detail?: string;
  warn?: boolean;
}

let nextId = 1;

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((title: string, detail?: string, warn = false) => {
    const id = nextId++;
    // Replace an identical toast instead of stacking duplicates.
    setToasts((t) => {
      const kept = t.filter((x) => !(x.title === title && x.detail === (detail || '') && x.warn === warn));
      return [...kept.slice(-2), { id, title, detail, warn }];
    });
    window.setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 4500);
  }, []);

  return { toasts, push };
}

export default function Toasts({ toasts }: { toasts: ToastItem[] }) {
  const [, force] = useState(0);
  useEffect(() => {
    force((n) => n + 1);
  }, [toasts.length]);
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.warn ? ' warn' : ''}`}>
          <div className="t">{t.title}</div>
          {t.detail ? <div className="d">{t.detail}</div> : null}
        </div>
      ))}
    </div>
  );
}
