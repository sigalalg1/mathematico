import { useTranslation } from 'react-i18next';
import { BANDS } from '../../bands/bandConfig';
import './CheshbonixLogo.css';

/**
 * The brand mark of the owner's fox header: the fox head with a sport headband and a plus sign, a transparent PNG
 * (`public/brand/primary/cheshbonix-fox-head.png`, 192px for sharp rendering up to ~90px). Decorative: the lockup names it.
 */
export function CheshbonixMark({ className }: { className?: string }) {
  return (
    <img
      className={`cx-logo-mark${className ? ` ${className}` : ''}`}
      src="/brand/primary/cheshbonix-fox-head.png"
      alt=""
      width={192}
      height={192}
      decoding="async"
    />
  );
}

interface CheshbonixLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** The header shows the fox as its own link (to my fox), so the home link carries the wordmark only. */
  hideMark?: boolean;
}

/**
 * Mark plus live text (Rubik 800, tight tracking), so it stays sharp at every size and follows the UI language:
 * "חשבוניקס" in Hebrew, "Cheshbonix" in English. The whole lockup is one image for assistive technology,
 * named by the band table.
 */
export function CheshbonixLogo({ size = 'md', className, hideMark = false }: CheshbonixLogoProps) {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith('en') ? 'en' : 'he';
  const name = BANDS.primary.names[lang];
  const cls = `cx-logo cx-logo-${size}${className ? ` ${className}` : ''}`;
  return (
    <span className={cls}>
      <span className="cx-logo-lockup" role="img" aria-label={name}>
        {!hideMark && <CheshbonixMark />}
        <span className="cx-logo-word" lang={lang} dir={lang === 'en' ? 'ltr' : 'rtl'} aria-hidden="true">
          {name}
        </span>
      </span>
    </span>
  );
}
