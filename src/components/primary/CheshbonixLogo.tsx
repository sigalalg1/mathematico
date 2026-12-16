import { useTranslation } from 'react-i18next';
import { BANDS } from '../../bands/bandConfig';
import './CheshbonixLogo.css';

/**
 * The brand mark of the owner's colourful-notebook design: a tilted teal plus sign with a lime swoosh under it.
 * Inline SVG (same drawing as `public/brand/primary/cheshbonix-mark.svg`), decorative: the name is given by the lockup.
 */
export function CheshbonixMark({ className }: { className?: string }) {
  return (
    <svg
      className={`cx-logo-mark${className ? ` ${className}` : ''}`}
      viewBox="0 0 66 54"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(9 34 18)" fill="#39736E">
        <rect x="28" y="1" width="13" height="36" rx="4" />
        <rect x="17" y="12" width="36" height="13" rx="4" />
      </g>
      <path d="M7 40Q30 52 61 32Q60 47 33 51Q15 53 7 45Z" fill="#B8D736" />
    </svg>
  );
}

interface CheshbonixLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Mark plus live text (Rubik 800, tight tracking), so it stays sharp at every size and follows the UI language:
 * "חשבוניקס" in Hebrew, "Cheshbonix" in English. The whole lockup is one image for assistive technology,
 * named by the band table.
 */
export function CheshbonixLogo({ size = 'md', className }: CheshbonixLogoProps) {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith('en') ? 'en' : 'he';
  const name = BANDS.primary.names[lang];
  const cls = `cx-logo cx-logo-${size}${className ? ` ${className}` : ''}`;
  return (
    <span className={cls}>
      <span className="cx-logo-lockup" role="img" aria-label={name}>
        <CheshbonixMark />
        <span className="cx-logo-word" lang={lang} dir={lang === 'en' ? 'ltr' : 'rtl'} aria-hidden="true">
          {name}
        </span>
      </span>
    </span>
  );
}
