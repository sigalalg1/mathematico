import { useMemo, type KeyboardEvent } from 'react';
import { incidentEdgeKeys, parseCellKey, parseEdgeKey, boundingBox, type CellSet } from '../../../geometry/grid';
import { U } from './CellGridFigure';
import './gridBoard.css';

export type TraceMark = 'correct' | 'wrong' | 'missing';

interface TraceBoardProps {
  cells: CellSet;
  /** Edge keys currently traced. */
  traced: ReadonlySet<string>;
  marks?: Readonly<Record<string, TraceMark>>;
  disabled?: boolean;
  label: string;
  edgeLabel: (key: string, on: boolean) => string;
  onToggle: (edgeKey: string) => void;
}

const PAD = 0.6;
const MAX_CELL_PX = 46;

/**
 * A shape drawn in unit squares whose edges can be tapped to trace the boundary. Pure view: what counts as
 * the boundary lives in `src/geometry/grid/perimeter.ts`. Every edge is a button (Tab, Enter or Space), so the
 * trace can be done without touch or a mouse. Colours come from CSS variables (`--grid-trace`).
 */
export function TraceBoard({ cells, traced, marks, disabled = false, label, edgeLabel, onToggle }: TraceBoardProps) {
  const box = boundingBox(cells)!;
  const edges = useMemo(() => [...incidentEdgeKeys(cells)].sort(), [cells]);
  const width = (box.w + PAD * 2) * U;
  const height = (box.h + PAD * 2) * U;
  const onKey = (key: string) => (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onToggle(key);
    }
  };
  const segment = (key: string) => {
    const e = parseEdgeKey(key)!;
    const x = (e.x - box.c) * U;
    const y = (e.y - box.r) * U;
    return e.horizontal ? { x1: x, y1: y, x2: x + U, y2: y } : { x1: x, y1: y, x2: x, y2: y + U };
  };
  return (
    <svg
      className="gb gb-trace"
      viewBox={`${-PAD * U} ${-PAD * U} ${width} ${height}`}
      style={{ maxWidth: (box.w + PAD * 2) * MAX_CELL_PX }}
      role="group"
      aria-label={label}
      data-testid="trace-board"
    >
      {[...cells].map((key) => {
        const { c, r } = parseCellKey(key);
        return <rect key={key} x={(c - box.c) * U} y={(r - box.r) * U} width={U} height={U} className="gf-cell gf-shape" />;
      })}
      {edges.map((key) => {
        const on = traced.has(key);
        const mark = marks?.[key];
        const s = segment(key);
        return (
          <g key={key}>
            {(on || mark === 'missing') && <line {...s} className={`gb-trace-line${mark === 'wrong' ? ' is-wrong' : mark === 'missing' ? ' is-missing' : ''}`} />}
            <line
              {...s}
              className="gb-trace-hit"
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-pressed={on}
              aria-label={edgeLabel(key, on)}
              data-testid={`edge-${key}`}
              data-on={on}
              onClick={() => !disabled && onToggle(key)}
              onKeyDown={onKey(key)}
            />
          </g>
        );
      })}
    </svg>
  );
}
