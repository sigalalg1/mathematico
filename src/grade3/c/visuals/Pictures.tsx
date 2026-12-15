import { useTranslation } from 'react-i18next';
import { formatClockTime, type ClockTime } from '../../../grade1Late/clock';
import { LETTERS, LETTER_VALUES } from '../gematria';
import { TIMES } from '../common';
import type { ScheduleRow } from '../types';
import { ClockFace } from './ClockFace';
import { splitWidths } from './layout';

/*
 * Pictures for part C. Every picture is drawn from the numbers of the
 * question payload (never from the answer text), so what is drawn can never
 * disagree with what is asked. Numbers are always drawn left to right.
 */

interface AreaProps {
  a: number;
  parts: [number, number];
  inside: 'factors' | 'products' | 'none';
  blank: null | 'p1' | 'p2' | 'b2' | 'b';
  bigFirst: boolean;
}

/** The area model: a rectangle `a` tall and `b1 + b2` wide, cut into two rectangles. */
export function AreaModel({ a, parts, inside, blank, bigFirst }: AreaProps) {
  const { t } = useTranslation();
  const left = 40;
  const width = 280;
  const top = 58;
  const height = 40 + a * 11;
  const [w1, w2] = splitWidths(parts, width);
  const b = parts[0] + parts[1];
  const label = (part: 0 | 1): string => (part === 1 && blank === 'b2' ? '?' : String(parts[part]));
  const insideText = (part: 0 | 1): string => {
    if (inside === 'none') return '';
    if (inside === 'products') return blank === (part === 0 ? 'p1' : 'p2') ? '?' : String(a * parts[part]);
    const factor = label(part);
    return bigFirst ? `${factor} ${TIMES} ${a}` : `${a} ${TIMES} ${factor}`;
  };
  const centers = [left + w1 / 2, left + w1 + w2 / 2];
  const midY = top + height / 2;
  return (
    <svg className="g3c-svg" viewBox={`0 0 ${left + width + 10} ${top + height + 8}`} width={left + width + 10} height={top + height + 8} direction="ltr" role="img" aria-label={t('grade3Distributive.visual.area', { a, b1: parts[0], b2: parts[1] })} data-testid="g3c-area" data-a={a} data-b1={parts[0]} data-b2={parts[1]}>
      <line className="g3c-brace" x1={left} y1={26} x2={left + width} y2={26} />
      <text className="g3c-dim" x={left + width / 2} y={17} textAnchor="middle">
        {blank === 'b' ? '?' : b}
      </text>
      {([0, 1] as const).map((part) => (
        <g key={part}>
          <line className="g3c-brace is-part" x1={part === 0 ? left : left + w1} y1={50} x2={part === 0 ? left + w1 : left + width} y2={50} />
          <text className="g3c-dim is-part" x={centers[part]} y={44} textAnchor="middle">
            {label(part)}
          </text>
        </g>
      ))}
      <line className="g3c-brace" x1={28} y1={top} x2={28} y2={top + height} />
      <text className="g3c-dim" x={12} y={midY} textAnchor="middle" dominantBaseline="central">
        {a}
      </text>
      <rect className="g3c-area-p1" x={left} y={top} width={w1} height={height} rx={6} />
      <rect className="g3c-area-p2" x={left + w1} y={top} width={w2} height={height} rx={6} />
      {([0, 1] as const).map((part) => (
        <text key={part} className={`g3c-area-text${insideText(part) === '?' ? ' is-unknown' : ''}`} x={centers[part]} y={midY} textAnchor="middle" dominantBaseline="central" data-part={part}>
          {insideText(part)}
        </text>
      ))}
    </svg>
  );
}

/** A bar for a dividend split into two parts that are each easy to divide. */
export function BarSplit({ total, parts }: { total: number; parts: [number, number] }) {
  const { t } = useTranslation();
  const left = 6;
  const width = 300;
  const [w1, w2] = splitWidths(parts, width, 70);
  return (
    <svg className="g3c-svg" viewBox="0 0 312 86" width={312} height={86} direction="ltr" role="img" aria-label={t('grade3Division.visual.bar', { total, part1: parts[0], part2: parts[1] })} data-testid="g3c-bar" data-total={total} data-p1={parts[0]} data-p2={parts[1]}>
      <line className="g3c-brace" x1={left} y1={26} x2={left + width} y2={26} />
      <text className="g3c-dim" x={left + width / 2} y={17} textAnchor="middle">
        {total}
      </text>
      <rect className="g3c-area-p1" x={left} y={36} width={w1} height={44} rx={6} />
      <rect className="g3c-area-p2" x={left + w1} y={36} width={w2} height={44} rx={6} />
      <text className="g3c-area-text" x={left + w1 / 2} y={58} textAnchor="middle" dominantBaseline="central">
        {parts[0]}
      </text>
      <text className="g3c-area-text" x={left + w1 + w2 / 2} y={58} textAnchor="middle" dominantBaseline="central">
        {parts[1]}
      </text>
    </svg>
  );
}

export function Letters({ text }: { text: string }) {
  return (
    <div className="g3c-letters" lang="he" dir="rtl" data-testid="g3c-letters">
      {text}
    </div>
  );
}

/** The letter-value table for the letters `from` up to `to`; read right to left, as the alphabet is. */
export function LetterTable({ from, to }: { from: number; to: number }) {
  return (
    <ol className="g3c-lettertable" lang="he" dir="rtl" data-testid="g3c-lettertable" start={from + 1}>
      {LETTERS.slice(from, to).map((letter, offset) => (
        <li key={letter} className="g3c-lettertable-cell" data-letter={letter}>
          <span className="g3c-lettertable-letter">{letter}</span>
          <span className="g3c-lettertable-value" dir="ltr">
            {LETTER_VALUES[from + offset]}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function ClockPair({ start, end }: { start: ClockTime; end: ClockTime | null }) {
  const { t } = useTranslation();
  return (
    <div className="g3c-clock-pair" data-testid="g3-clock-pair" dir="ltr">
      <figure className="g3c-clock-figure">
        <ClockFace time={start} size={150} />
        <figcaption>{t('grade3Time.elapsed.startLabel')}</figcaption>
      </figure>
      {end && (
        <figure className="g3c-clock-figure">
          <ClockFace time={end} size={150} />
          <figcaption>{t('grade3Time.elapsed.endLabel')}</figcaption>
        </figure>
      )}
    </div>
  );
}

/** A little timetable: activity, start, minutes, end ("?" for the end the child works out). */
export function Schedule({ rows }: { rows: ScheduleRow[] }) {
  const { t } = useTranslation();
  const dash = '–';
  return (
    <table className="g3c-schedule" data-testid="g3c-schedule">
      <thead>
        <tr>
          <th scope="col">{t('grade3Time.schedule.activity')}</th>
          <th scope="col">{t('grade3Time.schedule.start')}</th>
          <th scope="col">{t('grade3Time.schedule.length')}</th>
          <th scope="col">{t('grade3Time.schedule.end')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} data-asked={row.asked}>
            <th scope="row">{t(`grade3Time.schedule.items.${row.key}`)}</th>
            <td dir="ltr">{row.start ? formatClockTime(row.start) : dash}</td>
            <td dir="ltr">{t('grade3Time.schedule.minutes', { count: row.minutes })}</td>
            <td dir="ltr" className={row.asked ? 'is-asked' : undefined}>
              {row.asked ? '?' : dash}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
