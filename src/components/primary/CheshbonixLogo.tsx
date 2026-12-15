import { useTranslation } from 'react-i18next';
import { BANDS } from '../../bands/bandConfig';
import './CheshbonixLogo.css';

/**
 * PLACEHOLDER logo mark: a rounded purple plus with a lime swoosh. The owner
 * should supply the final logo (SVG) to replace it; keep this component's API.
 */
export function CheshbonixMark({ className }: { className?: string }) {
  return (
    <svg
      className={`cx-logo-mark${className ? ` ${className}` : ''}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(12 24 22)" fill="#5b3fd6">
        <rect x="9" y="16" width="30" height="11" rx="4.5" />
        <rect x="18.5" y="6" width="11" height="30" rx="4.5" />
      </g>
      <path d="M3 41 Q22 46 45 28" stroke="#a6d41c" strokeWidth="4.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

interface CheshbonixLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** Wordmark (live text from the band table, so it stays sharp and accessible) plus the mark. */
export function CheshbonixLogo({ size = 'md', className }: CheshbonixLogoProps) {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith('en') ? 'en' : 'he';
  return (
    <span className={`cx-logo cx-logo-${size}${className ? ` ${className}` : ''}`}>
      <span className="cx-logo-word" lang={lang} dir={lang === 'he' ? 'rtl' : 'ltr'}>
        {BANDS.primary.names[lang]}
      </span>
      <CheshbonixMark />
    </span>
  );
}
