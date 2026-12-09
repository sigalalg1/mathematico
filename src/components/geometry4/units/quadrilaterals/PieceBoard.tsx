import { useMemo, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cellCorner, pieceCorners, type Board, type Piece } from '../../../../geometry4/trianglePieces';
import { cellState, cycleCell } from './pieceCells';
import './QuadDemos.css';

const CELL = 56;
const PAD = 8;

interface PieceBoardProps {
  board: Board;
  pieces: readonly Piece[];
  onChange: (pieces: Piece[]) => void;
  disabled?: boolean;
  label: string;
}

/** The snap-to-grid board of triangle pieces. Presentation only: classes carry all colours, so the look can change without touching the maths. */
export function PieceBoard({ board, pieces, onChange, disabled = false, label }: PieceBoardProps) {
  const { t } = useTranslation();
  const width = board.cols * CELL + PAD * 2;
  const height = board.rows * CELL + PAD * 2;
  const point = (x: number, y: number) => `${PAD + x * CELL},${PAD + y * CELL}`;
  const cells = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let y = 0; y < board.rows; y += 1) for (let x = 0; x < board.cols; x += 1) out.push({ x, y });
    return out;
  }, [board]);
  const activate = (x: number, y: number) => {
    if (!disabled) onChange(cycleCell(pieces, x, y));
  };
  const onKey = (x: number, y: number) => (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(x, y);
    }
  };
  return (
    <svg className="quad-board" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={label} data-testid="piece-board">
      {cells.map(({ x, y }) => (
        <rect key={`bg-${x}-${y}`} x={PAD + x * CELL} y={PAD + y * CELL} width={CELL} height={CELL} className="quad-cell" />
      ))}
      {pieces.map((p) => {
        const corners = pieceCorners(p);
        return (
          <polygon key={`${p.x}-${p.y}-${p.o}`} points={corners.map((c) => point(c.x, c.y)).join(' ')} className={`quad-piece quad-piece-${p.o}`} data-testid={`piece-${p.x}-${p.y}-${p.o}`} />
        );
      })}
      {pieces.map((p) => {
        // right-angle corner marker, so a piece's turn can be seen at a glance
        const c = cellCorner(p.x, p.y, p.o);
        const a = cellCorner(p.x, p.y, p.o + 1);
        const b = cellCorner(p.x, p.y, p.o + 3);
        const s = 0.22;
        const m = (u: { x: number; y: number }) => ({ x: c.x + (u.x - c.x) * s, y: c.y + (u.y - c.y) * s });
        const pa = m(a);
        const pb = m(b);
        const pc = { x: pa.x + pb.x - c.x, y: pa.y + pb.y - c.y };
        return <polyline key={`m-${p.x}-${p.y}-${p.o}`} points={[pa, pc, pb].map((q) => point(q.x, q.y)).join(' ')} className="quad-piece-mark" />;
      })}
      {cells.map(({ x, y }) => {
        const state = cellState(pieces, x, y);
        return (
          <rect
            key={`hit-${x}-${y}`}
            x={PAD + x * CELL}
            y={PAD + y * CELL}
            width={CELL}
            height={CELL}
            className="quad-hit"
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            aria-label={t('geometry4.quadrilaterals.board.cell', { col: x + 1, row: y + 1, state: t(`geometry4.quadrilaterals.board.state.${state}`) })}
            data-testid={`cell-${x}-${y}`}
            data-state={state}
            onClick={() => activate(x, y)}
            onKeyDown={onKey(x, y)}
          />
        );
      })}
    </svg>
  );
}
