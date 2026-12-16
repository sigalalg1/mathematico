import type { SVGProps } from 'react';

/*
 * Cheshbonix mascot: the tennis-playing character of the owner's "colorful notebook" prototype (orange rounded body,
 * teal limbs and racket), drawn in code so the screens need no bitmap assets. It replaces the earlier orange cube.
 * Purely decorative by default (aria-hidden); pass `title` to expose it. `pose` is accepted for the existing call
 * sites; the character has one pose.
 */

export type MascotPose = 'cheer' | 'flag' | 'happy' | 'celebrate' | 'encourage';

interface MascotProps extends Omit<SVGProps<SVGSVGElement>, 'title'> {
  pose?: MascotPose;
  /** Accessible name. Omit for decorative use. */
  title?: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function Mascot({ pose, title, ...rest }: MascotProps) {
  const label = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };
  return (
    <svg viewBox="228 8 210 232" focusable="false" data-testid="cx-mascot" {...label} {...rest}>
      <g className="cx-mascot-body"><ellipse cx="306" cy="220" rx="59" ry="7" fill="#C7DAD4" opacity=".7"/><path d="m294 177-21 27-12 1m66-24 14 22 16-2" fill="none" stroke="#39736E" strokeWidth="12" strokeLinecap="round"/><path d="m280 128-22 11-16-4m92-16 24-17 9-16" fill="none" stroke="#39736E" strokeWidth="10" strokeLinecap="round"/><g transform="rotate(9 307 131)"><rect x="278" y="67" width="65" height="119" rx="31" fill="#F4AB60"/><path d="M280 91 338 77" stroke="#8BC1B2" strokeWidth="13" strokeLinecap="round"/><path d="m290 111 7-2m22-4 7 2" stroke="#233B39" strokeWidth="3" strokeLinecap="round"/><ellipse cx="295" cy="118" rx="2.7" ry="3.8" fill="#233B39"/><ellipse cx="322" cy="114" rx="2.7" ry="3.8" fill="#233B39"/><path d="M296 134q14 13 26-2" stroke="#233B39" strokeWidth="3" fill="none" strokeLinecap="round"/></g><g transform="rotate(29 384 59)"><ellipse cx="384" cy="52" rx="24" ry="34" fill="#ffffff" stroke="#F4AB60" strokeWidth="4"/><path d="M384 85v28" stroke="#39736E" strokeWidth="8" strokeLinecap="round"/></g></g>
    </svg>
  );
}

/** Kept for existing imports: the same character, larger. */
export function MascotHero(props: Omit<SVGProps<SVGSVGElement>, 'title'> & { title?: string }) {
  return <Mascot {...props} />;
}
