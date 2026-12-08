/**
 * The figures of the G7A-09 lessons, built from the same exact model as the
 * practice (angles and sides first, coordinates second) so that a test can
 * run `figureProblems` over every figure a lesson can show.
 */
import { place, quadFromSplit, triFromAngles, triFromSides, type Raw } from './polyBuild';
import { type AngleMark, type PolyFigure, type SideMark } from './polyModel';

const still = () => 0.5;
const at = (raw: Raw, turn: number, mirror = false) => place(raw, still, { turn, mirror });

const cornerMark = (outline: string[], id: string, value: number, extra: Partial<AngleMark> = {}): AngleMark => {
  const i = outline.indexOf(id);
  return { at: id, from: outline[(i + outline.length - 1) % outline.length], to: outline[(i + 1) % outline.length], value, interior: true, sweep: value > 180 ? 'long' : 'short', ...extra };
};

/** An equilateral triangle of the given side (cm), turned by `turn` degrees: ticks, 60 degree arcs and one length. */
export function equilateralFigure(side: number, turn: number): PolyFigure {
  const outline = ['A', 'B', 'C'];
  return {
    points: at(triFromAngles(60, 60, 60), turn),
    outline,
    sides: [
      { a: 'A', b: 'B', ticks: 1, label: String(side), value: side },
      { a: 'B', b: 'C', ticks: 1 },
      { a: 'C', b: 'A', ticks: 1 },
    ],
    angles: outline.map((id) => cornerMark(outline, id, 60, { label: '60°' })),
    summary: 'triangle',
  };
}

/** A triangle drawn from its three side lengths (cm), each labelled. */
export function sidesFigure(lengths: [number, number, number], turn: number): PolyFigure {
  const outline = ['A', 'B', 'C'];
  const [ab, bc, ca] = lengths;
  const pairs: [string, string][] = [['A', 'B'], ['B', 'C'], ['C', 'A']];
  const sides: SideMark[] = pairs.map(([a, b], i) => ({ a, b, label: String(lengths[i]), value: lengths[i] }));
  return { points: at(triFromSides(bc, ca, ab), turn), outline, sides, angles: [], summary: 'triangle' };
}

/** An isosceles triangle with the apex at A (legs AB and AC), turned by `turn` degrees. */
export function isoFigure(apex: number, turn: number): PolyFigure {
  const base = (180 - apex) / 2;
  const outline = ['A', 'B', 'C'];
  return {
    points: at(triFromAngles(apex, base, base), turn),
    outline,
    sides: [{ a: 'A', b: 'B', ticks: 1 }, { a: 'A', b: 'C', ticks: 1 }],
    angles: [],
    summary: 'triangle',
  };
}

/** A triangle with all three angles labelled. */
export function anglesFigure(angles: [number, number, number], turn: number, hidden?: number): PolyFigure {
  const outline = ['A', 'B', 'C'];
  return {
    points: at(triFromAngles(angles[0], angles[1], angles[2]), turn),
    outline,
    angles: outline.map((id, i) => cornerMark(outline, id, angles[i], { label: i === hidden ? '?' : `${angles[i]}°`, tone: i === hidden ? 'warn' : 'main' })),
    summary: 'triangle',
  };
}

/** A triangle with side AB extended past B to D, the exterior angle at B marked. */
export function exteriorFigure(a: number, b: number, c: number, turn: number): PolyFigure {
  const raw: Raw = triFromAngles(a, b, c);
  raw.D = [raw.B[0] + (raw.B[0] - raw.A[0]) * 0.5, raw.B[1] + (raw.B[1] - raw.A[1]) * 0.5];
  const outline = ['A', 'B', 'C'];
  return {
    points: at(raw, turn),
    outline,
    segments: [{ a: 'B', b: 'D', dashed: true }],
    angles: [cornerMark(outline, 'A', a, { label: `${a}°` }), cornerMark(outline, 'C', c, { label: `${c}°` }), { at: 'B', from: 'C', to: 'D', value: 180 - b, label: `${180 - b}°`, tone: 'accent' }],
    summary: 'exterior',
  };
}

export const CONVEX = [80, 100, 70, 110] as const;
export const CONCAVE = [50, 60, 40, 210] as const;

/** The two lesson quadrilaterals, ABCD, with the diagonal BD interior. `show` chooses which diagonals are drawn. */
export function quadFigure(kind: 'convex' | 'concave', show: 'none' | 'AC' | 'BD' | 'both', turn: number): PolyFigure {
  const [a, b, c, d] = kind === 'convex' ? CONVEX : CONCAVE;
  const [p, q] = kind === 'convex' ? [45, 55] : [30, 30];
  const raw = quadFromSplit(a, p, 180 - a - p, c, q, 180 - c - q);
  const outline = ['A', 'B', 'C', 'D'];
  const segments = [...(show === 'AC' || show === 'both' ? [{ a: 'A', b: 'C', dashed: true }] : []), ...(show === 'BD' || show === 'both' ? [{ a: 'B', b: 'D', dashed: true }] : [])];
  return {
    points: at(raw, turn),
    outline,
    segments,
    angles: [a, b, c, d].map((value, i) => cornerMark(outline, outline[i], value, { label: `${value}°` })),
    summary: kind === 'convex' ? 'quad' : 'concave',
  };
}

/** The same four points as the convex quadrilateral, joined in the order A, C, B, D: the sides cross. */
export function bowtieFigure(turn: number): PolyFigure {
  const [a, , c] = CONVEX;
  const raw = quadFromSplit(a, 45, 180 - a - 45, c, 55, 180 - c - 55);
  return { points: at(raw, turn), outline: ['A', 'C', 'B', 'D'], crossing: true, angles: [], summary: 'bowtie' };
}
