import { useId } from 'react';
import { boundarySegments, figureExtent, type GridFigure, parseCellKey } from '../../../geometry/grid';
import './gridBoard.css';

/** One cell in the SVG's own units. The figure scales to its container, so this only fixes the proportions. */
export const U = 40;
const PAD = 1;
/** On screen a cell never grows past this many CSS pixels. */
const MAX_CELL_PX = 38;

/** Draws a `GridFigure`: unit squares, outlines and length labels. Pure presentation: colours come from CSS variables. */
export function CellGridFigure({ figure, label, className }: { figure: GridFigure; label: string; className?: string }) {
  const id = useId();
  const { cols, rows } = figureExtent(figure);
  const width = (cols + PAD * 2) * U;
  const height = (rows + PAD * 2) * U;
  return (
    <svg
      className={`gf${className ? ` ${className}` : ''}`}
      viewBox={`${-PAD * U} ${-PAD * U} ${width} ${height}`}
      style={{ maxWidth: (cols + PAD * 2) * MAX_CELL_PX }}
      role="img"
      aria-label={label}
      data-testid="cell-figure"
    >
      <defs>
        <pattern id={`${id}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" strokeWidth="2" opacity="0.5" />
        </pattern>
      </defs>
      {figure.layers.map((layer, index) => {
        const set = new Set(layer.cells);
        const dashed = layer.dashed ?? layer.tone === 'cut';
        return (
          <g key={index} data-tone={layer.tone} data-cells={layer.cells.length}>
            {layer.cells.map((key) => {
              const { c, r } = parseCellKey(key);
              // without unit squares the region is one flat colour: its outline is drawn below, but no inner lines
              return <rect key={key} x={c * U} y={r * U} width={U} height={U} className={`gf-cell gf-${layer.tone}${layer.units === false ? ' gf-flat' : ''}`} />;
            })}
            {layer.tone === 'cut' && layer.cells.length > 0 && (
              <g fill={`url(#${id}-hatch)`} style={{ color: 'var(--grid-ink)' }} pointerEvents="none">
                {layer.cells.map((key) => {
                  const { c, r } = parseCellKey(key);
                  return <rect key={key} x={c * U} y={r * U} width={U} height={U} />;
                })}
              </g>
            )}
            {boundarySegments(set).map((s, i) => (
              <line key={i} x1={s.x1 * U} y1={s.y1 * U} x2={s.x2 * U} y2={s.y2 * U} className={`gf-outline${dashed ? ' is-dashed' : ''}`} />
            ))}
          </g>
        );
      })}
      {figure.texts?.map((t, i) => (
        <text key={i} x={t.x * U} y={t.y * U} className={`gf-text gf-text-${t.tone ?? 'dim'}`}>
          {t.text}
        </text>
      ))}
    </svg>
  );
}
