import React from 'react';

interface Props {
  fraction: number; // 0..1 time remaining
  holdFraction?: number; // 0..1 hold-to-exit progress
  label: string;
  size?: number;
}

export default function Ring({ fraction, holdFraction = 0, label, size = 190 }: Props) {
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, fraction)) * c;
  const hr = r - 18;
  const hc = 2 * Math.PI * hr;
  const hdash = Math.max(0, Math.min(1, holdFraction)) * hc;
  const cx = size / 2;
  const cy = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#333333" strokeWidth="10" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#4cc2ff"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
        transform={`rotate(-90 ${cx} ${cy})`}
      />
      {holdFraction > 0 ? (
        <circle
          cx={cx}
          cy={cy}
          r={hr}
          fill="none"
          stroke="#ffca7a"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${hdash} ${hc}`}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
      ) : null}
      <text x={cx} y={cy + 8} textAnchor="middle" fontSize="24" fontWeight="600" fill="#ffffff" fontFamily="Segoe UI, sans-serif">
        {label}
      </text>
    </svg>
  );
}
