/**
 * Helpers shared by the G7A-09 triangle and quadrilateral generators: vertex
 * names, figures built from consistent constraints (angles or sides first,
 * coordinates second), marks for asked angles, yes/no and kind questions
 * whose right answer is decided by measuring the drawing, and numeric
 * answers in whole units.
 */
import { rat } from '../rational';
import type { Random } from '../generatorKit';
import { shuffle } from '../generatorKit';
import type { SignedQuestion } from '../question';
import { place, type PlaceOptions, type Raw } from '../polygons/polyBuild';
import type { AngleMark, PolyFigure, PolyPoint, SideMark } from '../polygons/polyModel';
import { dedupeTraps, factory, numeric, type Ctx } from './mulDivKit';
import { choiceOf, type Option } from './algKit';
import { chance, deg, degreeTraps, degreesAnswer, pick, ri } from './angleKit';
import { sound } from './angleSumQuestions';

export { dedupeTraps, numeric, shuffle, choiceOf, sound, chance, deg, degreeTraps, degreesAnswer, pick, ri };
export type { Ctx, Option };

export const K = (name: string): string => `triUnit.${name}`;
export const makeFor = factory;
export type Built = SignedQuestion;

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];

/** Vertex names: often the plain A, B, C, ..., otherwise a random set (in a random order). */
export function vertexNames(random: Random, count: number, plain = 0.45): string[] {
  if (chance(random, plain)) return NAMES.slice(0, count);
  return shuffle(NAMES, random).slice(0, count);
}

/** Moves a figure built on the keys A, B, C, D, ... onto the given names. */
export function rename(raw: Raw, names: string[]): Raw {
  const keys = Object.keys(raw);
  return Object.fromEntries(keys.map((key, index) => [index < names.length ? names[index] : key, raw[key]]));
}

/** Raw coordinates (keys A, B, C, ...) turned into placed points with the given names. */
export function placed(raw: Raw, names: string[], random: Random, options: PlaceOptions = {}): PolyPoint[] {
  return place(rename(raw, names), random, options);
}

/** The name of a polygon as a student writes it: the vertices in a random cyclic order (ABC, BCA, CBA ...). */
export function polygonName(random: Random, ids: string[]): string {
  const start = ri(random, 0, ids.length - 1);
  const turned = [...ids.slice(start), ...ids.slice(0, start)];
  return (chance(random) ? turned : [turned[0], ...turned.slice(1).reverse()]).join('');
}

export const mark = (at: string, from: string, to: string, value: number, extra: Partial<AngleMark> = {}): AngleMark => ({ at, from, to, value, ...extra });

/** The interior angle at a corner of an outline: from the previous to the next vertex, reflex drawn the long way. */
export function corner(outline: string[], at: string, value: number, extra: Partial<AngleMark> = {}): AngleMark {
  const i = outline.indexOf(at);
  return { at, from: outline[(i + outline.length - 1) % outline.length], to: outline[(i + 1) % outline.length], value, interior: true, sweep: value > 180 ? 'long' : 'short', ...extra };
}

/** The angle that is asked for: printed `?` first, its value once answered. */
export function askedMark(m: AngleMark): { shown: AngleMark; revealed: AngleMark } {
  return { shown: { ...m, label: '?', tone: 'warn' }, revealed: { ...m, label: deg(m.value), tone: 'accent' } };
}

export const side = (a: string, b: string, extra: Partial<SideMark> = {}): SideMark => ({ a, b, ...extra });
export const lengthSide = (a: string, b: string, value: number, extra: Partial<SideMark> = {}): SideMark => ({ a, b, label: String(value), value, ...extra });

export const cycle = (ids: string[]): [string, string][] => ids.map((id, i) => [id, ids[(i + 1) % ids.length]]);

export const figure = (points: PolyPoint[], rest: Omit<PolyFigure, 'points'>): PolyFigure => ({ points, ...rest });

export const nameOfAngle = (a: string, v: string, b: string): string => `∠${a}${v}${b}`;
export const ang = (random: Random, a: string, v: string, b: string): string => (chance(random) ? `∠${a}${v}${b}` : `∠${b}${v}${a}`);

export const unitsAnswer = (n: number) => numeric(rat(n), 'decimal');
export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** A yes/no choice whose right answer is passed in (decided by measuring or by arithmetic in the caller). */
export function yesNo(yes: boolean, whyWrong?: { yes?: string; no?: string }, values?: Record<string, string | number>) {
  return {
    response: {
      type: 'choice' as const,
      options: [
        { id: 'yes', labelKey: K('common.yes') },
        { id: 'no', labelKey: K('common.no') },
      ],
      correctIds: [yes ? 'yes' : 'no'],
    },
    traps: [yes ? (whyWrong?.no ? { answer: 'no', messageKey: whyWrong.no, ...(values ? { values } : {}) } : null) : whyWrong?.yes ? { answer: 'yes', messageKey: whyWrong.yes, ...(values ? { values } : {}) } : null].filter(
      (trap): trap is NonNullable<typeof trap> => trap !== null,
    ),
    answerText: yes ? 'yes' : 'no',
  };
}

/** One-answer choice from statements whose truth was decided by the caller (exactly one must hold). */
export interface Claim {
  id: string;
  labelKey: string;
  labelValues?: Record<string, string | number>;
  holds: boolean;
  why?: string;
  whyValues?: Record<string, string | number>;
}

export function claimChoice(claims: Claim[], random: Random) {
  const right = claims.filter((claim) => claim.holds);
  if (right.length !== 1) throw new Error(`expected exactly one true claim, got ${right.length}: ${claims.map((c) => c.id).join(' | ')}`);
  return choiceOf(
    claims.map((claim) => ({ id: claim.id, labelKey: claim.labelKey, labelValues: claim.labelValues, why: claim.why, whyValues: claim.whyValues, right: claim.holds })),
    random,
  );
}

/** A kind-of-angle word for a degree measure. */
export const kindOfAngle = (value: number): 'acute' | 'right' | 'obtuse' => (value < 90 ? 'acute' : value === 90 ? 'right' : 'obtuse');

export const T = (name: string): string => K(`trap.${name}`);