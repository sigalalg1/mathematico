/**
 * Helpers shared by the G7A-12 generators (cuboids and cubes): figures built
 * from the 3D model so that every label states what the model says, units
 * written as text (`cm`, `cm²`, `cm³`), and answers with traps (a wrong answer
 * that comes from a known confusion, such as surface area for volume).
 */
import { rat, type Rational } from '../rational';
import { DIM_TIMES } from '../../i18n/mathOps';
import type { Random } from '../generatorKit';
import { shuffle } from '../generatorKit';
import type { SignedQuestion } from '../question';
import { EDGES, PITCHES, YAWS, type EdgeLabel, type NetDrawing, type NetRect, type SolidFigure, type Vec, type View } from '../solids/solidModel';
import { factory } from './mulDivKit';
import { R, answer, claimChoice, dsp, n, num, traps, type Num, type Wrong } from './areaKit';
import { choiceOf, type Option } from './algKit';
import { sound } from './angleSumQuestions';
import { chance, pick, ri } from './angleKit';

export { R, answer, claimChoice, dsp, n, num, traps, choiceOf, shuffle, sound, chance, pick, ri, rat };
export type { Num, Option, Wrong, Rational, Random };

export const K = (name: string): string => `cuboidUnit.${name}`;
export const T = (name: string): string => K(`trap.${name}`);
export const makeFor = factory;
export type Built = SignedQuestion;
export const SUMMARY = (name: string): string => K(`summary.${name}`);

export interface Ctx {
  random: Random;
  difficulty: 'basic' | 'intermediate' | 'advanced';
  id: string;
}

/** Length unit with its square and cubic forms, as text. */
export interface Units {
  u: string;
  u2: string;
  u3: string;
}
export const unitsOf = (random: Random, metres = 0.15): Units => {
  const u = chance(random, metres) ? 'm' : 'cm';
  return { u, u2: `${u}²`, u3: `${u}³` };
};

/** A view of the box: one of four turns, mostly from above, sometimes from below. */
export const randomView = (random: Random): View => ({ yaw: pick(random, YAWS), pitch: pick(random, [PITCHES[0], PITCHES[0], PITCHES[1]]) });

/** Distinct whole dimensions. */
export function distinctDims(random: Random, min: number, max: number): Vec {
  for (;;) {
    const dims: Vec = [ri(random, min, max), ri(random, min, max), ri(random, min, max)];
    if (new Set(dims).size === 3) return dims;
  }
}

export const edgesOfAxis = (axis: 0 | 1 | 2): string[] => EDGES.filter((edge) => edge.axis === axis).map((edge) => edge.name);

/** One edge of each of the three directions, chosen at random. */
export const oneEdgePerAxis = (random: Random): [string, string, string] => [pick(random, edgesOfAxis(0)), pick(random, edgesOfAxis(1)), pick(random, edgesOfAxis(2))];

export const axisOfEdge = (name: string): 0 | 1 | 2 => EDGES.find((edge) => edge.name === name)!.axis;

export const givenLabel = (edge: string, dims: Vec): EdgeLabel => ({ edge, text: num(dims[axisOfEdge(edge)]), value: dims[axisOfEdge(edge)] });
export const askedLabel = (edge: string, dims: Vec): EdgeLabel => ({ edge, text: '?', value: dims[axisOfEdge(edge)], tone: 'warn' });

export interface BoxOptions {
  labels?: EdgeLabel[];
  shade?: string[];
  hi?: string[];
  letters?: boolean;
  open?: boolean;
  drawDims?: Vec;
  notToScale?: boolean;
  view?: View;
  summary?: string;
  hideHidden?: boolean;
}

/** A cuboid figure of the given dimensions. */
export function boxFigure(random: Random, dims: Vec, options: BoxOptions = {}): SolidFigure {
  return {
    kind: 'box',
    dims,
    view: options.view ?? randomView(random),
    summary: options.summary ?? SUMMARY('cuboid'),
    ...(options.labels ? { edgeLabels: options.labels } : {}),
    ...(options.shade ? { shadeFaces: options.shade } : {}),
    ...(options.hi ? { hiEdges: options.hi } : {}),
    ...(options.letters ? { vertexLetters: true } : {}),
    ...(options.open ? { open: true } : {}),
    ...(options.drawDims ? { drawDims: options.drawDims } : {}),
    ...(options.notToScale ? { notToScale: true } : {}),
    ...(options.hideHidden ? { hideHidden: true } : {}),
  };
}

export const netOf = (rects: NetRect[], extra: Partial<NetDrawing> = {}): NetDrawing => ({ rects, ...extra });
export const netsFigure = (nets: NetDrawing[], summary: string, stacked = false): SolidFigure => ({ kind: 'nets', nets, ...(stacked ? { stacked } : {}), summary: SUMMARY(summary) });

/** The dimensions of a box, `a × b × c`, written with the book's cross (`4×4×4`) in both languages. */
export const dimsText = (dims: Vec): string => dims.map((d) => num(d)).join(` ${DIM_TIMES} `);

/** Shown product: `2 × 3 × 5 = 30` (a dot in Hebrew, as in the book's `V = a · b · c`). */
export const productText = (dims: Vec, value: Num): string => `${dims.map((d) => num(d)).join(' × ')} = ${num(value)}`;

export { yesNo } from './areaKit';
export const optionsOf = (ids: string[], right: string, why: (id: string) => string | undefined, labelKey?: (id: string) => string): Option[] =>
  ids.map((id) => ({ id, right: id === right, why: id === right ? undefined : why(id), ...(labelKey ? { labelKey: labelKey(id) } : {}) }));
