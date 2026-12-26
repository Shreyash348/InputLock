import React, { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar, { type Page } from './components/Sidebar';
import TitleBar from './components/TitleBar';
import Splash from './components/Splash';
import Toasts, { useToasts } from './components/Toasts';
import Overview from './pages/Overview';
import Locks from './pages/Locks';
import PauseKeyPage from './pages/PauseKey';
import Overlay from './Overlay';
import { useLockState } from './hooks';
import type { AppSettings, LockMode } from './types';

export default function App() {
  const bridge = window.inputlock;
  const isOverlay = bridge?.isOverlay ?? new URLSearchParams(window.location.search).get('overlay') === '1';
  const [booted, setBooted] = useState(false);
  const [page, setPage] = useState<Page>('overview');
  const state = useLockState();
  const { toasts, push } = useToasts();
  const prevStatus = useRef(state.status);
  const prevMode = useRef(state.mode);

  const toast = useCallback(
    (title: string, detail?: string, warn = false) => push(title, detail, warn),
    [push],
  );

  const startLock = useCallback(
    async (mode: LockMode) => {
      if (!bridge) {
        toast('Desktop bridge unavailable', 'Open the app through Electron, not a browser tab.', true);
        return;
      }
      const r = await bridge.startLock(mode);
      if (!r.ok) {
        toast('Could not start the lock', r.error || 'Windows did not allow the input hook. Nothing was changed.', true);
      }
    },
    [bridge, toast],
  );

  const stopLock = useCallback(async () => {
    await bridge?.stopLock();
  }, [bridge]);

  const onDuration = useCallback(
    (key: keyof AppSettings, value: number) => {
      void bridge?.updateSettings({ [key]: value } as Partial<AppSettings>);
    },
    [bridge],
  );

  const onPauseKey = useCallback(
    (vk: number, label: string) => {
      void bridge?.setPauseKey(vk, label);
      toast(`Pause key set to ${label}`, `Press Ctrl+Alt+${label} during a lock to pause it.`);
    },
    [bridge, toast],
  );

  const onSetPaused = useCallback(
    (p: boolean) => {
      void bridge?.setPaused(p);
    },
    [bridge],
  );

  // toast on lock state changes driven by the native side (timer, hold, pause key)
  useEffect(() => {
    const prevM = prevMode.current;
    const prevS = prevStatus.current;
    if (prevM !== state.mode) {
      if (state.mode !== 'none') {
        const names: Record<string, string> = {
          cleaning: 'Cleaning Mode', keyboard: 'Keyboard Lock', mouse: 'Mouse Lock', touchpad: 'Touchpad Lock',
        };
        toast(`${names[state.mode] || state.mode} ON`, 'Ctrl+Alt+Esc always unlocks.', true);
      } else if (prevM !== 'none') {
        toast('Unlocked', 'Keyboard and mouse are yours again.');
      }
    } else if (prevS !== state.status && state.mode !== 'none') {
      toast(state.status === 'paused' ? 'Lock paused' : 'Lock resumed', state.status === 'paused'
        ? `Input is free. The lock resumes in ${state.resumeInSeconds < 0 ? 5 : state.resumeInSeconds}s.`
        : undefined, state.status === 'paused');
    }
    prevMode.current = state.mode;
    prevStatus.current = state.status;
  }, [state.mode, state.status, state.resumeInSeconds, toast]);

  if (isOverlay) {
    return <Overlay state={state} />;
  }

  if (!booted) {
    return <Splash onDone={() => setBooted(true)} />;
  }

  return (
    <div className="shell">
      <TitleBar
        state={state}
        onMinimize={() => void bridge?.minimize()}
        onClose={() => void bridge?.close()}
      />
      <div className="body">
        <Sidebar page={page} onNavigate={setPage} />
        <div className="page-scroll" key={page}>
          {page === 'overview' ? (
            <Overview
              state={state}
              onStartCleaning={() => void startLock('cleaning')}
              onStop={() => void stopLock()}
              onCleaningDuration={(s) => onDuration('cleaningSeconds', s)}
            />
          ) : page === 'locks' ? (
            <Locks
              state={state}
              onToggle={(m) => void startLock(m)}
              onStop={() => void stopLock()}
              onDuration={onDuration}
              onPauseKey={onPauseKey}
            />
          ) : (
            <PauseKeyPage
              state={state}
              onDuration={onDuration}
              onPauseKey={onPauseKey}
              onSetPaused={onSetPaused}
            />
          )}
        </div>
      </div>
      <Toasts toasts={toasts} />
    </div>
  );
}
