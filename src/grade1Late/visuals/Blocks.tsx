import { useTranslation } from 'react-i18next';
import type { TensOnes } from '../types';

/*
 * Tens rods and ones cubes, drawn from the same tens/ones the question asked
 * about. A rod is ten cells tall; ones are laid out five to a row.
 */

const ROD_WIDTH = 12;
const ROD_GAP = 6;
const CELL = 10;
const UNIT = 12;
const UNIT_GAP = 3;
const ONES_PER_ROW = 5;
const SECTION_GAP = 14;

interface BlocksSvgProps {
  tens: number;
  ones: number;
  /** The last `crossedTens` rods are drawn struck out (taken away). */
  crossedTens?: number;
  scale?: number;
}

export function BlocksSvg({ tens, ones, crossedTens = 0, scale = 1.5 }: BlocksSvgProps) {
  const { t } = useTranslation();
  const rodsWidth = tens > 0 ? tens * (ROD_WIDTH + ROD_GAP) - ROD_GAP : 0;
  const onesRows = Math.ceil(ones / ONES_PER_ROW);
  const onesWidth = ones > 0 ? Math.min(ones, ONES_PER_ROW) * (UNIT + UNIT_GAP) - UNIT_GAP : 0;
  const width = rodsWidth + (tens > 0 && ones > 0 ? SECTION_GAP : 0) + onesWidth;
  const height = Math.max(tens > 0 ? CELL * 10 : 0, onesRows * (UNIT + UNIT_GAP) - UNIT_GAP);
  const onesX = rodsWidth + (tens > 0 ? SECTION_GAP : 0);

  return (
    <svg
      className="g1-blocks"
      viewBox={`-2 -2 ${Math.max(width, 1) + 4} ${Math.max(height, 1) + 4}`}
      width={(Math.max(width, 1) + 4) * scale}
      height={(Math.max(height, 1) + 4) * scale}
      role="img"
      aria-label={t('grade1Late.numbersTo100.visual.blocks', { tens, ones })}
    >
      {Array.from({ length: tens }, (_, rod) => {
        const x = rod * (ROD_WIDTH + ROD_GAP);
        const crossed = rod >= tens - crossedTens;
        return (
          <g key={`rod-${rod}`} className={crossed ? 'g1-rod is-crossed' : 'g1-rod'}>
            <rect x={x} y={0} width={ROD_WIDTH} height={CELL * 10} rx={2} className="g1-rod-body" />
            {Array.from({ length: 9 }, (_, line) => (
              <line key={line} x1={x} x2={x + ROD_WIDTH} y1={(line + 1) * CELL} y2={(line + 1) * CELL} className="g1-rod-line" />
            ))}
            {crossed && (
              <g className="g1-cross">
                <line x1={x - 3} y1={6} x2={x + ROD_WIDTH + 3} y2={CELL * 10 - 6} />
                <line x1={x + ROD_WIDTH + 3} y1={6} x2={x - 3} y2={CELL * 10 - 6} />
              </g>
            )}
          </g>
        );
      })}
      {Array.from({ length: ones }, (_, unit) => (
        <rect
          key={`unit-${unit}`}
          className="g1-unit"
          x={onesX + (unit % ONES_PER_ROW) * (UNIT + UNIT_GAP)}
          y={Math.floor(unit / ONES_PER_ROW) * (UNIT + UNIT_GAP)}
          width={UNIT}
          height={UNIT}
          rx={2}
        />
      ))}
    </svg>
  );
}

export function BlockPair({ a, b }: { a: TensOnes; b: TensOnes }) {
  const { t } = useTranslation();
  return (
    <div className="g1-pair">
      {([['A', a], ['B', b]] as const).map(([label, group]) => (
        <figure key={label} className="g1-pair-group">
          <BlocksSvg tens={group.tens} ones={group.ones} scale={1.05} />
          <figcaption>{t(`grade1Late.numbersTo100.compare.group${label}`)}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function TensSum({ first, second }: { first: number; second: number }) {
  return (
    <div className="g1-tens-sum" dir="ltr">
      <BlocksSvg tens={first} ones={0} scale={first + second > 6 ? 0.9 : 1.2} />
      <span className="g1-op" aria-hidden="true">
        +
      </span>
      <BlocksSvg tens={second} ones={0} scale={first + second > 6 ? 0.9 : 1.2} />
    </div>
  );
}

const DOT = 14;

/** `total` loose dots: every full ten sits in its own outlined row, the rest are left loose. */
export function TensGroups({ total }: { total: number }) {
  const { t } = useTranslation();
  const fullRows = Math.floor(total / 10);
  const rest = total % 10;
  const rows = fullRows + (rest > 0 ? 1 : 0);
  const rowHeight = DOT + 6;
  return (
    <svg
      className="g1-dots"
      viewBox={`0 0 ${DOT * 10 + 8} ${rows * rowHeight + 2}`}
      width={(DOT * 10 + 8) * 1.4}
      height={(rows * rowHeight + 2) * 1.4}
      role="img"
      aria-label={t('grade1Late.numbersTo100.visual.dots', { total })}
    >
      {Array.from({ length: rows }, (_, row) => {
        const count = row < fullRows ? 10 : rest;
        return (
          <g key={row}>
            {row < fullRows && <rect className="g1-dots-group" x={1} y={row * rowHeight + 1} width={DOT * 10 + 6} height={DOT + 4} rx={8} />}
            {Array.from({ length: count }, (_, dot) => (
              <circle key={dot} className="g1-dot" cx={4 + DOT / 2 + dot * DOT} cy={row * rowHeight + 3 + DOT / 2} r={5} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function SequenceStrip({ terms }: { terms: (number | null)[] }) {
  return (
    <ol className="g1-sequence" dir="ltr" data-testid="g1-sequence">
      {terms.map((term, index) => (
        <li key={index} className={term === null ? 'g1-seq-tile is-blank' : 'g1-seq-tile'}>
          {term === null ? '?' : term}
        </li>
      ))}
    </ol>
  );
}
