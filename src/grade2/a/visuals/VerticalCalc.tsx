import { useTranslation } from 'react-i18next';
import { columnMarks, digitAt, digitCount, resultOf } from '../columns';
import type { G2Operator } from '../types';

interface VerticalCalcProps {
  op: G2Operator;
  top: number;
  bottom: number;
  /** Show the carry / regroup marks above the columns. */
  marks?: boolean;
  /** Result columns written so far, counted from the right (ones first). */
  filled?: number;
  /** The result column drawn as "?". */
  blank?: number | null;
  /** Moves the bottom number this many columns to the left (a wrongly lined-up layout). */
  shift?: number;
  small?: boolean;
}

/**
 * A column calculation built from the numbers alone: digits sit in place-value columns (ones on the right), the
 * operator is on the left of the bottom number and the regrouping marks come from `columnMarks`, the same function
 * the engines use to decide whether a column regroups.
 */
export function VerticalCalc({ op, top, bottom, marks = false, filled = 0, blank = null, shift = 0, small = false }: VerticalCalcProps) {
  const { t } = useTranslation();
  const result = resultOf(op, top, bottom);
  const columns = Math.max(digitCount(top), digitCount(bottom) + shift, shift === 0 ? digitCount(result) : 0);
  const markList = shift === 0 ? columnMarks(op, top, bottom) : [];
  const indices = Array.from({ length: columns }, (_, i) => columns - 1 - i); // left to right
  const showResult = shift === 0 && (filled > 0 || blank !== null);
  const digitOrEmpty = (value: number, column: number, offset = 0) => (column - offset >= 0 && column - offset < digitCount(value) ? String(digitAt(value, column - offset)) : '');

  return (
    <div
      className={`g2-vertical${small ? ' is-small' : ''}`}
      dir="ltr"
      role="img"
      aria-label={t('grade2A.common.visual.vertical', { top, op, bottom })}
      data-testid="g2-vertical"
      style={{ gridTemplateColumns: `auto repeat(${columns}, var(--g2-vcol))` }}
    >
      {marks && shift === 0 && (
        <>
          <span className="g2-vcell" aria-hidden="true" />
          {indices.map((column) => {
            const mark = markList[column];
            return (
              <span key={`m${column}`} className="g2-vcell g2-vmark-cell" data-testid={`g2-mark-${column}`} aria-hidden="true">
                {mark?.carryIn && <span className="g2-vmark">1</span>}
                {mark?.minus1 && <span className="g2-vmark">{'−1'}</span>}
                {mark?.plus10 && <span className="g2-vmark">{'+10'}</span>}
              </span>
            );
          })}
        </>
      )}
      <span className="g2-vcell" aria-hidden="true" />
      {indices.map((column) => (
        <span key={`t${column}`} className="g2-vcell g2-vdigit">
          {digitOrEmpty(top, column)}
        </span>
      ))}
      <span className="g2-vcell g2-vop" aria-hidden="true">
        {op}
      </span>
      {indices.map((column) => (
        <span key={`b${column}`} className="g2-vcell g2-vdigit">
          {digitOrEmpty(bottom, column, shift)}
        </span>
      ))}
      <span className="g2-vline" aria-hidden="true" style={{ gridColumn: `1 / span ${columns + 1}` }} />
      {showResult && (
        <>
          <span className="g2-vcell" aria-hidden="true" />
          {indices.map((column) => {
            const isBlank = column === blank;
            const isFilled = column < filled && column < digitCount(result);
            return (
              <span key={`r${column}`} className={`g2-vcell g2-vdigit g2-vresult${isBlank ? ' is-blank' : ''}`}>
                {isBlank ? '?' : isFilled ? String(digitAt(result, column)) : ''}
              </span>
            );
          })}
        </>
      )}
    </div>
  );
}
