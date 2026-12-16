import { useTranslation } from 'react-i18next';
import { cellFill } from './gridMath';

interface DecGridProps {
  whole: number;
  shaded: number;
  of: 10 | 100 | 1000;
}

const SIDE = 10;
const CELL = 10;
const SIZE = SIDE * CELL;

function Grid({ fills, index }: { fills: number[]; index: number }) {
  return (
    <svg className="g5-grid" viewBox={`0 0 ${SIZE + 2} ${SIZE + 2}`} aria-hidden="true" data-testid={`g5-grid-${index}`}>
      <rect x={1} y={1} width={SIZE} height={SIZE} className="g5-grid-bg" />
      {fills.map((fill, i) => {
        const column = Math.floor(i / SIDE);
        const row = i % SIDE;
        return fill > 0 ? <rect key={i} x={1 + column * CELL} y={1 + row * CELL} width={CELL * fill} height={CELL} className="g5-grid-fill" /> : null;
      })}
      {Array.from({ length: SIDE + 1 }, (_, i) => (
        <g key={i}>
          <line x1={1 + i * CELL} x2={1 + i * CELL} y1={1} y2={1 + SIZE} className="g5-grid-line" />
          <line x1={1} x2={1 + SIZE} y1={1 + i * CELL} y2={1 + i * CELL} className="g5-grid-line" />
        </g>
      ))}
    </svg>
  );
}

/**
 * Hundred squares drawn from the numbers alone: `whole` full grids and one partial grid. Tenths shade whole columns,
 * hundredths shade squares, thousandths shade a tenth of a square at a time (the last square can be partly shaded).
 */
export function DecGrid({ whole, shaded, of }: DecGridProps) {
  const { t } = useTranslation();
  const full = Array.from({ length: 100 }, () => 1);
  const partial = Array.from({ length: 100 }, (_, i) => cellFill(i, shaded, of));
  const amount = whole * of + shaded;
  return (
    <div className="g5-grids" dir="ltr" role="img" aria-label={t('grade5Dec.common.visual.grid', { shaded, of, whole })} data-testid="g5-grids" data-whole={whole} data-shaded={shaded} data-of={of} data-amount={amount}>
      {Array.from({ length: whole }, (_, i) => (
        <Grid key={`w${i}`} fills={full} index={i} />
      ))}
      {(shaded > 0 || whole === 0) && <Grid fills={partial} index={whole} />}
    </div>
  );
}
