import { useTranslation } from 'react-i18next';
import type { BMixedGroup, BShape, Pt } from '../types';
import { ShapeGlyph, ShapeIcon } from './Shape';

function interleave(groups: BMixedGroup[]): BShape[] {
  const left = groups.map((group) => group.count);
  const out: BShape[] = [];
  while (left.some((n) => n > 0)) {
    groups.forEach((group, g) => {
      if (left[g] > 0) {
        out.push(group.shape);
        left[g] -= 1;
      }
    });
  }
  return out;
}

function Box({ x, y, w, h, tone, title, shapes, hidden, perRow }: { x: number; y: number; w: number; h: number; tone: 'whole' | 'part'; title: string; shapes: BShape[]; hidden: boolean; perRow: number }) {
  const step = 25;
  const rowsUsed = Math.max(1, Math.ceil(shapes.length / perRow));
  return (
    <g data-box={tone} data-count={hidden ? '?' : shapes.length}>
      <text className="b1-box-title" x={x + w / 2} y={y - 6} textAnchor="middle">
        {title}
      </text>
      <rect className={`b1-mixed-box is-${tone}`} x={x} y={y} width={w} height={h} rx={10} />
      {hidden ? (
        <text className="b1-question-mark" x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central">
          ?
        </text>
      ) : (
        shapes.map((shape, i) => {
          const rowSize = Math.min(perRow, shapes.length - Math.floor(i / perRow) * perRow);
          const col = i % perRow;
          const cx = x + w / 2 + (col - (rowSize - 1) / 2) * step;
          const cy = y + h / 2 + (Math.floor(i / perRow) - (rowsUsed - 1) / 2) * step;
          return <ShapeGlyph key={i} shape={shape} x={cx} y={cy} r={10} />;
        })
      )}
    </g>
  );
}

/** Whole above, its two parts below. Shapes of one kind make one part. */
export function MixedVisual({ whole, wholeTotal, part1, part2 }: { whole: BMixedGroup[] | null; wholeTotal: number | null; part1: BMixedGroup | null; part2: BMixedGroup | null }) {
  const { t } = useTranslation();
  const groups = (group: BMixedGroup | null) => (group ? Array.from({ length: group.count }, () => group.shape) : []);
  return (
    <svg className="b1-svg" viewBox="0 0 340 250" role="img" aria-label={t('grade1Books.groups.alt.mixed')} data-testid="b1-mixed" data-total={wholeTotal ?? ''}>
      <Box x={70} y={24} w={200} h={88} tone="whole" title={t('grade1Books.groups.whole')} shapes={whole ? interleave(whole) : []} hidden={whole === null} perRow={7} />
      <Box x={8} y={148} w={158} h={88} tone="part" title={t('grade1Books.groups.part')} shapes={groups(part1)} hidden={part1 === null} perRow={5} />
      <Box x={174} y={148} w={158} h={88} tone="part" title={t('grade1Books.groups.part')} shapes={groups(part2)} hidden={part2 === null} perRow={5} />
    </svg>
  );
}

export const SCATTER_W = 340;
export const SCATTER_H = 230;

/** Scattered shapes. In select mode each shape is a big tap target that can be marked. */
export function ScatterVisual({
  points,
  target,
  selected,
  onToggle,
  locked = false,
}: {
  points: { shape: BShape; at: Pt }[];
  target: BShape | null;
  selected?: ReadonlySet<number>;
  onToggle?: (index: number) => void;
  locked?: boolean;
}) {
  const { t } = useTranslation();
  const interactive = Boolean(onToggle);
  return (
    <div className="b1-scatter" data-testid="b1-scatter" data-count={points.length}>
      {target && (
        <div className="b1-target" aria-label={t('grade1Books.groups.targetLabel')}>
          <ShapeIcon shape={target} size={36} />
          <span className="b1-target-q" aria-hidden="true">
            ?
          </span>
        </div>
      )}
      <svg className="b1-svg" viewBox={`0 0 ${SCATTER_W} ${SCATTER_H}`} role={interactive ? 'group' : 'img'} aria-label={t('grade1Books.groups.alt.scatter')}>
        <rect className="b1-field" x={2} y={2} width={SCATTER_W - 4} height={SCATTER_H - 4} rx={14} />
        {points.map((point, i) => {
          const isOn = selected?.has(i) ?? false;
          return (
            <g
              key={i}
              data-point={i}
              data-selected={isOn ? 'true' : undefined}
              className={interactive ? 'b1-point is-tappable' : 'b1-point'}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive && !locked ? 0 : undefined}
              aria-pressed={interactive ? isOn : undefined}
              aria-label={interactive ? t('grade1Books.groups.pointLabel', { n: i + 1 }) : undefined}
              onClick={interactive && !locked ? () => onToggle?.(i) : undefined}
              onKeyDown={
                interactive && !locked
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onToggle?.(i);
                      }
                    }
                  : undefined
              }
            >
              {interactive && <rect className="b1-hit" x={point.at.x - 28} y={point.at.y - 28} width={56} height={56} rx={10} />}
              <ShapeGlyph shape={point.shape} x={point.at.x} y={point.at.y} r={15} />
              {isOn && (
                <g className="b1-mark">
                  <circle cx={point.at.x} cy={point.at.y} r={23} className="b1-mark-ring" />
                  <path d={`M${point.at.x - 8} ${point.at.y} l6 7 l11 -14`} className="b1-mark-tick" />
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
