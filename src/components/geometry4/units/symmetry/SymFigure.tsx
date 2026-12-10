import { useId, type KeyboardEvent, type ReactNode } from 'react';
import type { Mark } from '../../../../geometry4/question';
import type { SymFig, V2 } from '../../../../geometry4/symFigure';
import './symmetry.css';

export interface SymFoldState {
  id: string;
  /** 0 = flat, 1 = folded over the line. Presentation only: what is true is decided by the maths, never by this animation. */
  progress: number;
}

export interface SymLineInteraction {
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  disabled?: boolean;
  /** Accessible name of a line, by id. */
  nameOf: (id: string, selected: boolean) => string;
}

interface SymFigureProps {
  fig: SymFig;
  /** Accessible name of the whole picture. */
  label: string;
  /** Counterclockwise turn of the outlines marked `turns`, in degrees. */
  turnDeg?: number;
  fold?: SymFoldState | null;
  lineTap?: SymLineInteraction;
  marks?: Record<string, Mark>;
  className?: string;
  testId?: string;
  /** Extra drawing under the lines and points (the tappable cells of a board), in drawing coordinates (y down). */
  under?: ReactNode;
}

const GLYPH: Record<Mark, string> = { correct: '✓', wrong: '✕', missing: '＋' };

/** Maths (y up) to drawing (y down) coordinates. */
const flip = ([x, y]: V2): string => `${x},${-y}`;
const pointsOf = (pts: readonly V2[]): string => pts.map(flip).join(' ');

/** The map that folds the figure over a line, for `progress` from 0 (flat) to 1 (the mirror image): a squash across the line. Drawing coordinates. */
function foldMatrix(a: V2, b: V2, progress: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const k = 1 - 2 * progress;
  const a00 = ux * ux + k * nx * nx;
  const a01 = ux * uy + k * nx * ny;
  const a11 = uy * uy + k * ny * ny;
  const tx = a[0] - (a00 * a[0] + a01 * a[1]);
  const ty = a[1] - (a01 * a[0] + a11 * a[1]);
  // conjugate by the y flip: (x, y) -> (x, -y)
  return `matrix(${a00} ${-a01} ${-a01} ${a11} ${tx} ${-ty})`;
}

function halfPlane(a: V2, b: V2, reach: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const p: V2[] = [
    [a[0] - ux * reach, a[1] - uy * reach],
    [a[0] + ux * reach, a[1] + uy * reach],
    [a[0] + ux * reach + nx * reach, a[1] + uy * reach + ny * reach],
    [a[0] - ux * reach + nx * reach, a[1] - uy * reach + ny * reach],
  ];
  return pointsOf(p);
}

/**
 * The one SVG drawing of every symmetry figure: outlines, mirror lines, marked points, a turning outline over its
 * ghost, a virtual fold. It draws what the figure data says and reports taps on lines; it never decides whether
 * anything is symmetric. Always left to right, also in Hebrew (a figure is not mirrored by the page direction).
 * Colours, stroke widths and decoration come only from CSS variables (see symmetry.css).
 */
