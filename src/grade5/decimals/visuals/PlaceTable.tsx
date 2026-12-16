import { useTranslation } from 'react-i18next';
import { RichMath } from './RichMath';

/** The decimal place-value table: column heads (10, 1, 1/10 ...) over the digits; the decimal point sits before the first fraction column. */
export function PlaceTable({ heads, digits }: { heads: string[]; digits: string[] }) {
  const { t } = useTranslation();
  const firstFraction = heads.findIndex((head) => head.includes('/'));
  return (
    <div className="g5-table" dir="ltr" role="img" aria-label={t('grade5Dec.common.visual.table', { digits: digits.map((digit, i) => (i === firstFraction ? `.${digit || '_'}` : digit || '_')).join('') })} data-testid="g5-table">
      {heads.map((head, i) => (
        <div key={head} className={`g5-table-col${i === firstFraction ? ' is-first-fraction' : ''}`}>
          <span className="g5-table-head">
            <RichMath text={head} size="sm" />
          </span>
          <span className={`g5-table-cell${digits[i] === '?' ? ' is-blank' : ''}`} data-testid={`g5-table-${i}`}>
            {digits[i]}
          </span>
        </div>
      ))}
    </div>
  );
}
