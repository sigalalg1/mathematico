import { useTranslation } from 'react-i18next';
import { fmt } from '../common';

interface NumberLineProps {
  lo: number;
  hi: number;
  marker: number | null;
  /** The marker's label: nothing, its value, or a question mark. */
  label: 'none' | 'value' | 'question';
  /** Write the numbers at both ends. */
  ends: boolean;
}

/**
 * A number line of ten equal steps from `lo` to `hi`, drawn from the numbers alone. The marker sits at its true
 * place on the line (also when it is between two ticks, as when rounding).
 */
export function NumberLine({ lo, hi, marker, label, ends }: NumberLineProps) {
  const { t } = useTranslation();
  const width = 360;
  const left = 24;
  const right = width - 24;
  const y = 52;
  const x = (value: number): number => left + ((value - lo) / (hi - lo)) * (right - left);
  const mid = (lo + hi) / 2;
  const showMid = Number.isInteger(mid) && label === 'value' && marker !== null && marker !== lo && marker !== hi;
  return (
    <svg className="g3-line" viewBox={`0 0 ${width} 96`} role="img" aria-label={t('grade3A.common.visual.line', { lo: fmt(lo), hi: fmt(hi) })} data-testid="g3-line" data-lo={lo} data-hi={hi} data-marker={marker ?? ''}>
      <line x1={left} x2={right} y1={y} y2={y} className="g3-line-axis" />
      {Array.from({ length: 11 }, (_, i) => {
        const value = lo + ((hi - lo) * i) / 10;
        const major = i === 0 || i === 10 || i === 5;
        return <line key={i} x1={x(value)} x2={x(value)} y1={y - (major ? 10 : 6)} y2={y + (major ? 10 : 6)} className="g3-line-tick" />;
      })}
      {ends && (
        <>
          <text x={left} y={y + 30} textAnchor="middle" className="g3-line-label">
            {fmt(lo)}
          </text>
          <text x={right} y={y + 30} textAnchor="middle" className="g3-line-label">
            {fmt(hi)}
          </text>
        </>
      )}
      {showMid && (
        <text x={x(mid)} y={y + 30} textAnchor="middle" className="g3-line-label is-mid">
          {fmt(mid)}
        </text>
      )}
      {marker !== null && (
        <g data-testid="g3-line-marker">
          <circle cx={x(marker)} cy={y} r={8} className="g3-line-dot" />
          {label !== 'none' && (
            <text x={x(marker)} y={y - 18} textAnchor="middle" className="g3-line-label is-marker">
              {label === 'question' ? '?' : fmt(marker)}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}