export function SymFigure({ fig, label, turnDeg = 0, fold = null, lineTap, marks = {}, className = '', testId = 'sym-figure', under }: SymFigureProps) {
  const clipId = useId();
  const [minX, minY, maxX, maxY] = fig.box;
  const w = maxX - minX;
  const h = maxY - minY;
  const unit = Math.max(w, h);
  const center = fig.center;
  const turning = fig.polys.filter((p) => p.turns);
  const still = fig.polys.filter((p) => !p.turns);
  const activeFold = fold ? fig.folds?.find((f) => f.id === fold.id) : undefined;
  const lineClass = (id: string, tone: string) => `sf-line sf-${tone}${marks[id] ? ` is-${marks[id]}` : ''}${lineTap?.selected.has(id) ? ' is-picked' : ''}`;
  const onKey = (id: string) => (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      lineTap?.onToggle(id);
    }
  };

  const polys = (list: typeof fig.polys, keyPrefix: string) =>
    list.map((poly, i) => <polygon key={`${keyPrefix}${poly.id ?? i}`} className={`sf-poly sf-${poly.tone}`} points={pointsOf(poly.pts)} />);

  return (
    <svg
      className={`sf ${className}`.trim()}
      viewBox={`${minX} ${-maxY} ${w} ${h}`}
      role="img"
      aria-label={label}
      data-testid={testId}
      data-turn={turnDeg}
      data-fold={fold ? fold.progress : 0}
      style={{ ['--sf-unit' as string]: unit }}
    >
      {fig.grid && (
        <g className="sf-grid" aria-hidden="true">
          {Array.from({ length: fig.grid[2] - fig.grid[0] + 1 }, (_, i) => (
            <line key={`gx${i}`} x1={fig.grid![0] + i} y1={-fig.grid![1]} x2={fig.grid![0] + i} y2={-fig.grid![3]} />
          ))}
          {Array.from({ length: fig.grid[3] - fig.grid[1] + 1 }, (_, i) => (
            <line key={`gy${i}`} x1={fig.grid![0]} y1={-(fig.grid![1] + i)} x2={fig.grid![2]} y2={-(fig.grid![1] + i)} />
          ))}
        </g>
      )}
      {under}
      {polys(still, 's')}
      {turning.length > 0 && center && <g transform={`rotate(${-turnDeg} ${center[0]} ${-center[1]})`} data-testid="sym-turning">{polys(turning, 't')}</g>}
      {turning.length > 0 && !center && polys(turning, 't')}
      {fig.circles?.map((c) => <circle key={c.id} className={`sf-circle sf-${c.tone}`} cx={c.c[0]} cy={-c.c[1]} r={c.r} />)}
      {activeFold && fold && fold.progress > 0 && (
        <g aria-hidden="true" data-testid="sym-flap">
          <clipPath id={clipId}>
            <polygon points={halfPlane(activeFold.a, activeFold.b, unit * 4)} />
          </clipPath>
          <g transform={foldMatrix(activeFold.a, activeFold.b, fold.progress)}>
            <g clipPath={`url(#${clipId})`}>
              {fig.polys.filter((p) => p.tone === 'shape' || p.tone === 'alt').map((poly, i) => <polygon key={`f${i}`} className="sf-poly sf-flap" points={pointsOf(poly.pts)} />)}
            </g>
          </g>
          <line className="sf-line sf-axis" x1={activeFold.a[0]} y1={-activeFold.a[1]} x2={activeFold.b[0]} y2={-activeFold.b[1]} />
        </g>
      )}
      {fig.lines?.map((line) => (
        <g key={line.id}>
          <line className={lineClass(line.id, line.tone)} x1={line.a[0]} y1={-line.a[1]} x2={line.b[0]} y2={-line.b[1]} />
          {lineTap && (
            <line
              className="sf-hit"
              x1={line.a[0]}
              y1={-line.a[1]}
              x2={line.b[0]}
              y2={-line.b[1]}
              role="button"
              tabIndex={lineTap.disabled ? -1 : 0}
              aria-pressed={lineTap.selected.has(line.id)}
              aria-label={lineTap.nameOf(line.id, lineTap.selected.has(line.id))}
              data-testid={`axis-${line.id}`}
              onClick={() => !lineTap.disabled && lineTap.onToggle(line.id)}
              onKeyDown={lineTap.disabled ? undefined : onKey(line.id)}
            />
          )}
          {line.label && (
            <g className={`sf-tag${lineTap?.selected.has(line.id) ? ' is-picked' : ''}${marks[line.id] ? ` is-${marks[line.id]}` : ''}`} aria-hidden="true">
              <circle cx={line.b[0]} cy={-line.b[1]} r={unit * 0.045} />
              <text x={line.b[0]} y={-line.b[1]} style={{ fontSize: unit * 0.055 }}>{line.label}</text>
            </g>
          )}
          {marks[line.id] && (
            <text className={`sf-glyph is-${marks[line.id]}`} x={(line.a[0] + line.b[0]) / 2} y={-(line.a[1] + line.b[1]) / 2} style={{ fontSize: unit * 0.08 }} aria-hidden="true">
              {GLYPH[marks[line.id]!]}
            </text>
          )}
        </g>
      ))}
      {fig.points?.map((p) => (
        <g key={p.id} className={`sf-pt sf-${p.tone}`} aria-hidden="true">
          <circle cx={p.at[0]} cy={-p.at[1]} r={unit * (p.tone === 'center' ? 0.028 : 0.022)} />
          {p.tone === 'center' && <circle className="sf-ring" cx={p.at[0]} cy={-p.at[1]} r={unit * 0.045} />}
          {p.label && <text x={p.at[0] + unit * 0.05} y={-p.at[1] - unit * 0.05} style={{ fontSize: unit * 0.055 }}>{p.label}</text>}
        </g>
      ))}
    </svg>
  );
}
