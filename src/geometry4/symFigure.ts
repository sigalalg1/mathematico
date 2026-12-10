/**
 * Plain-data description of a symmetry figure (G4G-05): outlines, mirror lines, marked points and circles in
 * ordinary maths coordinates (y up). The renderer (`SymFigure`) draws it; the maths that decides what is true
 * about it lives in `src/geometry/transform`. Nothing here says how the figure looks (colours, stroke widths):
 * a figure only carries tones, and the presentation layer (CSS variables) turns tones into a look.
 */
export type V2 = readonly [number, number];

/** shape: the figure; ghost: the original outline kept still while the figure turns; given: cells already placed; cut: a hole in folded paper; alt: a second figure. */
export type PolyTone = 'shape' | 'ghost' | 'given' | 'cut' | 'alt';

export interface SymPoly {
  id?: string;
  pts: V2[];
  tone: PolyTone;
  /** Follows the turn slider (turns about `SymFig.center`). */
  turns?: boolean;
}

/** axis: a mirror line; candidate: a line the student may pick; hint: a helper line; diagonal: a diagonal of the figure. */
export type LineTone = 'axis' | 'candidate' | 'hint' | 'diagonal';

export interface SymLine {
  id: string;
  a: V2;
  b: V2;
  tone: LineTone;
  /** Short label (a letter) shown at the end of the line. */
  label?: string;
}

export interface SymPoint {
  id: string;
  at: V2;
  tone: 'center' | 'point';
  label?: string;
}

export interface SymCircle {
  id: string;
  c: V2;
  r: number;
  tone: 'shape' | 'ghost';
}

export interface SymFig {
  /** minX, minY, maxX, maxY of the drawing area. */
  box: [number, number, number, number];
  polys: SymPoly[];
  lines?: SymLine[];
  points?: SymPoint[];
  circles?: SymCircle[];
  /** The point the turning outline turns about. */
  center?: V2;
  /** Fold lines (through a and b): the figure offers a virtual fold along each. The first id is the one shown first. */
  folds?: { id: string; a: V2; b: V2 }[];
  /** Faint unit grid lines over this whole-number box (minX, minY, maxX, maxY). */
  grid?: [number, number, number, number];
}
