/**
 * Helpers shared by the G7A-10 generators (congruence, translation, reflection,
 * rotation): scenes drawn on the coordinate plane from exact points, answers
 * for a point, a list of points or a choice, and the wording of a shift or a
 * turn. Every right answer is computed by the exact motion model, never typed in.
 */
import { formatRational, rat, toNumber, type Rational } from '../rational';
import { display } from '../exprTree';
import type { Random } from '../generatorKit';
import { shuffle } from '../generatorKit';
import type { PointsResponse, SignedQuestion, Trap } from '../question';
import { encodePoints, pt, ptEq, ptText, type PlaneFigure, type PlaneLayer, type PlanePoint, type PlanePolygon, type PlaneSegment, type Pt } from '../plane/planeModel';
import { applyMotion, lineEnds, lineText, type MirrorLine, type Motion, type Turns } from '../transform/motionModel';
import { dedupeTraps, factory, numeric, type Ctx } from './mulDivKit';
import { choiceOf, type Option } from './algKit';
import { multiOf, planeFor } from './planeKit';

export { dedupeTraps, numeric, shuffle, choiceOf, multiOf };
export type { Ctx, Option };

export const K = (name: string): string => `transUnit.${name}`;
export const makeFor = factory;
export const T = (name: string): string => K(`trap.${name}`);

export const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];
export const chance = (random: Random, p = 0.5): boolean => random() < p;

/** The prime mark that names an image: A becomes A′. */
export const PRIME = '′';
export const prime = (name: string): string => `${name}${PRIME}`;
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Tries a builder until it stops rejecting its own random draw (it throws), then returns what it built. */
export function retry<T>(build: () => T, tries = 300): T {
  let last: unknown;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      return build();
    } catch (error) {
      last = error;
    }
  }
  throw last instanceof Error ? last : new Error('retry failed');
}

export const fail = (message: string): never => {
  throw new Error(message);
};

// --- text -----------------------------------------------------------------------------------------------------------------

export const num = (value: number | Rational): string => display(formatRational(typeof value === 'number' ? rat(value) : value));
/** A point as maths text: `(-3, 4)` with real minus signs. */
export const ptT = (p: Pt): string => display(ptText(p));
export const named = (name: string, p: Pt): string => `${name}${ptT(p)}`;
export const mathLine = (line: MirrorLine): string => display(lineText(line));
export const degreesOf = (turns: Turns): number => turns * 90;

/** Phrase keys for a shift: `{{h}} to the right and {{v}} up`, or one direction when the other part is zero. */
export function moveKey(dx: number, dy: number, base = 'common.move'): { key: string; values: Record<string, number> } {
  const h = Math.abs(dx);
  const v = Math.abs(dy);
  if (dy === 0) return { key: K(`${base}.${dx > 0 ? 'right' : 'left'}`), values: { h } };
  if (dx === 0) return { key: K(`${base}.${dy > 0 ? 'up' : 'down'}`), values: { v } };
  return { key: K(`${base}.${dx > 0 ? 'right' : 'left'}${dy > 0 ? 'Up' : 'Down'}`), values: { h, v } };
}

/** Phrase key for a turn: `90° counterclockwise` and so on. */
export const turnKey = (turns: Turns): string => K(`common.turn.t${turns}`);

export const allInside = (points: Pt[], limit: number): boolean => points.every((p) => Math.abs(toNumber(p.x)) <= limit && Math.abs(toNumber(p.y)) <= limit);

// --- scenes on the plane ------------------------------------------------------------------------------------------------

type Tone = 'main' | 'alt' | 'accent';

export interface SceneShape {
  poly: Pt[];
  tone?: Tone;
  /** Written inside the shape (a shape's own name). */
  label?: string;
  /** Names of the corners: draws a labelled dot at each. */
  names?: string[];
  /** Tint the inside. */
  tint?: boolean;
}

export interface SceneLayer {
  shapes?: SceneShape[];
  points?: PlanePoint[];
  segments?: PlaneSegment[];
}

