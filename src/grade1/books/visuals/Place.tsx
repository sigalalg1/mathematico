import { useTranslation } from 'react-i18next';
import type { BDirection, BGridStep, BShape, Pt } from '../types';
import { ShapeGlyph } from './Shape';

/** A ball and a box: above, below or beside. */
export function PlaceBoxVisual({ where, side }: { where: 'above' | 'below' | 'beside'; side: 'left' | 'right' }) {
  const { t } = useTranslation();
  const ball = where === 'above' ? { x: 150, y: 38 } : where === 'below' ? { x: 150, y: 172 } : { x: side === 'left' ? 58 : 242, y: 105 };
  return (
    <svg className="b1-svg b1-svg-place" viewBox="0 0 300 210" role="img" aria-label={t('grade1Books.place.alt.ball')} data-testid="b1-placebox" data-where={where}>
      <rect className="b1-box" x={105} y={70} width={90} height={70} rx={8} />
      <line className="b1-box-line" x1={105} x2={195} y1={92} y2={92} />
      <circle className="b1-ball" cx={ball.x} cy={ball.y} r={22} />
      <path className="b1-ball-line" d={`M${ball.x - 22} ${ball.y} Q${ball.x} ${ball.y - 14} ${ball.x + 22} ${ball.y}`} />
    </svg>
  );
}

