import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { G2Visual } from '../types';

/*
 * Pictures for multiplication and division. Every picture is drawn from the
 * numbers of the question payload (never from the answer text), so what is
 * drawn can never disagree with what is asked.
 */

const DOT = 18;
const DOT_R = 6.5;
const PAD = 9;
const GAP = 12;
const MAX_WIDTH = 330;

interface Box {
  width: number;
  height: number;
}

function dotRows(count: number, perRow: number): number {
  return Math.ceil(count / perRow);
}

function clusterBox(count: number, perRow: number): Box {
  const cols = Math.min(count, perRow);
  return { width: cols * DOT + PAD * 2, height: dotRows(count, perRow) * DOT + PAD * 2 };
}

function Dots({ count, perRow, x, y }: { count: number; perRow: number; x: number; y: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <circle key={i} className="g2b-dot" cx={x + PAD + DOT / 2 + (i % perRow) * DOT} cy={y + PAD + DOT / 2 + Math.floor(i / perRow) * DOT} r={DOT_R} />
      ))}
    </>
  );
}

/** Lays equal boxes out left to right, wrapping so the picture stays inside MAX_WIDTH. */
function gridLayout(items: number, box: Box): { perRow: number; positions: { x: number; y: number }[]; width: number; height: number } {
  const perRow = Math.max(1, Math.min(items, Math.floor((MAX_WIDTH + GAP) / (box.width + GAP))));
  const positions = Array.from({ length: items }, (_, i) => ({ x: (i % perRow) * (box.width + GAP), y: Math.floor(i / perRow) * (box.height + GAP) }));
  const rows = Math.ceil(items / perRow);
  return { perRow, positions, width: perRow * box.width + (perRow - 1) * GAP, height: rows * box.height + (rows - 1) * GAP };
}

function Svg({ width, height, scale, label, children, testId }: { width: number; height: number; scale: number; label: string; children: ReactNode; testId: string }) {
  return (
    <svg
      className="g2b-svg"
      viewBox={`-2 -2 ${width + 4} ${height + 4}`}
      width={(width + 4) * scale}
      height={(height + 4) * scale}
      role="img"
      aria-label={label}
      data-testid={testId}
    >
      {children}
    </svg>
  );
}

/** `groups` equal groups of `size` objects, each group in its own outlined container (or only ringed when `ring` is set). */
export function GroupsPicture({ groups, size, scale = 1.2, ring = false }: { groups: number; size: number; scale?: number; ring?: boolean }) {
  const { t } = useTranslation();
  const perRow = size > 5 ? 5 : size;
  const box = clusterBox(size, perRow);
  const layout = gridLayout(groups, box);
  return (
    <Svg width={layout.width} height={layout.height} scale={scale} label={t('grade2b.visual.groups', { groups, size })} testId="g2b-groups">
      {layout.positions.map((pos, g) => (
        <g key={g} data-group={g}>
          <rect className={ring ? 'g2b-ring' : 'g2b-plate'} x={pos.x} y={pos.y} width={box.width} height={box.height} rx={ring ? box.height / 2 : 10} />
          <Dots count={size} perRow={perRow} x={pos.x} y={pos.y} />
        </g>
      ))}
    </Svg>
  );
}

/** A rectangular array: `rows` rows of `cols` objects. */
export function ArrayPicture({ rows, cols, scale = 1.2 }: { rows: number; cols: number; scale?: number }) {
  const { t } = useTranslation();
  const step = cols > 8 ? 20 : 24;
  const width = cols * step;
  const height = rows * step;
  return (
    <Svg width={width} height={height} scale={scale > 1 && cols > 8 ? 1.05 : scale} label={t('grade2b.visual.array', { rows, cols })} testId="g2b-array">
      {Array.from({ length: rows * cols }, (_, i) => (
        <circle key={i} className="g2b-dot" cx={(i % cols) * step + step / 2} cy={Math.floor(i / cols) * step + step / 2} r={step * 0.36} />
      ))}
    </Svg>
  );
}

const LINE_PAD = 22;
const LINE_WIDTH = 300;
const LINE_Y = 58;

