import { useTranslation } from 'react-i18next';

import { columnsOf, splitDecimal } from './columns';

interface VerticalDecProps {
  op: '+' | '−';
  top: string;
  bottom: string;
  result: string | null;
  /** The result written out, used only to size the columns while the result is still hidden. */
  resultShape: string;
  marks: string[];
}

function cells(text: string, wholeLen: number, fractionLen: number): string[] {
  const { whole, fraction } = splitDecimal(text);
  const row = [...whole.padStart(wholeLen, ' ').split(''), ...(fractionLen > 0 ? ['.'] : []), ...fraction.padEnd(fractionLen, ' ').split('')];
  return row;
}

/**
 * A column calculation with the decimal points under each other. Digits are placed from the numbers alone; a missing
 * place is left empty (the child may imagine a zero). `marks` has one entry per column, from the left (point included).
 */
export function VerticalDec({ op, top, bottom, result, resultShape, marks }: VerticalDecProps) {
  const { t } = useTranslation();
  const { wholeLen, fractionLen } = columnsOf(top, bottom, result ?? resultShape);
  const columns = wholeLen + (fractionLen > 0 ? 1 : 0) + fractionLen;
  const row = (text: string) => cells(text, wholeLen, fractionLen);
  const cell = (value: string, key: string | number, extra = '') => (
    <span key={key} className={`g5-vcell${value === '.' ? ' is-point' : ''}${extra}`}>
      {value.trim()}
    </span>
  );
  return (
    <div className="g5-vertical" dir="ltr" role="img" aria-label={t('grade5Dec.common.visual.vertical', { top, op, bottom })} data-testid="g5-vertical" style={{ gridTemplateColumns: `auto repeat(${columns}, var(--g5-vcol))` }}>
      {marks.length > 0 && (
        <>
          <span className="g5-vcell" aria-hidden="true" />
          {Array.from({ length: columns }, (_, i) => (
            <span key={`m${i}`} className="g5-vcell g5-vmark" aria-hidden="true">
              {marks[i] ?? ''}
            </span>
          ))}
        </>
      )}
      <span className="g5-vcell" aria-hidden="true" />
      {row(top).map((value, i) => cell(value, `t${i}`))}
      <span className="g5-vcell g5-vop">{op}</span>
      {row(bottom).map((value, i) => cell(value, `b${i}`, ' is-bottom'))}
      <span className="g5-vcell g5-vline" aria-hidden="true" style={{ gridColumn: `1 / span ${columns + 1}` }} />
      <span className="g5-vcell" aria-hidden="true" />
      {result === null
        ? Array.from({ length: columns }, (_, i) => cell(i === wholeLen && fractionLen > 0 ? '.' : '?', `r${i}`, ' is-blank'))
        : row(result).map((value, i) => cell(value, `r${i}`, ' is-result'))}
    </div>
  );
}