export interface SceneSpec extends SceneLayer {
  /** A mirror line drawn right across the plane. */
  line?: MirrorLine;
  /** A centre of rotation (a ring with a C). */
  center?: Pt;
  /** The name written beside the centre (default C; O for the origin). */
  centerLabel?: string;
  reveal?: SceneLayer;
  /** Points the plane must have room for, though they are not drawn. */
  alsoFit?: Pt[];
  summary?: string;
  minIntervals?: number;
  /** Keep the origin on the axes (default). `false` for a picture of shapes on grid paper, away from the origin. */
  zero?: boolean;
}

const polygonOf = (shape: SceneShape): PlanePolygon => ({ vertices: shape.poly, tone: shape.tone ?? 'main', ...(shape.tint ? { tint: true } : {}), ...(shape.label ? { label: shape.label } : {}) });

function layerOf(layer: SceneLayer, extraPoints: PlanePoint[] = []): PlaneLayer {
  const dots: PlanePoint[] = [];
  for (const shape of layer.shapes ?? []) (shape.names ?? []).forEach((name, i) => dots.push({ id: name, at: shape.poly[i], label: name, tone: shape.tone ?? 'main' }));
  return {
    polygons: (layer.shapes ?? []).map(polygonOf),
    points: [...dots, ...(layer.points ?? []), ...extraPoints],
    segments: layer.segments ?? [],
  };
}

/** A plane drawn to hold everything in the scene, one grid square per interval on both axes. */
export function scene(spec: SceneSpec): PlaneFigure {
  const centerName = spec.centerLabel ?? 'C';
  const center: PlanePoint[] = spec.center ? [{ id: centerName, at: spec.center, label: centerName, ring: true, tone: 'accent' }] : [];
  const layer = layerOf(spec, center);
  const reveal = spec.reveal ? layerOf(spec.reveal) : undefined;
  const base = planeFor(layer, reveal, { alsoFit: spec.alsoFit, pad: 1, zero: spec.zero, minIntervals: spec.minIntervals ?? 8, summary: spec.summary ?? 'generic' });
  if (!spec.line) return base;
  const box = { x1: toNumber(base.x.min), x2: toNumber(base.x.max), y1: toNumber(base.y.min), y2: toNumber(base.y.max) };
  const [from, to] = lineEnds(spec.line, box);
  return { ...base, segments: [...(base.segments ?? []), { from, to, tone: 'accent', dimension: true }] };
}

export const vertexDots = (poly: Pt[], names: string[], tone: Tone = 'main'): PlanePoint[] => poly.map((at, i) => ({ id: names[i], at, label: names[i], tone }));

// --- answers ---------------------------------------------------------------------------------------------------------------

export type WrongPoint = [Pt | null, string, Record<string, string | number>?];

/** Wrong points a student could give, each with the idea behind it; the right point and repeats are dropped. */
export function pointTraps(right: Pt[], wrong: WrongPoint[]): Trap[] {
  const rightKey = encodePoints(right);
  const traps: Trap[] = [];
  for (const [p, messageKey, values] of wrong) {
    if (!p) continue;
    const answer = encodePoints([p]);
    if (answer === rightKey || traps.some((trap) => trap.answer === answer)) continue;
    traps.push({ answer, messageKey, ...(values ? { values } : {}) });
  }
  return traps;
}

/** One point, typed or tapped on the plane; any point equal to `p` is right. */
export function pointAnswer(p: Pt, wrong: WrongPoint[] = []): { response: PointsResponse; traps: Trap[]; answerText: string } {
  return {
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p], tap: true },
    traps: pointTraps([p], wrong),
    answerText: ptText(p),
  };
}

/** A point typed as a pair that is not a place on the plane (a shift: right and up), so the plane is not tappable. */
export function vectorAnswer(v: Pt, wrong: WrongPoint[] = []): { response: PointsResponse; traps: Trap[]; answerText: string } {
  return {
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [v] }, example: [v] },
    traps: pointTraps([v], wrong),
    answerText: ptText(v),
  };
}

/** One point, any of several equally valid points. */
export function anyPointAnswer(valid: Pt[], wrong: WrongPoint[] = []): { response: PointsResponse; traps: Trap[]; answerText: string } {
  return {
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: valid }, example: [valid[0]], tap: true },
    traps: pointTraps(valid.length === 1 ? valid : [], wrong.filter(([p]) => !p || !valid.some((v) => ptEq(v, p)))),
    answerText: ptText(valid[0]),
  };
}

