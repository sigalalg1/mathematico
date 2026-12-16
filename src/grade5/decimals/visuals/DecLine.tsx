import { useTranslation } from 'react-i18next';
import { fmtUnits } from '../dec';
import type { LineMarker } from '../types';

interface DecLineProps {
  lo: number;
  hi: number;
  places: number;
  markers: LineMarker[];
  showEnds: boolean;
  showMid: boolean;
}

const WIDTH = 360;
const LEFT = 26;
const RIGHT = WIDTH - 26;
const Y = 58;

/** A number line of ten equal steps from `lo` to `hi`, drawn from the numbers alone. Every marker sits at its true place. */
export function DecLine({ lo, hi, places, markers, showEnds, showMid }: DecLineProps) {
  const { t } = useTranslation();
  const x = (value: number): number => LEFT + ((value - lo) / (hi - lo)) * (RIGHT - LEFT);
  const label = (value: number) => fmtUnits(value, Math.min(3, Math.max(places, 0)));
  const mid = (lo + hi) / 2;
  const midShown = showMid && Number.isInteger(mid) && mid % 10 ** (3 - places) === 0;
  return (
    <svg className="g5-line" viewBox={`0 0 ${WIDTH} 110`} role="img" aria-label={t('grade5Dec.common.visual.line', { lo: label(lo), hi: label(hi) })} data-testid="g5-line" data-lo={lo} data-hi={hi}>
      <line x1={LEFT} x2={RIGHT} y1={Y} y2={Y} className="g5-line-axis" />
      {Array.from({ length: 11 }, (_, i) => {
        const major = i === 0 || i === 10 || i === 5;
        return <line key={i} x1={x(lo + ((hi - lo) * i) / 10)} x2={x(lo + ((hi - lo) * i) / 10)} y1={Y - (major ? 11 : 7)} y2={Y + (major ? 11 : 7)} className="g5-line-tick" />;
      })}
      {showEnds && (
        <>
          <text x={LEFT} y={Y + 32} textAnchor="middle" className="g5-line-label">
            {label(lo)}
          </text>
          <text x={RIGHT} y={Y + 32} textAnchor="middle" className="g5-line-label">
            {label(hi)}
          </text>
        </>
      )}
      {midShown && (
        <text x={x(mid)} y={Y + 32} textAnchor="middle" className="g5-line-label is-mid">
          {label(mid)}
        </text>
      )}
      {markers.map((marker, i) => (
        <g key={i} data-testid="g5-line-marker" data-value={marker.value}>
          <circle cx={x(marker.value)} cy={Y} r={8} className="g5-line-dot" />
          {marker.label && (
            <text x={x(marker.value)} y={Y - 18} textAnchor="middle" className="g5-line-label is-marker">
              {marker.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
