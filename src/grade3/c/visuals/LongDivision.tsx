import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DIVIDE } from '../common';
import type { LongDivStep } from '../types';

interface LongDivisionProps {
  divisor: number;
  dividend: number;
  steps: LongDivStep[];
  mode: 'frame' | 'input' | 'solved';
  /** Box number `index` (reading order: quotient digit, product, difference for each step), spanning `digits` columns. */
  renderInput?: (index: number, kind: 'q' | 'p' | 'r', step: number, digits: number) => ReactNode;
}

const digitsOf = (n: number) => String(n).length;

/**
 * The long-division layout on a grid: the divisor, the bracket and one column
 * per dividend digit. Each step writes its quotient digit over the last digit
 * it used, its product underneath (right-aligned to that digit) and the
 * difference below, with the next digit brought down beside it.
 */
export function LongDivision({ divisor, dividend, steps, mode, renderInput }: LongDivisionProps) {
  const { t } = useTranslation();
  const digits = String(dividend).split('');
  const column = (col: number) => col + 3;
  const cells: ReactNode[] = [];
  const show = (value: number, index: number, kind: 'q' | 'p' | 'r', step: number, span: number): ReactNode => (mode === 'input' && renderInput ? renderInput(index, kind, step, span) : mode === 'solved' ? <span className="g3c-ld-num">{value}</span> : null);

  // Row 1: the quotient, digit by digit above the dividend.
  steps.forEach((step, i) => {
    cells.push(
      <div key={`q${i}`} className="g3c-ld-cell is-quotient" style={{ gridRow: 1, gridColumn: column(step.endCol) }}>
        {show(step.quotientDigit, i * 3, 'q', i, 1)}
      </div>,
    );
  });
  // Row 2: the divisor, the bracket and the dividend.
  cells.push(
    <div key="divisor" className="g3c-ld-cell is-divisor" style={{ gridRow: 2, gridColumn: 1 }}>
      {divisor}
    </div>,
    <div key="bracket" className="g3c-ld-cell is-bracket" style={{ gridRow: 2, gridColumn: 2 }} aria-hidden="true">
      )
    </div>,
  );
  digits.forEach((digit, col) =>
    cells.push(
      <div key={`d${col}`} className="g3c-ld-cell is-digit" style={{ gridRow: 2, gridColumn: column(col) }}>
        {digit}
      </div>,
    ),
  );
  // Then a product row and a difference row for every step.
  steps.forEach((step, i) => {
    const span = digitsOf(step.product);
    const productRow = 3 + i * 2;
    cells.push(
      <div key={`p${i}`} className="g3c-ld-cell is-product" style={{ gridRow: productRow, gridColumn: `${column(step.endCol - span + 1)} / span ${span}` }}>
        {show(step.product, i * 3 + 1, 'p', i, span)}
      </div>,
      <div key={`r${i}`} className="g3c-ld-cell is-difference" style={{ gridRow: productRow + 1, gridColumn: column(step.endCol) }}>
        {show(step.remainder, i * 3 + 2, 'r', i, 1)}
      </div>,
    );
    if (i < steps.length - 1) {
      cells.push(
        <div key={`b${i}`} className="g3c-ld-cell is-bring" style={{ gridRow: productRow + 1, gridColumn: column(step.endCol + 1) }}>
          {digits[step.endCol + 1]}
        </div>,
      );
    }
  });

  return (
    <div
      className="g3c-longdiv"
      dir="ltr"
      role="group"
      aria-label={t('grade3Division.visual.longdiv', { dividend, divisor, sign: DIVIDE })}
      data-testid="g3c-longdiv"
      data-dividend={dividend}
      data-divisor={divisor}
      style={{ gridTemplateColumns: `44px 22px repeat(${digits.length}, var(--g3c-ld-col))` }}
    >
      {cells}
    </div>
  );
}