function Ring({ x, y, r, label }: { x: number; y: number; r: number; label?: string }) {
  return (
    <g>
      <circle className="b1-focus-ring" cx={x} cy={y} r={r} />
      {label && (
        <text className="b1-focus-label" x={x} y={y - r - 6} textAnchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

/** Shapes on shelves (rows x columns). The marked shape has a dashed ring. */
export function ShelfVisual({ cols, rows, cells, focus }: { cols: number; rows: number; cells: (BShape | null)[]; focus: number | null }) {
  const { t } = useTranslation();
  const cw = 86;
  const ch = 66;
  return (
    <svg className="b1-svg" viewBox={`0 0 ${cols * cw + 8} ${rows * ch + 8}`} role="img" aria-label={t('grade1Books.place.alt.shelf')} data-testid="b1-shelf">
      {Array.from({ length: rows }, (_, r) => (
        <line key={`l${r}`} className="b1-shelf-line" x1={4} x2={cols * cw + 4} y1={4 + (r + 1) * ch} y2={4 + (r + 1) * ch} />
      ))}
      <rect className="b1-shelf-frame" x={4} y={4} width={cols * cw} height={rows * ch} rx={6} />
      {cells.map((shape, i) => {
        if (!shape) return null;
        const x = 4 + (i % cols) * cw + cw / 2;
        const y = 4 + Math.floor(i / cols) * ch + ch / 2 - 2;
        return (
          <g key={i} data-cell={i}>
            <ShapeGlyph shape={shape} x={x} y={y} r={16} />
            {focus === i && <Ring x={x} y={y} r={26} />}
          </g>
        );
      })}
    </svg>
  );
}

/** A row of shapes; the marked ones have a ring (and the numbers 1 and 2 when two are marked). */
export function RowVisual({ items, focus, second }: { items: BShape[]; focus: number | null; second: number | null }) {
  const { t } = useTranslation();
  const gap = 62;
  const width = items.length * gap + 16;
  return (
    <svg className="b1-svg" viewBox={`0 0 ${width} 100`} role="img" aria-label={t('grade1Books.place.alt.row')} data-testid="b1-row">
      <line className="b1-shelf-line" x1={4} x2={width - 4} y1={80} y2={80} />
      {items.map((shape, i) => {
        const x = 8 + i * gap + gap / 2;
        return (
          <g key={i} data-slot={i}>
            <ShapeGlyph shape={shape} x={x} y={52} r={17} />
            {focus === i && <Ring x={x} y={52} r={27} label={second !== null ? '1' : undefined} />}
            {second === i && <Ring x={x} y={52} r={27} label="2" />}
          </g>
        );
      })}
    </svg>
  );
}

/** A flag and shapes scattered around it (or in a line): which is nearest, which is farthest. */
export function NearFarVisual({ refPoint, items }: { refPoint: Pt; items: { shape: BShape; at: Pt }[] }) {
  const { t } = useTranslation();
  return (
    <svg className="b1-svg" viewBox="0 0 340 200" role="img" aria-label={t('grade1Books.place.alt.nearFar')} data-testid="b1-nearfar">
      <rect className="b1-field" x={2} y={2} width={336} height={196} rx={14} />
      <g data-ref="true">
        <line className="b1-flag-pole" x1={refPoint.x} x2={refPoint.x} y1={refPoint.y - 24} y2={refPoint.y + 18} />
        <polygon className="b1-flag" points={`${refPoint.x},${refPoint.y - 24} ${refPoint.x + 26},${refPoint.y - 15} ${refPoint.x},${refPoint.y - 6}`} />
      </g>
      {items.map((item) => (
        <g key={item.shape} data-shape={item.shape}>
          <ShapeGlyph shape={item.shape} x={item.at.x} y={item.at.y} r={15} />
        </g>
      ))}
    </svg>
  );
}

const ARROW_ROT: Record<BDirection, number> = { up: 0, right: 90, down: 180, left: 270 };

export function Arrow({ dir, size = 30 }: { dir: BDirection; size?: number }) {
  return (
    <svg className="b1-arrow" viewBox="-16 -16 32 32" width={size} height={size} aria-hidden="true" focusable="false" data-dir={dir}>
      <g transform={`rotate(${ARROW_ROT[dir]})`}>
        <path d="M0 -13 L11 -1 L4 -1 L4 12 L-4 12 L-4 -1 L-11 -1 Z" />
      </g>
    </svg>
  );
}

/** A grid with a start square and shapes; the steps are drawn as rows of arrows. */
export function GridPathVisual({
  cols,
  rows,
  start,
  items,
  steps,
}: {
  cols: number;
  rows: number;
  start: { c: number; r: number };
  items: { shape: BShape; c: number; r: number }[];
  steps: BGridStep[];
}) {
  const { t } = useTranslation();
  const cs = Math.min(64, 300 / cols);
  return (
    <div className="b1-gridpath" data-testid="b1-gridpath">
      <ol className="b1-steps" aria-label={t('grade1Books.place.alt.steps')}>
        {steps.map((step, i) => (
          <li key={i} className="b1-step" data-dir={step.dir} data-n={step.n} aria-label={t('grade1Books.place.stepLabel', { dir: t(`grade1Books.dir.${step.dir}`), n: step.n })}>
            <span className="b1-step-n" aria-hidden="true">
              {i + 1}
            </span>
            {Array.from({ length: step.n }, (_, k) => (
              <Arrow key={k} dir={step.dir} />
            ))}
          </li>
        ))}
      </ol>
      <svg className="b1-svg b1-svg-grid" viewBox={`0 0 ${cols * cs + 4} ${rows * cs + 4}`} role="img" aria-label={t('grade1Books.place.alt.grid')}>
        {Array.from({ length: rows * cols }, (_, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          const isStart = c === start.c && r === start.r;
          return <rect key={i} className={isStart ? 'b1-cell is-start' : 'b1-cell'} x={2 + c * cs} y={2 + r * cs} width={cs} height={cs} />;
        })}
        <text className="b1-start-label" x={2 + start.c * cs + cs / 2} y={2 + start.r * cs + cs / 2} textAnchor="middle" dominantBaseline="central">
          {t('grade1Books.words.start')}
        </text>
        {items.map((item) => (
          <ShapeGlyph key={item.shape} shape={item.shape} x={2 + item.c * cs + cs / 2} y={2 + item.r * cs + cs / 2} r={cs * 0.3} />
        ))}
      </svg>
    </div>
  );
}
