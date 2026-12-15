import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import './licensing.css';

interface LockScreenProps {
  /** Where "back" goes: normally the topic the locked activity belongs to. */
  backTo?: string;
}

/** The "this is in the full version" screen shown in place of a locked activity. */
export function LockScreen({ backTo = '/' }: LockScreenProps) {
  const { t } = useTranslation();
  return (
    <PageLayout
      title={t('licensing.lock.title')}
      subtitle={t('licensing.lock.subtitle')}
      backTo={backTo}
      backLabel={t('licensing.lock.back')}
    >
      <section className="lock-screen" data-testid="lock-screen">
        <p className="lock-screen-icon" aria-hidden="true">
          🔒
        </p>
        <p className="lock-screen-text">{t('licensing.lock.body')}</p>
        {/* Placeholder: payment arrives in a later stage, so this does nothing yet. */}
        <button type="button" className="btn btn-primary btn-cta" disabled aria-describedby="lock-upgrade-note">
          {t('licensing.lock.upgrade')}
        </button>
        <p className="lock-screen-note" id="lock-upgrade-note">
          {t('licensing.lock.upgradeSoon')}
        </p>
        <Link className="btn btn-secondary" to={backTo}>
          {t('licensing.lock.back')}
        </Link>
      </section>
    </PageLayout>
  );
}