/** `total` jumps of `size` from 0; the first `drawn` are drawn as arcs. `compact` drops the numbers (for option pictures). */
export function JumpsPicture({ size, drawn, total, hideEnd, scale = 1.2, compact = false }: { size: number; drawn: number; total: number; hideEnd: boolean; scale?: number; compact?: boolean }) {
  const { t } = useTranslation();
  const span = size * total;
  const x = (value: number) => LINE_PAD + (value / span) * LINE_WIDTH;
  const height = compact ? 56 : 90;
  const lineY = compact ? 40 : LINE_Y;
  const width = LINE_WIDTH + LINE_PAD * 2;
  const stops = Array.from({ length: total + 1 }, (_, j) => j);
  const arcWide = (LINE_WIDTH * size) / span >= 44;
  return (
    <Svg width={width} height={height} scale={compact ? 0.55 : scale} label={t('grade2b.visual.jumps', { count: drawn, size })} testId="g2b-jumps">
      <line className="g2b-axis" x1={LINE_PAD - 10} x2={width - LINE_PAD + 10} y1={lineY} y2={lineY} />
      {stops.map((j) => {
        const reached = j <= drawn;
        const isEnd = j === total;
        const label = isEnd && hideEnd ? '?' : reached ? String(j * size) : '';
        return (
          <g key={j} data-stop={j}>
            <line className={reached || isEnd ? 'g2b-tick' : 'g2b-tick is-faint'} x1={x(j * size)} x2={x(j * size)} y1={lineY - 6} y2={lineY + 6} />
            {!compact && label !== '' && (
              <text className={isEnd && hideEnd ? 'g2b-tick-label is-unknown' : 'g2b-tick-label'} x={x(j * size)} y={lineY + 24} textAnchor="middle">
                {label}
              </text>
            )}
          </g>
        );
      })}
      {Array.from({ length: drawn }, (_, j) => {
        const from = x(j * size);
        const to = x((j + 1) * size);
        const lift = compact ? 22 : 34;
        return (
          <g key={j} data-jump={j}>
            <path className="g2b-arc" d={`M ${from} ${lineY} Q ${(from + to) / 2} ${lineY - lift * 1.6} ${to} ${lineY}`} fill="none" />
            {!compact && (arcWide || j === 0) && (
              <text className="g2b-arc-label" x={(from + to) / 2} y={lineY - lift - 4} textAnchor="middle">
                {`+${size}`}
              </text>
            )}
          </g>
        );
      })}
    </Svg>
  );
}

const PLATE_W = 74;
const PLATE_H = 46;

/** Objects shared on plates (`dealt`), a pile above empty plates (`pile`), ringed groups (`grouped`) or loose objects (`loose`). */
export function SharePicture({ total, parts, per, mode, scale = 1.2 }: { total: number; parts: number; per: number; mode: 'dealt' | 'pile' | 'grouped' | 'loose'; scale?: number }) {
  const { t } = useTranslation();
  if (mode === 'grouped') return <GroupsPicture groups={total / per} size={per} scale={scale} ring />;

  if (mode === 'loose') {
    const perRow = 10;
    const box = clusterBox(total, perRow);
    return (
      <Svg width={box.width} height={box.height} scale={scale} label={t('grade2b.visual.pile', { total })} testId="g2b-loose">
        <Dots count={total} perRow={perRow} x={0} y={0} />
      </Svg>
    );
  }

  if (mode === 'dealt') {
    const perRow = per > 5 ? 5 : per;
    const inner = clusterBox(per, perRow);
    const box = { width: Math.max(inner.width, PLATE_W), height: inner.height + 4 };
    const layout = gridLayout(parts, box);
    return (
      <Svg width={layout.width} height={layout.height} scale={scale} label={t('grade2b.visual.dealt', { parts, per })} testId="g2b-dealt">
        {layout.positions.map((pos, p) => (
          <g key={p} data-plate={p}>
            <rect className="g2b-plate" x={pos.x} y={pos.y} width={box.width} height={box.height} rx={box.height / 2.4} />
            <Dots count={per} perRow={perRow} x={pos.x + (box.width - inner.width) / 2} y={pos.y + 2} />
          </g>
        ))}
      </Svg>
    );
  }

  // pile: all objects loose on top, empty plates below.
  const pileCols = 10;
  const pile = clusterBox(total, pileCols);
  const plateBox = { width: PLATE_W, height: PLATE_H };
  const layout = gridLayout(parts, plateBox);
  const width = Math.max(pile.width, layout.width);
  const pileX = (width - pile.width) / 2;
  const plateX = (width - layout.width) / 2;
  const plateTop = pile.height + 14;
  return (
    <Svg width={width} height={plateTop + layout.height} scale={scale > 1 && parts > 5 ? 1.05 : scale} label={t('grade2b.visual.pile', { total, parts })} testId="g2b-pile">
      <Dots count={total} perRow={pileCols} x={pileX} y={0} />
      {layout.positions.map((pos, p) => (
        <ellipse key={p} className="g2b-empty-plate" data-plate={p} cx={plateX + pos.x + PLATE_W / 2} cy={plateTop + pos.y + PLATE_H / 2} rx={PLATE_W / 2} ry={PLATE_H / 2} />
      ))}
    </Svg>
  );
}

export function SequenceStrip({ terms }: { terms: (number | null)[] }) {
  return (
    <ol className="g2b-sequence" dir="ltr" data-testid="g2b-sequence">
      {terms.map((term, index) => (
        <li key={index} className={term === null ? 'g2b-seq-tile is-blank' : 'g2b-seq-tile'}>
          {term === null ? '?' : term}
        </li>
      ))}
    </ol>
  );
}

export function Visual({ visual }: { visual: G2Visual }) {
  switch (visual.kind) {
    case 'groups':
      return <GroupsPicture groups={visual.groups} size={visual.size} />;
    case 'array':
      return <ArrayPicture rows={visual.rows} cols={visual.cols} />;
    case 'jumps':
      return <JumpsPicture size={visual.size} drawn={visual.drawn} total={visual.total} hideEnd={visual.hideEnd} />;
    case 'share':
      return <SharePicture total={visual.total} parts={visual.parts} per={visual.per} mode={visual.mode} />;
    case 'sequence':
      return <SequenceStrip terms={visual.terms} />;
    case 'none':
      return null;
  }
}
