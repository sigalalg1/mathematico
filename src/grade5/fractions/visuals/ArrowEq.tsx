import { renderFracText } from './renderFracText';

interface ArrowEqProps {
  left: string;
  right: string;
  op: '×' | '÷';
  factor: string;
}

/** `left = right` with a curved arrow above and below: the same factor on the numerator and on the denominator. */
export function ArrowEq({ left, right, op, factor }: ArrowEqProps) {
  const arrow = (
    <svg className="g5-arc" viewBox="0 0 120 24" aria-hidden="true" preserveAspectRatio="none">
      <path d="M4 22 C 30 -4, 90 -4, 114 20" className="g5-arc-path" />
      <path d="M108 12 L114 21 L104 22" className="g5-arc-head" />
    </svg>
  );
  const label = (
    <span className="g5-arc-label" dir="ltr">
      {op} {renderFracText(factor === '?' ? '?' : factor)}
    </span>
  );
  return (
    <div className="g5-arrow-eq" data-testid="g5-arrows" data-op={op} data-factor={factor} dir="ltr">
      <div className="g5-arrow-row is-top">
        {label}
        {arrow}
      </div>
      <div className="g5-arrow-main">
        <span>{renderFracText(left, 'lg')}</span>
        <span className="g5-arrow-equals">=</span>
        <span>{renderFracText(right, 'lg')}</span>
      </div>
      <div className="g5-arrow-row is-bottom">
        {label}
        {arrow}
      </div>
    </div>
  );
}
