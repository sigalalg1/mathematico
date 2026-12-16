import { useTranslation } from 'react-i18next';
import { BANDS } from '../../bands/bandConfig';
import './CheshbonixLogo.css';

/** The owner's final mark: a rounded purple plus with a lime swoosh (public/brand/primary/cheshbonix-mark.png). */
export function CheshbonixMark({ className }: { className?: string }) {
  return (
    <img
      className={`cx-logo-mark${className ? ` ${className}` : ''}`}
      src="/brand/primary/cheshbonix-mark.png"
      alt=""
      aria-hidden="true"
      width={36}
      height={36}
      draggable={false}
    />
  );
}

interface CheshbonixLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * The Hebrew lockup is the owner's final artwork (wordmark + plus mark in one image, `cheshbonix-wordmark.png`),
 * named by the band table for assistive technology. The artwork has no Latin version yet, so English keeps live
 * text next to the mark.
 */
export function CheshbonixLogo({ size = 'md', className }: CheshbonixLogoProps) {
  const { i18n } = useTranslation();
  const lang = i18n.language.startsWith('en') ? 'en' : 'he';
  const cls = `cx-logo cx-logo-${size}${className ? ` ${className}` : ''}`;
  if (lang === 'he') {
    return (
      <span className={cls}>
        <img
          className="cx-logo-lockup"
          src="/brand/primary/cheshbonix-wordmark.png"
          alt={BANDS.primary.names.he}
          width={1086}
          height={362}
          draggable={false}
        />
      </span>
    );
  }
  return (
    <span className={cls}>
      <span className="cx-logo-word" lang="en" dir="ltr">
        {BANDS.primary.names.en}
      </span>
      <CheshbonixMark />
    </span>
  );
}
