import { useMemo, type KeyboardEvent } from 'react';
import { cellKey, type GridSpec } from '../../../geometry/grid';
import { U } from './CellGridFigure';
import './gridBoard.css';

interface SelectGridProps {
  grid: GridSpec;
  selected: ReadonlySet<string>;
  locked?: ReadonlySet<string>;
  /** Called with the cell (column, row) that was tapped, or activated with Enter / Space. */
  onToggle: (c: number, r: number) => void;
  label: string;
  cellLabel: (c: number, r: number, selected: boolean) => string;
}

/** Cells you can tap to select (cover with a unit square). Every cell is a button, so the keyboard works without a drag. */
export function SelectGrid({ grid, selected, locked, onToggle, label, cellLabel }: SelectGridProps) {
  const cells = useMemo(() => {
    const out: { c: number; r: number }[] = [];
    for (let r = 0; r < grid.rows; r += 1) for (let c = 0; c < grid.cols; c += 1) out.push({ c, r });
    return out;
  }, [grid]);
  const onKey = (c: number, r: number) => (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggle(c, r);
    }
  };
  return (
    <svg className="gb" viewBox={`-4 -4 ${grid.cols * U + 8} ${grid.rows * U + 8}`} style={{ maxWidth: grid.cols * 52 }} role="group" aria-label={label} data-testid="select-grid">
      {cells.map(({ c, r }) => {
        const key = cellKey(c, r);
        const isSelected = selected.has(key);
        const isLocked = locked?.has(key) ?? false;
        return (
          <rect
            key={key}
            x={c * U}
            y={r * U}
            width={U}
            height={U}
            className={isLocked ? 'gb-locked' : isSelected ? 'gb-selected gb-hit' : 'gb-free gb-hit'}
            role="button"
            tabIndex={isLocked ? -1 : 0}
            aria-pressed={isSelected}
            aria-label={cellLabel(c, r, isSelected)}
            data-testid={`sg-${c}-${r}`}
            data-selected={isSelected}
            onClick={() => !isLocked && onToggle(c, r)}
            onKeyDown={onKey(c, r)}
          />
        );
      })}
    </svg>
  );
}
