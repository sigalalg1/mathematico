import { useTranslation } from 'react-i18next';
import './licensing.css';

/** Small "full version" marker for lists. The surrounding item stays visible and clickable. */
export function LockBadge({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span className={`lock-badge ${className}`.trim()} data-testid="lock-badge">
      <span aria-hidden="true">🔒</span> {t('licensing.badge')}
    </span>
  );
}
