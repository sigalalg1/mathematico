/**
 * A static picture of cells, described as data (no styling): the renderer
 * (`src/components/geometry/grid/CellGridFigure.tsx`) decides colours and
 * stroke widths through CSS variables, so the look can be changed per age
 * group without touching this model or the generators that build it.
 */
import { parseCellKey, type CellSet } from './cells';
import { boundarySegments } from './regions';

/** Semantic role of a group of cells. The renderer maps a tone to a colour and a pattern (never colour alone). */
export type FigureTone = 'shape' | 'alt' | 'strip' | 'cut' | 'ghost' | 'locked' | 'a' | 'b';

export interface FigureLayer {
  tone: FigureTone;
  cells: string[];
  /** Draw every unit square (default true). With false only the outline is drawn. */
  units?: boolean;
  /** Dashed outline, for a part that is cut away or moved. */
  dashed?: boolean;
}

export interface FigureText {
  /** Position in cell units (can be fractional). */
  x: number;
  y: number;
  text: string;
  tone?: 'dim' | 'label' | 'big';
}

export interface GridFigure {
  cols: number;
  rows: number;
  layers: FigureLayer[];
  texts?: FigureText[];
}

/** Length labels placed outside every straight side of a region (each side gets its own number). */
export function sideLengthTexts(cells: CellSet, unit = ''): FigureText[] {
  return boundarySegments(cells).map((s) => ({
    x: (s.x1 + s.x2) / 2 + s.nx * 0.55,
    y: (s.y1 + s.y2) / 2 + s.ny * 0.55,
    text: `${s.length}${unit}`,
    tone: 'dim' as const,
  }));
}

/** The figure's extent in cells, including every layer and every text. */
export function figureExtent(figure: GridFigure): { cols: number; rows: number } {
  let cols = figure.cols;
  let rows = figure.rows;
  for (const layer of figure.layers) {
    for (const key of layer.cells) {
      const { c, r } = parseCellKey(key);
      cols = Math.max(cols, c + 1);
      rows = Math.max(rows, r + 1);
    }
  }
  return { cols, rows };
}
