import { useTranslation } from 'react-i18next';
import { Visual as Grade2Visual } from '../../../grade2/b/visuals/Pictures';
import type { G3Visual } from '../types';

const DOT = 18;
const DOT_R = 6.5;
const PAD = 9;
const GAP = 10;
const MAX_WIDTH = 330;
const PER_ROW = 5;

/**
 * `total` objects in rings of `per`; what does not fill a ring stays loose in a
 * dashed area. Drawn from `total` and `per` only, so it can never disagree with
 * the question (groups = floor(total / per), left over = total mod per).
 */
export function RemainderPicture({ total, per, scale = 1 }: { total: number; per: number; scale?: number }) {
  const { t } = useTranslation();
  const groups = Math.floor(total / per);
  const left = total % per;
  const clusterCols = Math.min(per, PER_ROW);
  const box = { width: clusterCols * DOT + PAD * 2, height: Math.ceil(per / clusterCols) * DOT + PAD * 2 };
  const cells = groups + (left > 0 ? 1 : 0);
  const perRow = Math.max(1, Math.min(cells, Math.floor((MAX_WIDTH + GAP) / (box.width + GAP))));
  const rows = Math.ceil(cells / perRow);
  const width = perRow * box.width + (perRow - 1) * GAP;
  const height = rows * box.height + (rows - 1) * GAP;
  const cellAt = (i: number) => ({ x: (i % perRow) * (box.width + GAP), y: Math.floor(i / perRow) * (box.height + GAP) });
  const dots = (count: number, cols: number, x: number, y: number) =>
    Array.from({ length: count }, (_, i) => <circle key={i} className="g2b-dot" cx={x + PAD + DOT / 2 + (i % cols) * DOT} cy={y + PAD + DOT / 2 + Math.floor(i / cols) * DOT} r={DOT_R} />);
  return (
    <svg
      className="g2b-svg"
      viewBox={`-2 -2 ${width + 4} ${height + 4}`}
      width={(width + 4) * scale}
      height={(height + 4) * scale}
      role="img"
      aria-label={t('grade3b.visual.remainder', { total, per, groups, left })}
      data-testid="g3b-remainder"
    >
      {Array.from({ length: groups }, (_, g) => {
        const { x, y } = cellAt(g);
        return (
          <g key={g} data-group={g}>
            <rect className="g2b-plate" x={x} y={y} width={box.width} height={box.height} rx={10} />
            {dots(per, clusterCols, x, y)}
          </g>
        );
      })}
      {left > 0 && (
        <g data-loose="true">
          {(() => {
            const { x, y } = cellAt(groups);
            const cols = Math.min(left, PER_ROW);
            return (
              <>
                <rect className="g3b-loose" x={x} y={y} width={cols * DOT + PAD * 2} height={Math.ceil(left / cols) * DOT + PAD * 2} rx={10} />
                {dots(left, cols, x, y)}
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
}

export function Visual({ visual }: { visual: G3Visual }) {
  if (visual.kind === 'remainder') return <RemainderPicture total={visual.total} per={visual.per} />;
  return <Grade2Visual visual={visual} />;
}
