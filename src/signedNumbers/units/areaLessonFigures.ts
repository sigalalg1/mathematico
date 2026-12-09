/**
 * The figures of the four G7A-11 lessons, built from exact coordinates with
 * the same helpers as the practice, so the lesson drawings are checked by the
 * same measuring rules (the tests run `figureProblems` over every variant).
 */
import type { Raw } from '../polygons/polyBuild';
import type { AngleMark, PolyFigure, SideMark } from '../polygons/polyModel';
import { shoelace2, type XY } from '../area/areaModel';
import { SUMMARY, area, figureOf, given, rightAt } from './areaKit';

const still = (): number => 0.5;
const build = (raw: Raw, rest: Parameters<typeof figureOf>[2]): PolyFigure => figureOf(still, raw, rest, { turn: false, mirror: false });

// --- rectangles ---------------------------------------------------------------------------------------------------------------

export const RECT_CHOICES = { a: [5, 3], b: [6, 2], c: [4, 4] } as const;
export type RectChoice = keyof typeof RECT_CHOICES;

/** A rectangle with its two sides written (the same perimeter for every choice in the lesson). */
export function rectangleFigure(w: number, h: number): PolyFigure {
  return build({ A: [0, 0], B: [w, 0], C: [w, h], D: [0, h] }, { outline: ['A', 'B', 'C', 'D'], sides: [given('A', 'B', w), given('B', 'C', h)], measures: [area('given', w * h, [['A', 'B', 'C', 'D']])], summary: SUMMARY('rectangle') });
}

export const L_POINTS: XY[] = [[0, 0], [8, 0], [8, 3], [4, 3], [4, 6], [0, 6]];

/** The L shape of the lesson, cut either way into two rectangles. */
export function lShapeFigure(cut: 'h' | 'v' | 'none'): PolyFigure {
  const raw: Raw = { A: [0, 0], B: [8, 0], C: [8, 3], D: [4, 3], E: [4, 6], F: [0, 6], G: [0, 3], H: [4, 0] };
  const sides: SideMark[] = [given('A', 'B', 8), given('B', 'C', 3), given('E', 'F', 4), given('F', 'A', 6)];
  const segments = cut === 'h' ? [{ a: 'D', b: 'G', dashed: true }] : cut === 'v' ? [{ a: 'D', b: 'H', dashed: true }] : [];
  return build(raw, { outline: ['A', 'B', 'C', 'D', 'E', 'F'], segments, unnamed: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], sides, measures: [area('given', 36, [['A', 'B', 'C', 'D', 'E', 'F']])], summary: SUMMARY('composite') });
}

// --- right triangles ----------------------------------------------------------------------------------------------------------

export const HALF_CHOICES = { s34: [3, 4], s52: [5, 2], s63: [6, 3] } as const;
export type HalfChoice = keyof typeof HALF_CHOICES;

export function halfFigure(w: number, h: number): PolyFigure {
  return build(
    { A: [0, 0], B: [w, 0], C: [w, h], D: [0, h] },
    { outline: ['A', 'B', 'C', 'D'], segments: [{ a: 'A', b: 'C', dashed: true }], sides: [given('A', 'B', w), given('B', 'C', h)], angles: [rightAt('B', 'A', 'C')], measures: [area('given', w * h, [['A', 'B', 'C', 'D']])], summary: SUMMARY('rectangleDiagonal') },
  );
}

/** The 3-4-5 right triangle with every side written. */
export function legsFigure(): PolyFigure {
  return build({ A: [0, 0], B: [4, 0], C: [4, 3] }, { outline: ['A', 'B', 'C'], sides: [given('A', 'B', 4), given('B', 'C', 3), given('A', 'C', 5)], angles: [rightAt('B', 'A', 'C')], measures: [area('given', 6, [['A', 'B', 'C']])], summary: SUMMARY('rightTriangle') });
}

/** A rectangle 8 by 6 with a right-triangle corner (legs 3 and 2) cut off. */
export function cornerFigure(): PolyFigure {
  const raw: Raw = { A: [0, 0], B: [8, 0], C: [8, 4], D: [5, 6], E: [0, 6], F: [8, 6] };
  return build(raw, {
    outline: ['A', 'B', 'C', 'D', 'E'],
    segments: [{ a: 'C', b: 'F', dashed: true }, { a: 'D', b: 'F', dashed: true }],
    unnamed: ['A', 'B', 'C', 'D', 'E', 'F'],
    sides: [given('A', 'B', 8), given('A', 'E', 6), given('C', 'F', 2), given('D', 'F', 3)],
    angles: [rightAt('F', 'C', 'D')],
    measures: [area('given', 45, [['A', 'B', 'C', 'D', 'E']])],
    summary: SUMMARY('cutCorner'),
  });
}

// --- triangles ----------------------------------------------------------------------------------------------------------------

export const FEET = [2, 4, 5, 7] as const;

/** Triangle A(0,0) B(8,0) C(5,4) with a segment from C to the point (x, 0): a height only at x = 5. */
export function heightFigure(x: number): PolyFigure {
  // The angle at D between D->C and D->B, where B lies along +x from D.
  const theta = Math.atan2(4, 5 - x) * (180 / Math.PI);
  const mark: AngleMark = x === 5 ? rightAt('D', 'C', 'B') : { at: 'D', from: 'C', to: 'B', value: theta, label: `${Math.round(theta)}°` };
  return build(
    { A: [0, 0], B: [8, 0], C: [5, 4], D: [x, 0] },
    { outline: ['A', 'B', 'C'], segments: [{ a: 'C', b: 'D', dashed: true }], angles: [mark], summary: SUMMARY('triangleSegment') },
  );
}

