import { useTranslation } from 'react-i18next';
import type { BarSpec, LengthUnit } from '../types';

/** Bars for comparing lengths. With `cells` every centimetre is one square, so a difference can be counted. */
export function LengthBars({ bars, cells }: { bars: BarSpec[]; cells: boolean }) {
  const { t } = useTranslation();
  const scale = Math.max(16, ...bars.map((bar) => bar.length));
  return (
    <div className="g2m-bars" data-testid="g2-bars" dir="ltr">
      {bars.map((bar) => (
        <div key={bar.key} className="g2m-bar-row" data-key={bar.key} data-length={bar.length}>
          <span className="g2m-bar-name">
            {t(`grade2Length.items.${bar.key}`)}
          </span>
          {cells ? (
            <div className="g2m-bar-cells" style={{ gridTemplateColumns: `repeat(${scale}, 1fr)` }}>
              {Array.from({ length: bar.length }, (_, i) => (
                <span key={i} className="g2m-cell" />
              ))}
            </div>
          ) : (
            <div className="g2m-bar-track">
              <div className="g2m-bar-fill" style={{ width: `${(bar.length / scale) * 100}%` }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const RULER_LEFT = 22;
const RULER_WIDTH = 330;

/** A ruler that starts at 0, with the object lying along it from 0. Everything comes from `length`, `max` and `labelEvery`. */
export function Ruler({ length, max, labelEvery }: { length: number; max: number; labelEvery: number }) {
  const { t } = useTranslation();
  const unit = RULER_WIDTH / max;
  const xOf = (cm: number) => RULER_LEFT + cm * unit;
  const endX = xOf(length);
  return (
    <svg className="g2m-ruler" viewBox="0 0 380 104" role="img" aria-label={t('grade2Length.ruler.alt')} data-length={length} data-max={max} direction="ltr">
      <rect className="g2m-ruler-object" data-testid="g2-ruler-object" x={xOf(0)} y={8} width={endX - xOf(0)} height={24} rx={6} />
      <line className="g2m-ruler-guide" x1={endX} y1={32} x2={endX} y2={52} />
      <rect className="g2m-ruler-body" x={RULER_LEFT - 8} y={50} width={RULER_WIDTH + 16} height={46} rx={6} />
      {Array.from({ length: max + 1 }, (_, cm) => {
        const major = cm % labelEvery === 0;
        return (
          <g key={cm}>
            <line className={major ? 'g2m-ruler-tick is-major' : 'g2m-ruler-tick'} x1={xOf(cm)} y1={50} x2={xOf(cm)} y2={major ? 70 : 62} />
            {major && (
              <text className="g2m-ruler-num" x={xOf(cm)} y={86} textAnchor="middle">
                {cm}
              </text>
            )}
          </g>
        );
      })}
      <text className="g2m-ruler-unit" x={RULER_LEFT + RULER_WIDTH + 6} y={44} textAnchor="end">
        {t('grade2Length.unitShort.cm')}
      </text>
    </svg>
  );
}

interface SegmentsProps {
  total: number;
  parts: [number, number];
  unknown: 'total' | 0 | 1;
  unit: LengthUnit;
}

/** A bar split into two parts; the number marked "?" is the one the question asks for. */
export function Segments({ total, parts, unknown, unit }: SegmentsProps) {
  const { t } = useTranslation();
  const unitWord = t(`grade2Length.unitShort.${unit}`);
  const label = (value: number, hidden: boolean) => (hidden ? '?' : `${value} ${unitWord}`);
  return (
    <div className="g2m-segments" data-testid="g2-segments" data-total={total} dir="ltr">
      <div className="g2m-seg-total">{label(total, unknown === 'total')}</div>
      <div className="g2m-seg-brace" aria-hidden="true" />
      <div className="g2m-seg-bar">
        {parts.map((part, i) => (
          <div key={i} className={`g2m-seg-part is-${i === 0 ? 'a' : 'b'}`} style={{ flexGrow: part }} data-value={part}>
            {label(part, unknown === i)}
          </div>
        ))}
      </div>
    </div>
  );
}
