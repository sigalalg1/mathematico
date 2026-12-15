import { useTranslation } from 'react-i18next';
import { PlaceChart } from './PlaceChart';

/**
 * A number and the result of x10 / x100 / x1,000 (or the division back) in the same place-value chart: the digits move
 * 1, 2 or 3 columns. Both rows come from `from` and `to`; when `hideTo` is set the lower row is a row of question marks.
 */
export function ShiftChart({ from, to, dir, factor, hideTo }: { from: number; to: number; dir: 'mul' | 'div'; factor: number; hideTo: boolean }) {
  const { t } = useTranslation();
  const columns = Math.max(String(from).length, String(to).length) <= 4 ? 4 : 5;
  const sign = dir === 'mul' ? '×' : '÷';
  return (
    <div className="g3-shift" data-testid="g3-shift" data-from={from} data-to={to} role="group" aria-label={t('grade3A.common.visual.shift', { from, op: sign, factor, to: hideTo ? '?' : to })}>
      <PlaceChart value={from} columns={columns} blank={null} small />
      <div className="g3-shift-arrow" dir="ltr" aria-hidden="true">
        <span className="g3-shift-op">{`${sign} ${factor === 1000 ? '1,000' : factor}`}</span>
        <span className="g3-shift-tip">↓</span>
      </div>
      {hideTo ? (
        <div className="g3-chart is-small is-hidden" dir="ltr" aria-hidden="true">
          {Array.from({ length: columns }, (_, i) => (
            <div key={i} className="g3-chart-col">
              <span className="g3-chart-head">&nbsp;</span>
              <span className="g3-chart-cell is-blank">?</span>
            </div>
          ))}
        </div>
      ) : (
        <PlaceChart value={to} columns={columns} blank={null} small />
      )}
    </div>
  );
}
