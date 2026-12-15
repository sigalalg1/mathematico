import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const line = {
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
} as const;

export function SearchIcon(props: IconProps) {
  return (
    <svg {...line} {...props}>
      <circle cx="20" cy="20" r="12" />
      <path d="m29 29 12 12" />
    </svg>
  );
}

export function FlagIcon(props: IconProps) {
  return (
    <svg {...line} {...props}>
      <path d="M10 44V5c10-6 18 7 29 0v23c-11 7-19-6-29 0" />
    </svg>
  );
}

/** Artwork for "a specific topic": a target with an arrow. */
export function TargetArt(props: IconProps) {
  return (
    <svg viewBox="0 0 140 150" aria-hidden="true" focusable="false" {...props}>
      <ellipse cx="73" cy="132" rx="49" ry="6" fill="#bca8e6" opacity=".4" />
      <circle cx="68" cy="75" r="49" fill="#9375eb" />
      <circle cx="65" cy="71" r="40" fill="#d7c9fc" />
      <circle cx="65" cy="71" r="27" fill="#7955df" />
      <circle cx="65" cy="71" r="15" fill="#f4edff" />
      <path d="m65 71 44-43" stroke="#ed9839" strokeWidth="9" strokeLinecap="round" />
      <path d="m101 24 1-17 13-1 2 17 17 2-1 13-18 1Z" fill="#ffae46" />
    </svg>
  );
}

/** Artwork for "preparing for a test": a checklist on a clipboard. */
export function ChecklistArt(props: IconProps) {
  return (
    <svg viewBox="0 0 140 150" aria-hidden="true" focusable="false" {...props}>
      <g transform="rotate(-8 70 75)">
        <rect x="31" y="26" width="80" height="108" rx="12" fill="#c4b3ef" />
        <rect x="20" y="17" width="80" height="108" rx="12" fill="#fff" />
        <rect x="43" y="10" width="36" height="16" rx="7" fill="#b99beb" />
        <path d="M35 44h24m-24 25h24m-24 25h24" stroke="#c6b5ec" strokeWidth="5" strokeLinecap="round" />
        <path d="m72 43 5 5 9-11m-14 31 5 5 9-11m-14 31 5 5 9-11" stroke="#7d9c1c" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const glyph = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: 'false',
} as const;

/** Small line glyphs for the header tabs. */
export function HomeGlyph(props: IconProps) {
  return (
    <svg {...glyph} {...props}>
      <path d="M4 11 12 4l8 7" />
      <path d="M6 10v9h12v-9" />
      <path d="M10 19v-5h4v5" />
    </svg>
  );
}

export function ChecklistGlyph(props: IconProps) {
  return (
    <svg {...glyph} {...props}>
      <rect x="5" y="4" width="14" height="17" rx="3" />
      <path d="M9 4V3h6v1M9 10l1.5 1.5L13 9m-4 6 1.5 1.5L13 14" />
    </svg>
  );
}

export function SparkGlyph(props: IconProps) {
  return (
    <svg {...glyph} {...props}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
    </svg>
  );
}
