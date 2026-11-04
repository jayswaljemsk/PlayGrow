import type { ReactNode } from 'react';
import type { AreaId } from '../content/types';
import { cx } from './ui';

/**
 * Flat illustrations, one per Growth Area, drawn in the brand palette so they
 * look the same on every phone (system emoji differ per device) and adapt to
 * dark mode through CSS variables.
 */
export function AreaArt({ area, className }: { area: AreaId; className?: string }) {
  const c = `var(--color-area-${area})`;
  // The SVG fills the wrapper absolutely, so the wrapper must be positioned.
  // Respect a caller's own absolute/fixed positioning instead of overriding it.
  const positioned = /\b(absolute|fixed|sticky)\b/.test(className ?? '');
  return (
    <div
      className={cx(!positioned && 'relative', 'isolate overflow-hidden', className)}
      style={{
        // Dots and soft blobs are CSS backgrounds so they fill any box shape;
        // the scene itself is drawn whole and centred (never cropped).
        backgroundColor: `color-mix(in srgb, ${c} 14%, var(--pg-card))`,
        backgroundImage: [
          `radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--pg-haldi) 26%, transparent) 0 56px, transparent 57px)`,
          `radial-gradient(circle at 10% 95%, color-mix(in srgb, ${c} 14%, transparent) 0 64px, transparent 65px)`,
          `radial-gradient(color-mix(in srgb, ${c} 20%, transparent) 1.3px, transparent 1.5px)`,
        ].join(', '),
        backgroundSize: '100% 100%, 100% 100%, 12px 12px',
      }}
      aria-hidden
    >
      <svg
        viewBox="18 20 164 116"
        className="absolute inset-0 m-auto size-full max-h-60 p-2"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
      >
        <g transform="translate(100 78)">{SCENES[area](c)}</g>
      </svg>
    </div>
  );
}

const ink = 'var(--pg-ink)';
const card = 'var(--pg-card)';
const haldi = 'var(--pg-haldi)';
const terra = 'var(--pg-terra)';
const neel = 'var(--pg-neel)';

const SCENES: Record<AreaId, (c: string) => ReactNode> = {
  // Two speech bubbles: back-and-forth talk.
  talk: (c) => (
    <>
      <path
        d="M-52 -34h52a14 14 0 0 1 14 14v18a14 14 0 0 1-14 14h-30l-14 12v-12h-8a14 14 0 0 1-14-14v-18a14 14 0 0 1 14-14z"
        fill={c}
      />
      <circle cx="-40" cy="-11" r="4" fill={card} />
      <circle cx="-26" cy="-11" r="4" fill={card} />
      <circle cx="-12" cy="-11" r="4" fill={card} />
      <path
        d="M10 2h40a12 12 0 0 1 12 12v14a12 12 0 0 1-12 12h-4v10l-12-10h-24a12 12 0 0 1-12-12v-14a12 12 0 0 1 12-12z"
        fill={haldi}
      />
      <path d="M20 21h22M20 29h14" stroke={ink} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
    </>
  ),
  // Stacked shapes: sorting, counting, patterns.
  think: (c) => (
    <>
      <rect x="-46" y="10" width="36" height="36" rx="6" fill={c} />
      <rect x="-6" y="10" width="36" height="36" rx="6" fill={haldi} />
      <rect x="34" y="10" width="20" height="36" rx="6" fill={terra} opacity="0.85" />
      <circle cx="-28" cy="-10" r="18" fill={terra} />
      <path d="M12 -30l20 34h-40z" fill={c} opacity="0.75" />
      <text
        x="-28"
        y="34"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill={card}
        fontFamily="var(--font-sans)"
      >
        1
      </text>
      <text
        x="12"
        y="34"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill={ink}
        fontFamily="var(--font-sans)"
      >
        2
      </text>
    </>
  ),
  // A bouncing ball and footprints: big moves.
  move: (c) => (
    <>
      <path
        d="M-62 30q22-70 50 0q20-48 40 0"
        fill="none"
        stroke={c}
        strokeWidth="4"
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      <circle cx="28" cy="16" r="17" fill={c} />
      <path d="M14 10q14 6 28 0M14 22q14-6 28 0" stroke={card} strokeWidth="3" fill="none" opacity="0.7" />
      <ellipse cx="-44" cy="44" rx="7" ry="11" fill={ink} opacity="0.35" transform="rotate(-15 -44 44)" />
      <ellipse cx="-26" cy="38" rx="7" ry="11" fill={ink} opacity="0.35" transform="rotate(15 -26 38)" />
      <circle cx="50" cy="-30" r="8" fill={haldi} />
    </>
  ),
  // Two faces, one comforting the other.
  feel: (c) => (
    <>
      <circle cx="-22" cy="4" r="30" fill={c} />
      <circle cx="-32" cy="-2" r="3.5" fill={card} />
      <circle cx="-12" cy="-2" r="3.5" fill={card} />
      <path d="M-34 12q12 10 24 0" stroke={card} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx="30" cy="16" r="22" fill={haldi} />
      <circle cx="23" cy="12" r="3" fill={ink} />
      <circle cx="37" cy="12" r="3" fill={ink} />
      <path d="M23 23q7 6 14 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M8 -34c0-8 12-8 12 0 0-8 12-8 12 0 0 9-12 15-12 15s-12-6-12-15z" fill={terra} />
    </>
  ),
  // A ball of atta clay and a brush stroke.
  create: (c) => (
    <>
      <path
        d="M-60 26c18-30 50-30 70-6s46 20 52-8"
        fill="none"
        stroke={c}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <ellipse cx="-24" cy="-14" rx="26" ry="20" fill={haldi} />
      <path
        d="M-38 -18q8-8 16 0t16 0"
        stroke={ink}
        strokeWidth="3"
        fill="none"
        opacity="0.35"
        strokeLinecap="round"
      />
      <rect
        x="28"
        y="-40"
        width="10"
        height="44"
        rx="5"
        fill={ink}
        opacity="0.75"
        transform="rotate(30 33 -18)"
      />
      <path d="M40 4l10 8-14 6z" fill={terra} />
      <circle cx="54" cy="-30" r="6" fill={neel} opacity="0.7" />
    </>
  ),
  // A thali with katoris: mealtime habits.
  habits: (c) => (
    <>
      <ellipse cx="0" cy="12" rx="64" ry="34" fill={ink} opacity="0.12" />
      <ellipse cx="0" cy="6" rx="62" ry="32" fill={card} stroke={c} strokeWidth="5" />
      <ellipse cx="-26" cy="0" rx="14" ry="8" fill={haldi} />
      <ellipse cx="6" cy="-8" rx="14" ry="8" fill={c} />
      <ellipse cx="32" cy="4" rx="14" ry="8" fill={terra} opacity="0.85" />
      <ellipse cx="-2" cy="20" rx="22" ry="7" fill={haldi} opacity="0.55" />
    </>
  ),
  // A big and a small figure with a heart: the bond.
  bond: (c) => (
    <>
      <circle cx="-22" cy="-24" r="14" fill={c} />
      <path d="M-46 44v-22a24 24 0 0 1 48 0v22z" fill={c} />
      <circle cx="26" cy="-2" r="11" fill={haldi} />
      <path d="M8 44v-12a18 18 0 0 1 36 0v12z" fill={haldi} />
      <path d="M-4 -44c0-7 10-7 10 0 0-7 10-7 10 0 0 8-10 13-10 13s-10-5-10-13z" fill={terra} />
    </>
  ),
};