/** The corners of a shape, typed in any order and starting anywhere. */
export function shapeAnswer(poly: Pt[]): { response: PointsResponse; traps: Trap[]; answerText: string } {
  return {
    response: { type: 'points', mode: 'list', count: poly.length, shape: { kind: 'sameCycle', vertices: poly }, example: poly },
    traps: [],
    answerText: poly.map(ptText).join(' '),
  };
}

/** Several points in any order (a set). */
export function setAnswer(points: Pt[]): { response: PointsResponse; traps: Trap[]; answerText: string } {
  return { response: { type: 'points', mode: 'set', solutions: points, example: points }, traps: [], answerText: points.map(ptText).join(' ') };
}

// --- random motions --------------------------------------------------------------------------------------------------------

export interface MotionOptions {
  /** Every corner of the image must stay within this many units of the origin. */
  limit?: number;
  /** Mirror lines through the origin only (the axes and the two diagonals through it) / a centre at the origin only. */
  atOrigin?: boolean;
  /** Allow the two grid diagonals as mirror lines. */
  diagonals?: boolean;
  /** Allow a mirror line at a half-integer value (`x = 1/2` style) now and then. */
  halves?: boolean;
  /** Only mirror lines that do not cut the shape (the picture and its image do not overlap). */
  clear?: boolean;
}

export type MotionName = Motion['kind'];

/** A random motion of the given kind whose image of `pre` stays inside the plane limit and is a different place. */
export function randomMotion(random: Random, kind: MotionName, pre: Pt[], options: MotionOptions = {}): Motion {
  const limit = options.limit ?? 8;
  return retry(() => {
    let motion: Motion;
    if (kind === 'translate') {
      motion = { kind, dx: rat(ri(random, -6, 6)), dy: rat(ri(random, -6, 6)) };
      if (Math.abs(motion.dx.n) + Math.abs(motion.dy.n) < 2) return fail('shift too small');
    } else if (kind === 'reflect') {
      const choices: MirrorLine['kind'][] = options.diagonals ? ['h', 'v', 'up', 'down'] : ['h', 'v'];
      const lineKind = pick(random, choices);
      const half = options.halves && (lineKind === 'h' || lineKind === 'v') && chance(random, 0.4);
      const c = options.atOrigin ? rat(0) : half ? rat(2 * ri(random, -3, 2) + 1, 2) : rat(ri(random, -4, 4));
      motion = { kind, line: { kind: lineKind, c } };
    } else {
      const turns = pick(random, [1, 2, 3] as const);
      motion = { kind, turns, center: options.atOrigin ? pt(0, 0) : pt(ri(random, -3, 3), ri(random, -3, 3)) };
    }
    const image = pre.map((p) => applyMotion(motion, p));
    if (!allInside(image, limit)) return fail('image leaves the plane');
    if (pre.every((p, i) => ptEq(p, image[i]))) return fail('nothing moved');
    if (options.clear && motion.kind === 'reflect') {
      // A shape must lie wholly on one side of the mirror line: every corner has the same side.
      const sides = pre.map((p) => sideOf(motion.kind === 'reflect' ? motion.line : { kind: 'v', c: rat(0) }, p));
      if (new Set(sides).size > 1 || sides[0] === 0) return fail('the mirror line cuts the shape');
    }
    return motion;
  });
}

/** Which side of a mirror line a point is on: -1, 0 (on it) or 1. */
export function sideOf(line: MirrorLine, p: Pt): -1 | 0 | 1 {
  const diff =
    line.kind === 'h' ? toNumber(p.y) - toNumber(line.c) : line.kind === 'v' ? toNumber(p.x) - toNumber(line.c) : line.kind === 'up' ? toNumber(p.y) - toNumber(p.x) - toNumber(line.c) : toNumber(p.y) + toNumber(p.x) - toNumber(line.c);
  return diff < 0 ? -1 : diff > 0 ? 1 : 0;
}

export const same = (a: Pt, b: Pt): boolean => ptEq(a, b);
export const P = (x: number, y: number): Pt => pt(x, y);

export type Built = SignedQuestion;
export { planeFor };
