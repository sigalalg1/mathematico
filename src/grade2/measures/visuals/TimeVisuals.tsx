import { useTranslation } from 'react-i18next';
import type { ClockTime } from '../../../grade1Late/clock';
import { DAY_KEYS, setKeys } from '../time';
import type { StripSet } from '../types';
import { ClockFace } from './ClockFace';

export function ClockPair({ start, end }: { start: ClockTime; end: ClockTime | null }) {
  const { t } = useTranslation();
  return (
    <div className="g2m-clock-pair" data-testid="g2-clock-pair" dir="ltr">
      <figure className="g2m-clock-figure">
        <ClockFace time={start} size={150} />
        <figcaption>{t('grade2Time.elapsed.startLabel')}</figcaption>
      </figure>
      {end && (
        <figure className="g2m-clock-figure">
          <ClockFace time={end} size={150} />
          <figcaption>{t('grade2Time.elapsed.endLabel')}</figcaption>
        </figure>
      )}
    </div>
  );
}

/** Consecutive days or months as tiles in reading order (it follows the page direction); the blank tile shows "?". */
export function Strip({ set, items, blank }: { set: StripSet; items: number[]; blank: number }) {
  const { t } = useTranslation();
  const keys = setKeys(set);
  return (
    <ol className={`g2m-strip is-${set}`} data-testid="g2-strip" data-set={set} data-blank={blank}>
      {items.map((item, position) => (
        <li key={position} className={position === blank ? 'g2m-strip-tile is-blank' : 'g2m-strip-tile'} data-key={keys[item]}>
          {position === blank ? '?' : t(`grade2Time.${set}.${keys[item]}`)}
        </li>
      ))}
    </ol>
  );
}

/** A month page: weekdays across the top (Sunday first), dates below, one date marked. */
export function CalendarGrid({ firstDay, days, mark }: { firstDay: number; days: number; mark: number }) {
  const { t } = useTranslation();
  const cells: Array<number | null> = [...Array.from({ length: firstDay }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  return (
    <table className="g2m-calendar" data-testid="g2-calendar" data-first-day={firstDay} data-mark={mark}>
      <thead>
        <tr>
          {DAY_KEYS.map((key) => (
            <th key={key} scope="col">
              {t(`grade2Time.dayShort.${key}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, w) => (
          <tr key={w}>
            {week.map((date, d) => (
              <td key={d} className={date === mark ? 'is-mark' : undefined} aria-current={date === mark ? 'date' : undefined}>
                {date}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
