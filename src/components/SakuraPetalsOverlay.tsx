import React from 'react';

interface PetalSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftX: number;
  driftXEnd: number;
  blurPx: number;
  opacity: number;
}

/**
 * Curated sparse distribution along outer negative space margins so petals
 * remain atmospheric without ever obscuring rays or precision instruments.
 */
const PETALS: PetalSpec[] = [
  { id: 1, leftPct: 3, sizePx: 14, durationSec: 21, delaySec: -4, driftX: 48, driftXEnd: 92, blurPx: 0.4, opacity: 0.42 },
  { id: 2, leftPct: 11, sizePx: 11, durationSec: 26, delaySec: -14, driftX: -36, driftXEnd: 42, blurPx: 1.2, opacity: 0.32 },
  { id: 3, leftPct: 24, sizePx: 10, durationSec: 29, delaySec: -9, driftX: 44, driftXEnd: 88, blurPx: 1.5, opacity: 0.24 },
  { id: 4, leftPct: 68, sizePx: 12, durationSec: 24, delaySec: -17, driftX: -48, driftXEnd: -20, blurPx: 1.1, opacity: 0.26 },
  { id: 5, leftPct: 84, sizePx: 15, durationSec: 22, delaySec: -6, driftX: -54, driftXEnd: -96, blurPx: 0.5, opacity: 0.38 },
  { id: 6, leftPct: 93, sizePx: 13, durationSec: 25, delaySec: -19, driftX: -32, driftXEnd: -72, blurPx: 0.9, opacity: 0.36 },
  { id: 7, leftPct: 97, sizePx: 10, durationSec: 31, delaySec: -11, driftX: -40, driftXEnd: -85, blurPx: 1.6, opacity: 0.28 },
];

export const SakuraPetalsOverlay: React.FC<{ visible: boolean }> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div className="sakura-petal-layer" aria-hidden="true">
      {PETALS.map((p) => (
        <svg
          key={p.id}
          className="sakura-petal"
          width={p.sizePx}
          height={p.sizePx * 1.35}
          viewBox="0 0 20 27"
          style={
            {
              left: `${p.leftPct}%`,
              animationDuration: `${p.durationSec}s`,
              animationDelay: `${p.delaySec}s`,
              filter: `blur(${p.blurPx}px)`,
              '--drift-x': `${p.driftX}px`,
              '--drift-x-end': `${p.driftXEnd}px`,
              '--petal-opacity': p.opacity,
            } as React.CSSProperties
          }
        >
          <path
            d="M10 1 C15.2 5.4 18.6 12.2 16.4 19.6 C15.2 23.5 12.6 25.8 10.6 24.4 C10.2 24.1 9.8 24.1 9.4 24.4 C7.4 25.8 4.8 23.5 3.6 19.6 C1.4 12.2 4.8 5.4 10 1 Z"
            fill="#E8B7C8"
            stroke="#D69BB0"
            strokeWidth="0.6"
          />
        </svg>
      ))}
    </div>
  );
};
