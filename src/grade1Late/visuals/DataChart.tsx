import { useTranslation } from 'react-i18next';
import type { G1DataRow, G1DataShape } from '../types';

const CELL = 26;

function Shape({ shape, x, y, className }: { shape: G1DataShape; x: number; y: number; className: string }) {
  const mid = CELL / 2;
  if (shape === 'circle') return <circle className={className} cx={x + mid} cy={y + mid} r={9} />;
  if (shape === 'square') return <rect className={className} x={x + 4} y={y + 4} width={CELL - 8} height={CELL - 8} rx={2} />;
  if (shape === 'triangle') return <polygon className={className} points={`${x + mid},${y + 3} ${x + CELL - 3},${y + CELL - 4} ${x + 3},${y + CELL - 4}`} />;
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? 11 : 5;
    const angle = (i * 36 * Math.PI) / 180;
    return `${x + mid + radius * Math.sin(angle)},${y + mid - radius * Math.cos(angle)}`;
  }).join(' ');
  return <polygon className={className} points={points} />;
}

function IconsRow({ row, tone }: { row: G1DataRow; tone: number }) {
  return (
    <svg className="g1-data-svg" viewBox={`0 0 ${CELL * 10} ${CELL}`} width={CELL * 10} height={CELL} aria-hidden="true">
      {Array.from({ length: row.count }, (_, i) => (
        <Shape key={i} shape={row.shape} x={i * CELL} y={0} className={`g1-shape g1-shape-${tone}`} />
      ))}
    </svg>
  );
}

const TALLY_STEP = 7;
const TALLY_GROUP = 5 * TALLY_STEP + 10;

/** Tally marks: four strokes and a strike-through make a group of five. */
function TallyRow({ row }: { row: G1DataRow }) {
  const groups = Math.ceil(row.count / 5);
  return (
    <svg className="g1-data-svg" viewBox={`0 0 ${TALLY_GROUP * 2 + 4} ${CELL}`} width={TALLY_GROUP * 2 + 4} height={CELL} aria-hidden="true">
      {Array.from({ length: groups }, (_, group) => {
        const inGroup = Math.min(5, row.count - group * 5);
        const x0 = group * TALLY_GROUP + 4;
        return (
          <g key={group} className="g1-tally">
            {Array.from({ length: Math.min(inGroup, 4) }, (_, mark) => (
              <line key={mark} x1={x0 + mark * TALLY_STEP} x2={x0 + mark * TALLY_STEP} y1={3} y2={CELL - 3} />
            ))}
            {inGroup === 5 && <line x1={x0 - 3} y1={CELL - 5} x2={x0 + 3 * TALLY_STEP + 3} y2={5} />}
          </g>
        );
      })}
    </svg>
  );
}

const BAR_UNIT = 22;

function BarRow({ row, tone, max }: { row: G1DataRow; tone: number; max: number }) {
  return (
    <svg className="g1-data-svg" viewBox={`-6 0 ${BAR_UNIT * max + 12} ${CELL}`} width={BAR_UNIT * max + 12} height={CELL} aria-hidden="true">
      {Array.from({ length: max + 1 }, (_, i) => (
        <line key={i} className="g1-bar-grid" x1={i * BAR_UNIT} x2={i * BAR_UNIT} y1={0} y2={CELL} />
      ))}
      <rect className={`g1-shape g1-shape-${tone}`} x={0} y={3} width={row.count * BAR_UNIT} height={CELL - 6} rx={3} />
    </svg>
  );
}

interface DataChartProps {
  style: 'icons' | 'tally' | 'bars';
  rows: G1DataRow[];
  title: string;
}

/**
 * A pictogram, tally table or bar chart. Every row is drawn from the same
 * `rows[].count` the question's answer is computed from. Axis numbers and
 * marks read left to right even on an RTL page, like a number line.
 */
export function DataChart({ style, rows, title }: DataChartProps) {
  const { t } = useTranslation();
  const max = 10;
  return (
    <figure className={`g1-data g1-data-${style}`} dir="ltr" data-testid="g1-data">
      <figcaption dir="auto">{title}</figcaption>
      {rows.map((row, i) => {
        const label = t(`grade1Late.dataTime.items.${row.key}`);
        return (
          <div key={row.key} className="g1-data-row" role="img" aria-label={`${label}: ${row.count}`}>
            <span className="g1-data-label" dir="auto">
              {label}
            </span>
            {style === 'icons' ? <IconsRow row={row} tone={i} /> : style === 'tally' ? <TallyRow row={row} /> : <BarRow row={row} tone={i} max={max} />}
          </div>
        );
      })}
      {style === 'bars' && (
        <div className="g1-data-row g1-data-axis" aria-hidden="true">
          <span className="g1-data-label" />
          <svg className="g1-data-svg" viewBox={`-6 0 ${BAR_UNIT * max + 12} 18`} width={BAR_UNIT * max + 12} height={18}>
            {Array.from({ length: max + 1 }, (_, i) => (
              <text key={i} className="g1-axis-number" x={i * BAR_UNIT} y={13} textAnchor="middle">
                {i}
              </text>
            ))}
          </svg>
        </div>
      )}
    </figure>
  );
}
