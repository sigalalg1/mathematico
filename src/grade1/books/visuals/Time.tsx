import { useTranslation } from 'react-i18next';
import { handAngles, numeralPosition, polar } from '../../../grade1Late/clock';
import { ClockFace } from '../../../grade1Late/visuals/ClockFace';
import type { BShape, BTableRow } from '../types';
import { ShapeGlyph } from './Shape';

const CENTER = { x: 100, y: 100 };

/**
 * A clock whose numbers are tap targets. `ask: 'hour'` hides the short hand until a number is chosen; `ask: 'minute'`
 * draws the short hand and hides the long one. The chosen number draws the hand that was asked for.
 */
export function ClockSetVisual({
  ask,
  hour,
  minute,
  chosen,
  locked,
  onTap,
}: {
  ask: 'hour' | 'minute';
  hour: number;
  minute: number;
  chosen: number | null;
  locked: boolean;
  onTap: (n: number) => void;
}) {
  const { t } = useTranslation();
  const given = handAngles({ hour, minute });
  const hourAngle = ask === 'hour' ? (chosen === null ? null : (chosen % 12) * 30) : given.hour;
  const minuteAngle = ask === 'hour' ? 0 : chosen === null ? null : (chosen % 12) * 30;
  const tip = (angle: number | null, radius: number) => (angle === null ? null : polar(CENTER, radius, angle));
  const hourTip = tip(hourAngle, 46);
  const minuteTip = tip(minuteAngle, 72);
  return (
    <svg className="b1-clock-svg" viewBox="0 0 200 200" role="group" aria-label={t('grade1Books.time.alt.clockSet')} data-testid="b1-clockset" data-ask={ask}>
      <circle className="g1-clock-face" cx={100} cy={100} r={96} />
      {Array.from({ length: 60 }, (_, tick) => {
        const major = tick % 5 === 0;
        const outer = polar(CENTER, 91, tick * 6);
        const inner = polar(CENTER, major ? 83 : 87, tick * 6);
        return <line key={tick} className={major ? 'g1-clock-tick is-major' : 'g1-clock-tick'} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} />;
      })}
      {hourTip && <line className="g1-clock-hand is-hour" data-testid="b1-hour-hand" x1={100} y1={100} x2={hourTip.x} y2={hourTip.y} />}
      {minuteTip && <line className="g1-clock-hand is-minute" data-testid="b1-minute-hand" x1={100} y1={100} x2={minuteTip.x} y2={minuteTip.y} />}
      <circle className="g1-clock-pin" cx={100} cy={100} r={6} />
      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
        const at = numeralPosition(CENTER, 68, n);
        return (
          <g
            key={n}
            className={`b1-clock-key${chosen === n ? ' is-chosen' : ''}`}
            role="button"
            tabIndex={locked ? undefined : 0}
            aria-label={t('grade1Books.time.numberLabel', { n })}
            data-testid={`b1-clock-${n}`}
            onClick={locked ? undefined : () => onTap(n)}
            onKeyDown={
              locked
                ? undefined
                : (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onTap(n);
                    }
                  }
            }
          >
            <circle className="b1-clock-key-bg" cx={at.x} cy={at.y} r={17} />
            <text className="g1-clock-numeral" x={at.x} y={at.y} fontSize={20} textAnchor="middle" dominantBaseline="central">
              {n}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Two clocks side by side with a short caption under each. */
export function ClockPairVisual({ first, second, labelled }: { first: number; second: number; labelled: 'duration' | 'event' }) {
  const { t } = useTranslation();
  return (
    <div className="b1-clock-pair" data-testid="b1-clockpair" data-first={first} data-second={second}>
      <figure className="b1-clock-fig">
        <ClockFace time={{ hour: first, minute: 0 }} size={140} compact />
        <figcaption>{t(`grade1Books.time.pair.${labelled}.first`)}</figcaption>
      </figure>
      <figure className="b1-clock-fig">
        <ClockFace time={{ hour: second, minute: 0 }} size={140} compact />
        <figcaption>{t(`grade1Books.time.pair.${labelled}.second`)}</figcaption>
      </figure>
    </div>
  );
}

/** The week as seven tiles, Sunday first (right to left on the page). The given day is marked. */
export function WeekVisual({ highlight }: { highlight: number | null }) {
  const { t } = useTranslation();
  return (
    <ol className="b1-week" data-testid="b1-week" aria-label={t('grade1Books.time.alt.week')}>
      {Array.from({ length: 7 }, (_, d) => (
        <li key={d} className={`b1-week-day${highlight === d ? ' is-marked' : ''}`} data-day={d}>
          {t(`grade1Books.words.dl${d}`)}
        </li>
      ))}
    </ol>
  );
}

function Tally({ count }: { count: number }) {
  const groups = Math.ceil(count / 5);
  const width = groups * 34;
  return (
    <svg className="b1-tally" viewBox={`0 0 ${Math.max(width, 34)} 28`} width={Math.max(width, 34) * 1.1} height={31} aria-hidden="true" focusable="false">
      {Array.from({ length: groups }, (_, g) => {
        const inGroup = Math.min(5, count - g * 5);
        const x0 = g * 34 + 3;
        return (
          <g key={g}>
            {Array.from({ length: Math.min(inGroup, 4) }, (_, k) => (
              <line key={k} x1={x0 + k * 6} x2={x0 + k * 6} y1={3} y2={25} />
            ))}
            {inGroup === 5 && <line x1={x0 - 2} x2={x0 + 25} y1={22} y2={6} />}
          </g>
        );
      })}
    </svg>
  );
}

function RowShape({ shape }: { shape: BShape }) {
  return (
    <svg viewBox="-20 -20 40 40" width={36} height={36} aria-hidden="true" focusable="false">
      <ShapeGlyph shape={shape} r={15} />
    </svg>
  );
}

/** A small table: one row per kind of shape, with a number or tally marks. The marked row has a thick frame and an arrow. */
export function TableVisual({ rows, show, focus }: { rows: BTableRow[]; show: 'number' | 'tally'; focus: number | null }) {
  const { t } = useTranslation();
  return (
    <table className="b1-table" data-testid="b1-table">
      <caption className="b1-sr">{t('grade1Books.time.alt.table')}</caption>
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.shape} className={focus === i ? 'is-marked' : undefined} data-row={i} data-count={row.count}>
            <th scope="row">
              {focus === i && (
                <span className="b1-row-pointer" aria-hidden="true">
                  ◀
                </span>
              )}
              <RowShape shape={row.shape} />
            </th>
            <td dir="ltr">{show === 'number' ? <span className="b1-table-number">{row.count}</span> : <Tally count={row.count} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
