import { useTranslation } from 'react-i18next';
import { digitAt } from '../common';

const COLUMN_KEYS = ['ones', 'tens', 'hundreds', 'thousands', 'tenThousands'] as const;

/**
 * The digits of a number in place-value columns (thousands, hundreds, tens, ones), drawn from the number itself.
 * A leading column that the number does not reach stays empty; `blank` hides one column as "?".
 */
export function PlaceChart({ value, columns, blank, small = false }: { value: number; columns: 3 | 4 | 5; blank: number | null; small?: boolean }) {
  const { t } = useTranslation();
  const indices = Array.from({ length: columns }, (_, i) => columns - 1 - i);
  const length = String(value).length;
  return (
    <div className={`g3-chart${small ? ' is-small' : ''}`} dir="ltr" role="img" aria-label={t('grade3A.common.visual.chart', { n: value })} data-testid="g3-chart">
      {indices.map((column) => (
        <div key={column} className="g3-chart-col">
          <span className="g3-chart-head">{t(`grade3A.common.column.${COLUMN_KEYS[column]}`)}</span>
          <span className={`g3-chart-cell${column === blank ? ' is-blank' : ''}`} data-testid={`g3-chart-${column}`}>
            {column === blank ? '?' : column < length ? String(digitAt(value, column)) : ''}
          </span>
        </div>
      ))}
    </div>
  );
}
