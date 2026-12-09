import { useTranslation } from 'react-i18next';
import {
  VIEW,
  arcRadius,
  arcSpan,
  layoutLabels,
  pointOf,
  shownMarks,
  type AngleMark,
  type PolyFigure,
} from '../../signedNumbers/polygons/polyModel';
import './PolyView.css';

interface Props {
  figure: PolyFigure;
  /** Show the answer on the figure (the `?` becomes its value). */
  revealed?: boolean;
  /** Tint the inside of the outline. */
  shaded?: boolean;
  testId?: string;
  className?: string;
}

const fix = (value: number): string => value.toFixed(2);
const RAD = Math.PI / 180;

function arcPath(figure: PolyFigure, mark: AngleMark): string {
  const at = pointOf(figure, mark.at);
  const { start, span } = arcSpan(figure, mark);
  const r = arcRadius(mark.level ?? 0);
  const a = start * RAD;
  const b = (start + span) * RAD;
  const p = { x: at.x + r * Math.cos(a), y: at.y - r * Math.sin(a) };
  const q = { x: at.x + r * Math.cos(b), y: at.y - r * Math.sin(b) };
  return `M ${fix(p.x)} ${fix(p.y)} A ${r} ${r} 0 ${span > 180 ? 1 : 0} 0 ${fix(q.x)} ${fix(q.y)}`;
}

function rightPath(figure: PolyFigure, mark: AngleMark): string {
  const at = pointOf(figure, mark.at);
  const u = pointOf(figure, mark.from);
  const w = pointOf(figure, mark.to);
  const size = 13;
  const du = { x: u.x - at.x, y: u.y - at.y };
  const dw = { x: w.x - at.x, y: w.y - at.y };
  const lu = Math.hypot(du.x, du.y) || 1;
  const lw = Math.hypot(dw.x, dw.y) || 1;
  const p = { x: at.x + (du.x / lu) * size, y: at.y + (du.y / lu) * size };
  const q = { x: at.x + (dw.x / lw) * size, y: at.y + (dw.y / lw) * size };
  return `M ${fix(p.x)} ${fix(p.y)} L ${fix(p.x + q.x - at.x)} ${fix(p.y + q.y - at.y)} L ${fix(q.x)} ${fix(q.y)}`;
}

