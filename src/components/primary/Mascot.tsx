import type { ImgHTMLAttributes } from 'react';

/*
 * Cheshbonix mascot: the fox of the owner's fox prototype (orange fox with a sport headband and a tennis racket).
 * The artwork is `public/brand/primary/cheshbonix-fox.png` (the prototype's refined fox, with the stray speckle pixels
 * of the original file removed). Purely decorative by default (empty alt); pass `title` to expose it.
 * `pose` is accepted for the existing call sites; the character has one pose.
 */

export type MascotPose = 'cheer' | 'flag' | 'happy' | 'celebrate' | 'encourage';

export const FOX_IMAGE = '/brand/primary/cheshbonix-fox.png';

interface MascotProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'title' | 'src' | 'alt'> {
  pose?: MascotPose;
  /** Accessible name. Omit for decorative use. */
  title?: string;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function Mascot({ pose, title, className, ...rest }: MascotProps) {
  return (
    <img
      src={FOX_IMAGE}
      alt={title ?? ''}
      aria-hidden={title ? undefined : true}
      className={`cx-fox${className ? ` ${className}` : ''}`}
      data-testid="cx-mascot"
      width={640}
      height={679}
      decoding="async"
      {...rest}
    />
  );
}

/** Kept for existing imports: the same character. */
export function MascotHero(props: MascotProps) {
  return <Mascot {...props} />;
}