export const SHAPES = { acute: 3, right: 0, obtuse: -3 } as const;
export type TriShape = keyof typeof SHAPES;

/** Base 6, height 4, with the apex at x = c: the height falls inside, on a corner or outside. */
export function formulaFigure(shape: TriShape): PolyFigure {
  const c = SHAPES[shape];
  const raw: Raw = { A: [0, 0], B: [6, 0], C: [c, 4] };
  const segments: { a: string; b: string; dashed?: boolean }[] = [];
  const sides: SideMark[] = [given('A', 'B', 6)];
  const angles: AngleMark[] = [];
  if (shape === 'right') {
    angles.push(rightAt('A', 'B', 'C'));
    sides.push(given('A', 'C', 4));
  } else {
    raw.F = [c, 0];
    segments.push({ a: 'C', b: 'F', dashed: true });
    sides.push(given('C', 'F', 4));
    angles.push(rightAt('F', 'C', shape === 'acute' ? 'B' : 'A'));
    if (shape === 'obtuse') segments.push({ a: 'F', b: 'A', dashed: true });
  }
  return build(raw, { outline: ['A', 'B', 'C'], segments, unnamed: ['F'], sides, angles, measures: [area('given', 12, [['A', 'B', 'C']])], summary: SUMMARY(shape === 'obtuse' ? 'obtuseHeight' : 'triangleHeight') });
}

export const APEXES = [-2, 1, 3, 5, 9] as const;

/** Base 6 and height 4 whatever the position of the apex (never straight above a corner). */
export function slideFigure(c: number): PolyFigure {
  const raw: Raw = { A: [0, 0], B: [6, 0], C: [c, 4], F: [c, 0] };
  const segments: { a: string; b: string; dashed?: boolean }[] = [{ a: 'C', b: 'F', dashed: true }];
  if (c < 0) segments.push({ a: 'F', b: 'A', dashed: true });
  if (c > 6) segments.push({ a: 'B', b: 'F', dashed: true });
  return build(raw, {
    outline: ['A', 'B', 'C'],
    segments,
    unnamed: ['F'],
    sides: [given('A', 'B', 6), given('C', 'F', 4)],
    angles: [rightAt('F', 'C', c < 0 ? 'A' : 'B')],
    measures: [area('given', 12, [['A', 'B', 'C']])],
    summary: SUMMARY('triangleHeight'),
  });
}

/** The perimeter of the slid triangle (it changes, unlike the area). */
export const slidePerimeter = (c: number): number => 6 + Math.hypot(c, 4) + Math.hypot(6 - c, 4);

// --- quadrilaterals -----------------------------------------------------------------------------------------------------------

export const DIAG_SHAPES = {
  kite: { l: 3, r: 3, u: 2, d: 4 },
  rhombus: { l: 4, r: 4, u: 3, d: 3 },
  irregular: { l: 2, r: 5, u: 3, d: 2 },
} as const;
export type DiagShape = keyof typeof DIAG_SHAPES;

interface Parts {
  l: number;
  r: number;
  u: number;
  d: number;
}

/** The crossing point is O. Labels sit only on a diagonal whose midpoint is not the crossing (else the other diagonal is in the way). */
export function diagonalsFigure(s: Parts): PolyFigure {
  const sides: SideMark[] = [];
  if (s.l !== s.r) sides.push(given('A', 'C', s.l + s.r));
  if (s.u !== s.d) sides.push(given('B', 'D', s.u + s.d));
  return build(
    { A: [-s.l, 0], B: [0, s.u], C: [s.r, 0], D: [0, -s.d], O: [0, 0] },
    {
      outline: ['A', 'B', 'C', 'D'],
      segments: [{ a: 'A', b: 'C', dashed: true }, { a: 'B', b: 'D', dashed: true }],
      sides,
      angles: [rightAt('O', 'C', 'B')],
      measures: [area('given', ((s.l + s.r) * (s.u + s.d)) / 2, [['A', 'B', 'C', 'D']])],
      summary: SUMMARY('diagonals'),
    },
  );
}

export const CROSS_ANGLES = [90, 60, 120] as const;
export const NEEDS_PARTS: Parts = { l: 2, r: 4, u: 3, d: 2 };

/** The same diagonals (6 and 5) crossing at `phi` degrees. */
export function slantedFigure(phi: number): { figure: PolyFigure; drawnArea: number } {
  const s = NEEDS_PARTS;
  const rad = (phi * Math.PI) / 180;
  const raw: Raw = { A: [-s.l, 0], B: [s.u * Math.cos(rad), s.u * Math.sin(rad)], C: [s.r, 0], D: [-s.d * Math.cos(rad), -s.d * Math.sin(rad)], O: [0, 0] };
  const mark: AngleMark = phi === 90 ? rightAt('O', 'C', 'B') : { at: 'O', from: 'C', to: 'B', value: phi, label: `${phi}°` };
  const corners = (['A', 'B', 'C', 'D'] as const).map((id): XY => [raw[id][0], raw[id][1]]);
  const figure = build(raw, {
    outline: ['A', 'B', 'C', 'D'],
    segments: [{ a: 'A', b: 'C', dashed: true }, { a: 'B', b: 'D', dashed: true }],
    sides: [given('A', 'C', s.l + s.r), given('B', 'D', s.u + s.d)],
    angles: [mark],
    measures: phi === 90 ? [area('given', ((s.l + s.r) * (s.u + s.d)) / 2, [['A', 'B', 'C', 'D']])] : [],
    summary: SUMMARY('diagonals'),
  });
  return { figure, drawnArea: Math.abs(shoelace2(corners)) / 2 };
}
