import { useTranslation } from 'react-i18next';
import { setLanguage, type Language } from '../i18n';
import './LanguageSwitcher.css';

/** `short`: a two-letter label (EN / עב) that takes less room; the full language name stays as its tooltip. */
export function LanguageSwitcher({ short = false }: { short?: boolean }) {
  const { t, i18n } = useTranslation();
  const nextLanguage: Language = i18n.language === 'he' ? 'en' : 'he';

  return (
    <button
      type="button"
      className="language-switcher"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={t('language.label')}
      title={short ? t('language.switchTo') : undefined}
      lang={nextLanguage}
    >
      {short ? t('language.switchToShort') : t('language.switchTo')}
    </button>
  );
}
