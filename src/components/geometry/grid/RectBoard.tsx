import { useMemo, useState, type KeyboardEvent } from 'react';
import { cellKey, type Cell, type GridSpec, type Rect } from '../../../geometry/grid';
import { U } from './CellGridFigure';
import './gridBoard.css';

export type BoardMark = 'correct' | 'wrong' | 'missing';

export interface RectBoardProps {
  grid: GridSpec;
  /** Cells that cannot be built on and are drawn as fixed (stairwell, pillar). */
  locked?: ReadonlySet<string>;
  /** Cells outside the shape being worked on: not drawn, not usable. */
  void?: ReadonlySet<string>;
  /** Drawn rectangles by slot id. */
  rects: Readonly<Record<string, Rect>>;
  /** Slot ids in display order: index gives the colour; `badges` gives the short text drawn inside. */
  slots: readonly string[];
  badges?: Readonly<Record<string, string>>;
  activeSlot?: string | null;
  anchor?: Cell | null;
  marks?: Readonly<Record<string, BoardMark>>;
  disabled?: boolean;
  label: string;
  /** Called with the tapped (or keyboard-activated) cell. */
  onTap: (cell: Cell) => void;
}

const MAX_CELL_PX = 38;
/** A cell is never drawn smaller than this on screen: a wide board scrolls sideways instead of shrinking its tap targets. */
const MIN_CELL_PX = 26;
const PAD = 0.25;

/**
 * Interactive grid for drawing rectangles by tapping two corner cells. Pure
 * view: all decisions (what a tap does, what is valid) live in
 * `src/geometry/grid/state.ts`. Keyboard: Tab to the board, arrow keys move the
 * cursor, Enter or Space taps the cursor cell.
 */
export function RectBoard({ grid, locked, void: voidCells, rects, slots, badges, activeSlot, anchor, marks, disabled = false, label, onTap }: RectBoardProps) {
  const [cursor, setCursor] = useState<Cell | null>(null);
  const cells = useMemo(() => {
    const out: Cell[] = [];
    for (let r = 0; r < grid.rows; r += 1) for (let c = 0; c < grid.cols; c += 1) out.push({ c, r });
    return out;
  }, [grid]);
  const width = (grid.cols + PAD * 2) * U;
  const height = (grid.rows + PAD * 2) * U;
  const onKey = (event: KeyboardEvent) => {
    const at = cursor ?? { c: 0, r: 0 };
    const move = (dc: number, dr: number) => {
      event.preventDefault();
      setCursor({ c: Math.min(grid.cols - 1, Math.max(0, at.c + dc)), r: Math.min(grid.rows - 1, Math.max(0, at.r + dr)) });
    };
    if (event.key === 'ArrowRight') move(1, 0);
    else if (event.key === 'ArrowLeft') move(-1, 0);
    else if (event.key === 'ArrowDown') move(0, 1);
    else if (event.key === 'ArrowUp') move(0, -1);
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onTap(at);
    }
  };
  return (
    <div className="gb-wrap">
    <svg
      className="gb"
      viewBox={`${-PAD * U} ${-PAD * U} ${width} ${height}`}
      style={{ maxWidth: (grid.cols + PAD * 2) * MAX_CELL_PX, minWidth: (grid.cols + PAD * 2) * MIN_CELL_PX }}
      role="group"
      aria-label={label}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={onKey}
      onFocus={() => setCursor((c) => c ?? { c: 0, r: 0 })}
      onBlur={() => setCursor(null)}
      data-testid="rect-board"
    >
      {cells.map(({ c, r }) => {
        const key = cellKey(c, r);
        const kind = voidCells?.has(key) ? 'gb-void' : locked?.has(key) ? 'gb-locked' : 'gb-free';
        return <rect key={key} x={c * U} y={r * U} width={U} height={U} className={kind} data-testid={`gbg-${c}-${r}`} />;
      })}
      {slots.map((slot, index) => {
        const rect = rects[slot];
        if (!rect) return null;
        const mark = marks?.[slot];
        return (
          <g key={slot} data-testid={`room-${slot}`} data-rect={`${rect.c},${rect.r},${rect.w},${rect.h}`}>
            <rect
              x={rect.c * U}
              y={rect.r * U}
              width={rect.w * U}
              height={rect.h * U}
              className={`gb-room gb-room-${index % 6}${activeSlot === slot ? ' is-active' : ''}${mark ? ` is-${mark}` : ''}`}
            />
            <text x={(rect.c + rect.w / 2) * U} y={(rect.r + rect.h / 2) * U} className="gb-badge">
              {badges?.[slot] ?? slot}
              {mark === 'correct' ? ' ✓' : mark === 'wrong' ? ' ✕' : ''}
            </text>
          </g>
        );
      })}
      {anchor && <rect x={anchor.c * U + 2} y={anchor.r * U + 2} width={U - 4} height={U - 4} className="gb-anchor" data-testid="board-anchor" />}
      {cursor && !disabled && <rect x={cursor.c * U + 2} y={cursor.r * U + 2} width={U - 4} height={U - 4} className="gb-cursor" />}
      {cells.map(({ c, r }) => (
        <rect
          key={`hit-${c}-${r}`}
          x={c * U}
          y={r * U}
          width={U}
          height={U}
          className="gb-hit"
          data-testid={`gcell-${c}-${r}`}
          onClick={() => {
            if (!disabled) onTap({ c, r });
          }}
        />
      ))}
    </svg>
    </div>
  );
}
