import { useEffect, useRef, useState } from 'react';
import { playSoundEffect } from '../../audio/soundEffects';
import './foxDance.css';

/*
 * The dancing fox on the practice results screen (primary band). A decorative 8-frame sprite
 * (`public/brand/primary/fox-dance.webp`, frames side by side) that dances for about 3 seconds,
 * then settles on the first frame, together with a short synthesized tune that follows the profile
 * sound switch. Under prefers-reduced-motion it stays on the first frame.
 */

export const FOX_DANCE_SPRITE = '/brand/primary/fox-dance.webp';

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function FoxDance({ className }: { className?: string }) {
  const [reduced] = useState(prefersReducedMotion);
  const played = useRef(false);

  useEffect(() => {
    if (played.current) return;
    played.current = true;
    // Never throws and respects the sound switch; the child's last answer click is the user gesture.
    playSoundEffect('foxDance');
  }, []);

  return (
    <div
      className={`cx-fox-dance${reduced ? '' : ' cx-fox-dance-animated'}${className ? ` ${className}` : ''}`}
      style={{ backgroundImage: `url(${FOX_DANCE_SPRITE})` }}
      aria-hidden="true"
      data-testid="fox-dance"
      data-animated={reduced ? 'false' : 'true'}
    />
  );
}
