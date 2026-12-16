import type { SVGProps } from 'react';

/**
 * Line icons of the owner's colorful-notebook prototype (48x48, `currentColor` strokes). The path data is static
 * trusted markup from the design, so it is injected as is instead of being re-typed into JSX.
 */
const NOTEBOOK_ICONS = {
  target: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="3"/><path d="m24 24 18-18m-6 0h6v6"/>',
  test: '<rect x="11" y="7" width="29" height="36" rx="4"/><rect x="20" y="3" width="12" height="8" rx="3" fill="#FBF8F1"/><path d="m17 20 3 3 6-7m3 4h6m-18 12 3 3 6-7m3 4h6"/>',
  path: '<path d="M7 36h11V25h13V14h11"/><circle cx="10" cy="10" r="5" fill="#B8D736" stroke="#B8D736"/><path d="M8 16q-4 7 6 7t10-8" stroke-dasharray="1 5"/>',
  numbers: '<rect x="7" y="4" width="34" height="40" rx="5"/><path d="M14 12h20M14 24h8m-4-4v8m10-4h7M14 35h8m10-4v8m-4-4h8"/>',
  fractions: '<circle cx="24" cy="24" r="19"/><path d="M24 5v19h19M24 24 11 37"/>',
  geometry: '<path d="m24 4 15 24H9Z"/><rect x="4" y="29" width="18" height="14" rx="1"/><circle cx="35" cy="35" r="10" fill="#FBF8F1"/>',
  multiply: '<path d="m7 7 15 15m0-15L7 22m20 12h17"/><circle cx="35" cy="25" r="1.5" fill="currentColor"/><circle cx="35" cy="43" r="1.5" fill="currentColor"/>',
  time: '<rect x="5" y="9" width="38" height="34" rx="5"/><path d="M14 3v12m20-12v12M5 21h38m-27 8h3m11 0h3m-17 7h3m11 0h3"/>',
  data: '<path d="M6 41h38M10 35V24h6v11m8 0V15h6v20m8 0V5h6v30"/>',
  search: '<circle cx="19" cy="19" r="12"/><path d="m28 28 12 12"/>',
  flag: '<path d="M10 45V5c10-6 17 7 30 0v23c-13 7-20-6-30 0"/>',
  user: '<circle cx="24" cy="15" r="8"/><path d="M8 43v-6c0-13 32-13 32 0v6"/>',
  check: '<path d="m8 25 10 10L41 12"/>',
  racket: '<ellipse cx="29" cy="17" rx="13" ry="17" transform="rotate(35 29 17)"/><path d="M21 31 8 45M22 6l15 20m-21-9 17 16M15 13l21-3m-20 12 24-4"/>',
} as const;

export type NotebookIconName = keyof typeof NOTEBOOK_ICONS;

interface NotebookIconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: NotebookIconName;
  size?: number;
}

export function NotebookIcon({ name, size = 35, ...rest }: NotebookIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
      dangerouslySetInnerHTML={{ __html: NOTEBOOK_ICONS[name] }}
    />
  );
}
