import { useTranslation } from 'react-i18next';
import { BANDS } from '../../bands/bandConfig';
import './CheshbonixLogo.css';

/**
 * The brand mark of the owner's fox prototype: the fox head with a sport headband and a plus sign.
 * Inline SVG (same drawing as `public/brand/primary/cheshbonix-mark.svg`), decorative: the name is given by the lockup.
 */
export function CheshbonixMark({ className }: { className?: string }) {
  return (
    <svg
      className={`cx-logo-mark${className ? ` ${className}` : ''}`}
      viewBox="0 0 72 72"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M18 31 14 7 31 19M42 19 58 6 57 32" fill="#F4AB60" stroke="#D99050" strokeWidth="1.3" strokeLinejoin="round"/><path d="m19 23-2-11 10 9m20-1 8-10-1 14" fill="#E8A587"/><path d="M19 22Q36 12 53 22L62 41 51 54 36 64 20 54 10 41Z" fill="#F4AB60"/><path d="M13 39Q25 40 36 51Q47 40 59 38L62 41 51 54 36 64 20 54Z" fill="#FFF5E6"/><path d="M18 29Q36 22 54 28" stroke="#8BBFB2" strokeWidth="8" strokeLinecap="round" fill="none"/><path d="m17 30-9-5 2 9-7 5 13-1Z" fill="#4F8580"/><ellipse cx="27" cy="39" rx="2" ry="2.8" fill="#233B39"/><ellipse cx="46" cy="38" rx="2" ry="2.8" fill="#233B39"/><path d="M32 49Q36 47 40 49L37 53Q35 54 32 49Z" fill="#233B39"/><path d="M37 55q4 3 8-1" fill="none" stroke="#233B39" strokeWidth="1.8" strokeLinecap="round"/><path d="M36 22v7m-3.5-3.5h7" stroke="#FFF5E6" strokeWidth="1.7" strokeLinecap="round"/>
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
