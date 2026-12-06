import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DiagonalExplorer } from './DiagonalExplorer';
import type { PresetId } from './demoShapes';
import '../../Geo4QuestionView.css';
import './DiagonalsLesson.css';

const SIZES = [3, 4, 5, 6, 7] as const;

/**
 * Discovery: pick a polygon, draw all its diagonals (by tapping or with the button), and the table fills in.
 * The students look for the pattern in the numbers; no formula is ever shown.
 */
export function DiscoveryDemo() {
  const { t } = useTranslation();
  const [n, setN] = useState<number>(4);
  const [known, setKnown] = useState<Record<number, number>>({});
  const rows = SIZES.map((size) => ({ size, count: known[size] }));
  const filled = rows.filter((r) => r.count !== undefined);
  const jumps = rows.slice(1).flatMap((r, i) => (r.count !== undefined && rows[i].count !== undefined ? [r.count - rows[i].count!] : []));

  return (
    <div className="diag-discovery" data-testid="diag-discovery">
      <div className="diag-choices" role="group" aria-label={t('geometry4.diagonals.lesson.disc.pick')}>
        {SIZES.map((size) => (
          <button key={size} type="button" className={`geo4-secondary${size === n ? ' is-current' : ''}`} aria-pressed={size === n} data-testid={`diag-n-${size}`} onClick={() => setN(size)}>
            {t('geometry4.diagonals.lesson.disc.vertices', { count: size })}
          </button>
        ))}
      </div>
      <DiagonalExplorer
        key={n}
        preset={`regular${n}` as PresetId}
        showAll
        onDiagonals={(keys, total) => {
          if (keys.length === total) setKnown((current) => (current[n] === total ? current : { ...current, [n]: total }));
        }}
      />
      <table className="diag-table" data-testid="diag-table">
        <thead>
          <tr>
            <th scope="col">{t('geometry4.diagonals.lesson.disc.colVertices')}</th>
            <th scope="col">{t('geometry4.diagonals.lesson.disc.colDiagonals')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.size} className={r.size === n ? 'is-current' : ''}>
              <td>{r.size}</td>
              <td data-testid={`diag-row-${r.size}`}>{r.count ?? '?'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="diag-message" data-testid="diag-pattern" role="status" aria-live="polite">
        {filled.length >= 4 && jumps.length >= 3
          ? t('geometry4.diagonals.lesson.disc.pattern', { jumps: jumps.join(', ') })
          : t('geometry4.diagonals.lesson.disc.keepGoing')}
      </p>
    </div>
  );
}
