import { useTranslation } from 'react-i18next';
import { getActiveBand } from '../bands/bands';

/** Shown while a lazily loaded page chunk is fetched. Announced politely to assistive tech. */
export function RouteFallback() {
  const { t } = useTranslation();
  return (
    <div className="section" role="status" aria-live="polite" data-route-loading data-testid="route-loading">
      {t(getActiveBand() === 'primary' ? 'primary.loading' : 'bands.loading')}
    </div>
  );
}