/** A triangle or quadrilateral drawn from the figure's coordinates (always left to right, whatever the page direction). */
export function PolyView({ figure, revealed = false, shaded = true, testId = 'poly-view', className }: Props) {
  const { t } = useTranslation();
  const marks = shownMarks(figure, revealed);
  const { spots } = layoutLabels(figure, revealed);
  const outline = (figure.outline ?? []).map((id) => pointOf(figure, id));
  const summaryKey = figure.summary?.includes('.') ? figure.summary : `triUnit.common.summary.${figure.summary ?? 'generic'}`;
  const holes = (figure.holes ?? []).map((ids) => ids.map((id) => pointOf(figure, id)));
  const pathOf = (loop: { x: number; y: number }[]) => `M ${loop.map((p) => `${fix(p.x)} ${fix(p.y)}`).join(' L ')} Z`;
  const spotsOf = (kind: string) => spots.filter((spot) => spot.kind === kind);

  return (
    <figure className={`pv${className ? ` ${className}` : ''}`} data-testid={testId} dir="ltr">
      <svg className="pv-svg" viewBox={`0 0 ${VIEW} ${VIEW}`} role="img" aria-label={t(summaryKey, { defaultValue: t('triUnit.common.summary.generic') })}>
        {shaded && outline.length > 2 && !figure.crossing && holes.length === 0 && <polygon className="pv-fill" points={outline.map((p) => `${fix(p.x)},${fix(p.y)}`).join(' ')} />}
        {shaded && outline.length > 2 && holes.length > 0 && <path className="pv-fill" fillRule="evenodd" d={[outline, ...holes].map(pathOf).join(' ')} data-testid="pv-holed" />}
        {outline.length > 2 && <polygon className="pv-outline" points={outline.map((p) => `${fix(p.x)},${fix(p.y)}`).join(' ')} fill="none" />}
        {holes.map((loop, index) => (
          <polygon key={`hole${index}`} className="pv-outline pv-hole" points={loop.map((p) => `${fix(p.x)},${fix(p.y)}`).join(' ')} fill="none" />
        ))}
        {(figure.segments ?? []).map((segment) => {
          const a = pointOf(figure, segment.a);
          const b = pointOf(figure, segment.b);
          return <line key={`${segment.a}${segment.b}`} className={`pv-seg${segment.dashed ? ' is-dashed' : ''}`} x1={fix(a.x)} y1={fix(a.y)} x2={fix(b.x)} y2={fix(b.y)} />;
        })}
        {(figure.sides ?? []).map((side) => {
          if (!side.ticks) return null;
          const a = pointOf(figure, side.a);
          const b = pointOf(figure, side.b);
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
          const normal = { x: -along.y, y: along.x };
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          return (
            <g key={`${side.a}${side.b}`} className="pv-ticks" data-testid={`pv-ticks-${side.a}${side.b}`}>
              {Array.from({ length: side.ticks }, (_, index) => {
                const shift = (index - (side.ticks! - 1) / 2) * 6;
                const cx = mid.x + along.x * shift;
                const cy = mid.y + along.y * shift;
                return <line key={index} x1={fix(cx - normal.x * 6)} y1={fix(cy - normal.y * 6)} x2={fix(cx + normal.x * 6)} y2={fix(cy + normal.y * 6)} />;
              })}
            </g>
          );
        })}
        {marks.map((mark, index) => {
          const tone = mark.tone ?? (figure.reveal?.includes(mark) ? 'accent' : 'main');
          const at = pointOf(figure, mark.at);
          const { start, span } = arcSpan(figure, mark);
          const r = arcRadius(mark.level ?? 0);
          return (
            <g key={`${mark.at}${mark.from}${mark.to}${index}`} className={`pv-arc pv-${tone}`} data-testid={`pv-arc-${mark.at}`}>
              {mark.fill && !mark.right && <path className="pv-wedge" d={`M ${fix(at.x)} ${fix(at.y)} L ${fix(at.x + r * Math.cos(start * RAD))} ${fix(at.y - r * Math.sin(start * RAD))} ${arcPath(figure, mark).replace(/^M [^A]*/, '')} Z`} />}
              <path className="pv-arcline" fill="none" d={mark.right ? rightPath(figure, mark) : arcPath(figure, mark)} />
              {!mark.right &&
                mark.ticks &&
                Array.from({ length: mark.ticks }, (_, tick) => {
                  const mid = (start + span / 2 + (tick - (mark.ticks! - 1) / 2) * 7) * RAD;
                  return (
                    <line
                      key={tick}
                      className="pv-tick"
                      x1={fix(at.x + (r - 5) * Math.cos(mid))}
                      y1={fix(at.y - (r - 5) * Math.sin(mid))}
                      x2={fix(at.x + (r + 5) * Math.cos(mid))}
                      y2={fix(at.y - (r + 5) * Math.sin(mid))}
                    />
                  );
                })}
            </g>
          );
        })}
        {figure.points.map((p) => (
          <circle key={p.id} className="pv-dot" cx={fix(p.x)} cy={fix(p.y)} r={2.8} />
        ))}
        {spotsOf('vertex').map((spot) => (
          <text key={`v${spot.index}`} className="pv-name" x={fix(spot.x)} y={fix(spot.y)} textAnchor="middle" dominantBaseline="central">
            {spot.text}
          </text>
        ))}
        {spotsOf('angle').map((spot) => {
          const mark = marks[spot.index];
          const tone = mark.tone ?? (figure.reveal?.includes(mark) ? 'accent' : 'main');
          return (
            <text key={`a${spot.index}`} className={`pv-label pv-${tone}`} x={fix(spot.x)} y={fix(spot.y)} textAnchor="middle" dominantBaseline="central" data-testid="pv-label">
              {spot.text}
            </text>
          );
        })}
        {spotsOf('side').map((spot) => (
          <text key={`s${spot.index}`} className={`pv-label pv-side pv-${figure.sides![spot.index].tone ?? 'alt'}`} x={fix(spot.x)} y={fix(spot.y)} textAnchor="middle" dominantBaseline="central" data-testid="pv-side-label">
            {spot.text}
          </text>
        ))}
      </svg>
      {figure.notToScale && (
        <figcaption className="pv-note" data-testid="pv-not-to-scale">
          {t('triUnit.common.notToScale')}
        </figcaption>
      )}
    </figure>
  );
}
