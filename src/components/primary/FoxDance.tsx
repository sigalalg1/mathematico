import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { playSoundEffect } from '../../audio/soundEffects';
import { FOX_DANCE_SPRITES, pickFoxVariant, readLast, remember } from './foxVariants';
import './foxDance.css';

/*
 * The dancing fox on the practice results screen (primary band). A decorative 8-frame sprite
 * (frames side by side, 227x300 each) that dances for about 3 seconds, then settles on the first
 * frame, together with a short synthesized tune that follows the profile sound switch. Under
 * prefers-reduced-motion it stays on the first frame. There are several dances; each time the fox
 * appears one is drawn at random, never the same as the previous one.
 */

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function FoxDance({ className, variant }: { className?: string; variant?: number }) {
  const [reduced] = useState(prefersReducedMotion);
  const [chosen] = useState(() => {
    const forced = variant !== undefined && Number.isInteger(variant) && variant >= 0 && variant < FOX_DANCE_SPRITES.length ? variant : null;
    const v = forced ?? pickFoxVariant(readLast());
    remember(v);
    return v;
  });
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
      style={{ backgroundImage: `url(${FOX_DANCE_SPRITES[chosen]})` }}
      aria-hidden="true"
      data-testid="fox-dance"
      data-animated={reduced ? 'false' : 'true'}
      data-variant={chosen}
    />
  );
}

/*
 * The fox with a small "Dance again" button under it. Each press remounts the fox without a forced
 * variant, so it draws a new dance (never the one just shown, since the last one is remembered),
 * restarts the animation and plays the tune again. Under reduced motion the fox stays on its first
 * frame, as in the first dance.
 */
export function FoxDanceReplay({ className, variant }: { className?: string; variant?: number }) {
  const { t } = useTranslation();
  const [round, setRound] = useState(0);
  return (
    <div className="cx-fox-replay">
      <FoxDance key={round} className={className} variant={round === 0 ? variant : undefined} />
      <button type="button" className="cx-fox-replay-btn" data-testid="fox-dance-again" onClick={() => setRound((r) => r + 1)}>
        {t('primary.practice.danceAgain')}
      </button>
    </div>
  );
}
