import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';

const MESSAGES = ['Loading interface…', 'Checking current settings…', 'Almost ready…'];

export default function Splash({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const duration = 1500;
    const tick = window.setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / duration);
      // ease-in-out
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setProgress(Math.round(eased * 100));
      if (t >= 1) {
        window.clearInterval(tick);
        window.setTimeout(onDone, 120);
      }
    }, 30);
    const msgTimer = window.setInterval(() => {
      setMsgIdx((i) => Math.min(i + 1, MESSAGES.length - 1));
    }, 550);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(msgTimer);
    };
  }, [onDone]);

  return (
    <div className="splash">
      <div className="logo-tile">
        <Zap size={40} color="#4cc2ff" strokeWidth={2} />
      </div>
      <div className="name">InputLock</div>
      <div className="tag">Keyboard, mouse and touchpad lock</div>
      <div className="bar">
        <div style={{ width: `${progress}%` }} />
      </div>
      <div className="status">{MESSAGES[msgIdx]}</div>
      <div className="ver">v1.0.0</div>
    </div>
  );
}
