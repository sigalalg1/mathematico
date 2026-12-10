import type { KeyboardEvent } from 'react';
import type { Mark } from '../../../../geometry4/question';
import type { SymPoly } from '../../../../geometry4/symFigure';
import './symmetry.css';

export interface BoardCell {
  key: string;
  poly: SymPoly;
}

const flipPoints = (pts: SymPoly['pts']): string => pts.map(([x, y]) => `${x},${-y}`).join(' ');

interface BoardCellsProps {
  cells: BoardCell[];
  /** Cells that are filled by the student (or the demo). */
  filled: ReadonlySet<string>;
  /** Cells that were given and cannot be changed. */
  given?: ReadonlySet<string>;
  marks?: Record<string, Mark>;
  locked?: boolean;
  onToggle: (key: string) => void;
  nameOf: (key: string, index: number, on: boolean) => string;
}

/** The tappable cells of a pattern board, drawn inside a `SymFigure` (as its `under` content). Every cell is a button: Tab, then Enter or Space. */
export function BoardCells({ cells, filled, given, marks = {}, locked = false, onToggle, nameOf }: BoardCellsProps) {
  const onKey = (key: string) => (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggle(key);
    }
  };
  return (
    <g data-testid="sym-cells">
      {cells.map(({ key, poly }, index) => {
        const isGiven = given?.has(key) ?? false;
        const on = filled.has(key) || isGiven;
        const mark = marks[key];
        return (
          <g key={key}>
            <polygon
              points={flipPoints(poly.pts)}
              className={`sb-cell${isGiven ? ' sb-given' : on ? ' sb-filled' : ''}${mark ? ` is-${mark}` : ''}`}
              role="button"
              tabIndex={isGiven || locked ? -1 : 0}
              aria-pressed={on}
              aria-disabled={isGiven || locked}
              aria-label={nameOf(key, index, on)}
              data-testid={`sym-cell-${key}`}
              data-state={isGiven ? 'given' : on ? 'filled' : 'empty'}
              onClick={() => !locked && !isGiven && onToggle(key)}
              onKeyDown={locked || isGiven ? undefined : onKey(key)}
            />
            {mark && (
              <text className={`sf-glyph is-${mark}`} x={poly.pts.reduce((s, p) => s + p[0], 0) / poly.pts.length} y={-poly.pts.reduce((s, p) => s + p[1], 0) / poly.pts.length} style={{ fontSize: 0.5 }} aria-hidden="true">
                {mark === 'wrong' ? '✕' : '＋'}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
