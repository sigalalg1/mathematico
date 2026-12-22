import type { SVGProps } from 'react';

/* Line/duotone icons in the Cheshbonix palette. All decorative (aria-hidden). */

type IconProps = SVGProps<SVGSVGElement>;

const base = { viewBox: '0 0 48 48', 'aria-hidden': true, focusable: 'false' } as const;

export function BoltIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M28 4 10 27h11l-4 17 21-25H26z" fill="#ffc928" stroke="#e8a900" strokeWidth="1.5" strokeLinejoin="round" />
      <g stroke="#ffc928" strokeWidth="3" strokeLinecap="round">
        <path d="M39 10l-3 3M43 20h-4M40 29l-3-2" />
      </g>
    </svg>
  );
}

export function CompassIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="24" cy="25" r="14" fill="none" stroke="#39736e" strokeWidth="3" />
      <path d="m30 18-4 9-9 4 4-9z" fill="#39736e" />
      <circle cx="24" cy="25" r="2" fill="#fff" />
      <g stroke="#a6d41c" strokeWidth="3" strokeLinecap="round">
        <path d="M38 8l-2 3M43 14l-3 1" />
      </g>
      <path d="M24 5v3M24 42v3M5 25h3M40 25h3" stroke="#39736e" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="7" y="10" width="34" height="32" rx="7" fill="#fff" stroke="#39736e" strokeWidth="3" />
      <path d="M7 20h34" stroke="#39736e" strokeWidth="3" />
      <path d="M16 6v8M32 6v8" stroke="#39736e" strokeWidth="3" strokeLinecap="round" />
      <g fill="#a6d41c">
        <rect x="14" y="26" width="5" height="5" rx="1.5" />
        <rect x="22" y="26" width="5" height="5" rx="1.5" />
        <rect x="30" y="26" width="5" height="5" rx="1.5" />
        <rect x="14" y="34" width="5" height="5" rx="1.5" />
        <rect x="22" y="34" width="5" height="5" rx="1.5" />
      </g>
    </svg>
  );
}

export function BarsIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="6" y="30" width="9" height="12" rx="2.5" fill="#a6d41c" />
      <rect x="19" y="22" width="9" height="20" rx="2.5" fill="#a6d41c" />
      <rect x="32" y="12" width="9" height="30" rx="2.5" fill="#a6d41c" />
      <path d="M6 22 17 12l7 5 14-12m0 0h-8m8 0v8" fill="none" stroke="#39736e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BulbIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M24 6a12 12 0 0 0-6 22.4V33h12v-4.6A12 12 0 0 0 24 6z" fill="#fff" stroke="#39736e" strokeWidth="3" strokeLinejoin="round" />
      <path d="M19 38h10M21 43h6" stroke="#39736e" strokeWidth="3" strokeLinecap="round" />
      <g stroke="#a6d41c" strokeWidth="3" strokeLinecap="round">
        <path d="M8 12l3 3M40 12l-3 3M4 25h4M40 25h4" />
      </g>
    </svg>
  );
}

export function PeopleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <g fill="none" stroke="#39736e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="19" cy="16" r="7" />
        <path d="M6 40c0-8 6-13 13-13s13 5 13 13" />
        <path d="M31 10a7 7 0 0 1 0 13M36 28c4 2 6 6 6 12" />
      </g>
    </svg>
  );
}

export function ArrowIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
      <path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/*
 * Fox-family icons: drawn like the mascot (flat shapes, no outlines) in its own colours, the bright orange fur,
 * the deep teal kit, the cream face, the lime trim and the white plus of the headband.
 */
const FOX_ORANGE = '#f47a1f';
const FOX_TEAL = '#0f5a52';
const FOX_CREAM = '#fff1df';
const FOX_LIME = '#a6d41c';

/** Practice: the fox's tennis racket and a lime ball. */
export function RacketIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <g transform="rotate(-40 24 24)">
        <rect x="21.5" y="30" width="5" height="17" rx="2.5" fill={FOX_TEAL} />
        <rect x="21.5" y="40" width="5" height="3" fill={FOX_LIME} />
        <path d="M20 31.5 24 27.5l4 4" fill="none" stroke={FOX_ORANGE} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="24" cy="14.5" rx="12" ry="14" fill={FOX_CREAM} stroke={FOX_ORANGE} strokeWidth="4" />
        <g stroke={FOX_TEAL} strokeWidth="2" strokeLinecap="round">
          <path d="M19 3.5v22M24 1.5v26M29 3.5v22" />
          <path d="M13.5 9.5h21M12.5 14.5h23M13.5 19.5h21" />
        </g>
      </g>
      <circle cx="39" cy="10" r="6.5" fill={FOX_LIME} />
      <path d="M34.3 7.3c2.6 1 4.1 3.3 4.5 8M43.7 12.7c-2.6-1-4.1-3.3-4.5-8" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Test prep: an orange clipboard with lime checks; its clip is the teal headband with the white plus. */
export function ClipboardIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="8" y="8" width="32" height="37" rx="6" fill={FOX_ORANGE} />
      <rect x="12" y="13" width="24" height="28" rx="3" fill={FOX_CREAM} />
      <rect x="15" y="4" width="18" height="9" rx="4" fill={FOX_TEAL} />
      <path d="M24 6v5M21.5 8.5h5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <g fill="none" stroke={FOX_LIME} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m15 20.5 2 2 3.5-4" />
        <path d="m15 28.5 2 2 3.5-4" />
      </g>
      <g stroke={FOX_TEAL} strokeWidth="2.6" strokeLinecap="round">
        <path d="M24 21h8M24 29h8M16 36.5h16" />
      </g>
    </svg>
  );
}
