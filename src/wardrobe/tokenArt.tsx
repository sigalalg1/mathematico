import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { FOX_HAPPY_ASPECT, FOX_HAPPY_MS, FOX_HAPPY_SRC, TOKEN_COIN_SRC, TOKEN_JAR_SRC, reducedMotion } from './tokenArtConfig';

/*
 * The token artwork (owner-provided, cleaned and packed as webp under /brand/primary/tokens):
 *  - the coin: the small token icon next to prices and the earned line (always beside text, so it is decorative);
 *  - the jar: the balance display, a picture with its own accessible name;
 *  - the happy fox: an 8-frame strip that plays one celebration pass (a static frame with reduced motion).
 */

/** The small token: the real coin artwork. Decorative: the number or price is always written next to it. */
export function TokenIcon({ size = 18 }: { size?: number }) {
  return <img src={TOKEN_COIN_SRC} alt="" aria-hidden="true" width={size} height={size} draggable={false} className="fox-token-icon" data-testid="token-coin" />;
}

/** The jar that shows the balance. `label` is the accessible name (e.g. "Token balance: 12 tokens"). */
export function TokenJar({ height = 30, label, className }: { height?: number; label?: string; className?: string }) {
  const width = Math.round((height * 320) / 285);
  return (
    <img
      src={TOKEN_JAR_SRC}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={width}
      height={height}
      draggable={false}
      className={`token-jar${className ? ` ${className}` : ''}`}
      data-testid="token-jar"
    />
  );
}

/**
 * The happy fox: plays its 8 frames once when mounted (give it a new `key` to play again) and then rests on the first
 * frame. With reduced motion it only shows that first frame.
 */
export function FoxHappy({ height = 64, className }: { height?: number; className?: string }) {
  const { t } = useTranslation();
  const [animate] = useState(() => !reducedMotion());
  const style = {
    height,
    aspectRatio: String(FOX_HAPPY_ASPECT),
    backgroundImage: `url(${FOX_HAPPY_SRC})`,
    '--fox-happy-ms': `${FOX_HAPPY_MS}ms`,
  } as CSSProperties;
  return (
    <div
      className={`fox-happy${animate ? ' is-animated' : ''}${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={t('myFox.happyFoxAlt')}
      style={style}
      data-testid="fox-happy"
      data-animated={animate ? 'true' : 'false'}
    />
  );
}
