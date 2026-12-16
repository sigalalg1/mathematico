import { useTranslation } from 'react-i18next';

/** A vessel filled to `percent` of its height with a line at every tenth (like a measuring jug). */
export function PercentBar({ percent }: { percent: number }) {
  const { t } = useTranslation();
  return (
    <div className="g5-bar" role="img" aria-label={t('grade5Dec.common.visual.bar')} data-testid="g5-bar" data-percent={percent}>
      <div className="g5-bar-fill" style={{ height: `${percent}%` }} />
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="g5-bar-tick" style={{ bottom: `${(i + 1) * 10}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}
