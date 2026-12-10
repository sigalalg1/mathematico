import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './LegalLinks.css';

/** Small footer row linking to the Privacy Policy and Terms of Use. */
export function LegalLinks() {
  const { t } = useTranslation();
  return (
    <nav className="legal-links" aria-label={t('legal.footerNavLabel')}>
      <Link to="/privacy">{t('legal.privacyLink')}</Link>
      <Link to="/terms">{t('legal.termsLink')}</Link>
    </nav>
  );
}
