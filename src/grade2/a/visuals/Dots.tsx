import { useTranslation } from 'react-i18next';

const DOT = 9;
const PAIR_W = 40;
const PAIR_H = 26;
const PER_ROW = 5;

/** `total` dots grouped in pairs; an odd number leaves one dot without a partner (drawn without a pair outline). */
export function PairsDots({ total }: { total: number }) {
  const { t } = useTranslation();
  const pairs = Math.floor(total / 2);
  const single = total % 2;
  const cells = pairs + single;
  const rows = Math.max(1, Math.ceil(cells / PER_ROW));
  const width = Math.min(cells, PER_ROW) * (PAIR_W + 8);
  return (
    <svg
      className="g2-dots"
      viewBox={`0 0 ${Math.max(width, PAIR_W)} ${rows * (PAIR_H + 8)}`}
      width={Math.max(width, PAIR_W) * 1.3}
      height={rows * (PAIR_H + 8) * 1.3}
      role="img"
      aria-label={t('grade2A.common.visual.pairs', { total })}
      data-testid="g2-pairs"
    >
      {Array.from({ length: cells }, (_, cell) => {
        const x = (cell % PER_ROW) * (PAIR_W + 8) + 2;
        const y = Math.floor(cell / PER_ROW) * (PAIR_H + 8) + 2;
        const isSingle = cell >= pairs;
        return (
          <g key={cell}>
            {!isSingle && <rect x={x} y={y} width={PAIR_W - 4} height={PAIR_H} rx={PAIR_H / 2} className="g2-pair-outline" />}
            <circle cx={x + (PAIR_W - 4) / 2 - (isSingle ? 0 : 8)} cy={y + PAIR_H / 2} r={DOT / 1.5} className="g2-dot" />
            {!isSingle && <circle cx={x + (PAIR_W - 4) / 2 + 8} cy={y + PAIR_H / 2} r={DOT / 1.5} className="g2-dot" />}
            {isSingle && <circle cx={x + (PAIR_W - 4) / 2} cy={y + PAIR_H / 2} r={DOT / 1.5 + 3} className="g2-single-ring" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Two rows of dots, one per addend (doubles and near doubles). */
export function RowsDots({ a, b }: { a: number; b: number }) {
  const { t } = useTranslation();
  const gap = 24;
  const width = Math.max(a, b) * gap;
  return (
    <svg className="g2-dots" viewBox={`0 0 ${width} 54`} width={width * 1.1} height={54 * 1.1} role="img" aria-label={t('grade2A.common.visual.rows', { a, b })} data-testid="g2-rows">
      {Array.from({ length: a }, (_, i) => (
        <circle key={`a${i}`} cx={i * gap + gap / 2} cy={14} r={9} className="g2-dot" />
      ))}
      {Array.from({ length: b }, (_, i) => (
        <rect key={`b${i}`} x={i * gap + gap / 2 - 8} y={30} width={16} height={16} rx={4} className="g2-dot-b" />
      ))}
    </svg>
  );
}
