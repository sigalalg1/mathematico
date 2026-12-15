import { useTranslation } from 'react-i18next';

interface HundredChartProps {
  fromRow: number;
  toRow: number;
  /** Cells shown empty. */
  hidden: number[];
  /** The cell shown as "?". */
  target: number | null;
  /** The cell the question points at. */
  focus: number | null;
}

/**
 * A slice of the hundred chart (1-100, ten numbers a row, 1 at the left like a
 * number line). Cells are numbered from the row and column, never stored, so
 * the chart and the answer cannot disagree.
 */
export function HundredChart({ fromRow, toRow, hidden, target, focus }: HundredChartProps) {
  const { t } = useTranslation();
  const rows = Array.from({ length: toRow - fromRow + 1 }, (_, i) => fromRow + i);
  return (
    <table className="g1-chart" dir="ltr" data-testid="g1-chart" aria-label={t('grade1Late.numbersTo100.visual.chart')}>
      <tbody>
        {rows.map((row) => (
          <tr key={row}>
            {Array.from({ length: 10 }, (_, column) => {
              const value = (row - 1) * 10 + column + 1;
              const isTarget = value === target;
              const isHidden = hidden.includes(value);
              const classes = ['g1-chart-cell'];
              if (isTarget) classes.push('is-target');
              if (isHidden) classes.push('is-hidden');
              if (value === focus) classes.push('is-focus');
              return (
                <td key={value} className={classes.join(' ')} aria-label={value === focus ? t('grade1Late.numbersTo100.visual.chartFocus', { number: value }) : undefined}>
                  {isTarget ? '?' : isHidden ? '' : value}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
