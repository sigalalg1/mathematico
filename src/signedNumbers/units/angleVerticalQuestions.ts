/**
 * G7A-08, vertical angles. Two full lines cross: the angles that face each
 * other (their arms are opposite rays) are equal, because each is supplementary
 * to the same angle. Pairs are identified by their rays, never by how the
 * picture is turned, and an angle's value is found in steps whose reasons the
 * student is asked for.
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { areOpposite, type AngleFigure } from '../angles/angleModel';
import { defineAlgUnit } from './algKit';
import { sound, linear } from './angleSumQuestions';
import {
  K,
  ang,
  chance,
  degreeTraps,
  degreesAnswer,
  deg,
  figureOf,
  letters,
  makeFor,
  pick,
  ri,
  shuffle,
  statementChoice,
  verdictResponse,
  type Ctx,
  type Statement,
} from './angleKit';

const make = makeFor('angleVertical');
const Q = (name: string): string => K(`vert.q.${name}`);
const X = (name: string): string => K(`vert.x.${name}`);
const T = (name: string): string => K(`trap.${name}`);

export const VERTICAL_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['oppositeEqual', 'adjacentOfGiven', 'identifyPair', 'whichEqual', 'oppositeEqual', 'adjacentOfGiven'],
  intermediate: ['exprVertical', 'perpendicular', 'sumTwoVertical', 'nonexample', 'reasonStep', 'extraRay'],
  advanced: ['threeLines', 'bisectorVertical', 'determinedVert', 'chainSteps', 'extraRay', 'exprVertical'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const VERTICAL_SKILLS: Record<string, string> = {
  oppositeEqual: 'The angle opposite a given angle is equal to it',
  adjacentOfGiven: 'An angle next to a given angle is its supplement',
  whichEqual: 'Which angle must be equal to a given one (the one facing it)',
  identifyPair: 'Which two angles are vertical (their arms are opposite rays), whatever the turn',
  exprVertical: 'Vertical angles written with x: equal expressions, solve',
  perpendicular: 'One right angle makes all four right angles',
  sumTwoVertical: 'The two equal vertical angles add to a given sum: find the other pair',
  nonexample: 'Two crossing rays that are not full lines: not vertical angles',
  reasonStep: 'The reason vertical angles are equal: a common supplement',
  extraRay: 'A ray through one vertical angle: sum or difference plus vertical',
  threeLines: 'Three lines through one point: six angles from two given',
  bisectorVertical: 'A bisector and its opposite ray',
  determinedVert: 'Enough, not enough, or contradictory information about crossing lines',
  chainSteps: 'Several steps in a row, each with its reason',
};

/** Two angles (each given by its two rays) are vertical: each ray of one is opposite a ray of the other. */
export function isVertical(figure: AngleFigure, first: [string, string], second: [string, string]): boolean {
  return (
    (areOpposite(figure, first[0], second[0]) && areOpposite(figure, first[1], second[1])) ||
    (areOpposite(figure, first[0], second[1]) && areOpposite(figure, first[1], second[0]))
  );
}

/** Lines A-C and B-D crossing at the vertex; the angle AOB is `alpha`. Rays in order: A, B, C, D. */
function crossing(random: () => number, v: string, ids: string[], alpha: number, arcs: Parameters<typeof figureOf>[4], extra: Partial<AngleFigure> = {}, more: { id: string; deg: number }[] = []) {
  const [A, B, C, D] = ids;
  const figure = figureOf(random, v, [A, B, C, D, ...more.map((m) => m.id)], [0, alpha, 180, 180 + alpha, ...more.map((m) => m.deg)], arcs, {
    opposite: [[A, C], [B, D]],
    summary: 'cross',
    ...extra,
  });
  return figure;
}

// --- basic ----------------------------------------------------------------------------------------------------------------------

function oppositeEqual(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = difficulty === 'basic' ? 5 * ri(random, 5, 31) : ri(random, 25, 155);
    if (alpha === 90) throw new Error('avoid the perpendicular case');
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, label: deg(alpha), level: 0 },
      { from: C, to: D, value: alpha, label: '?', level: 0, tone: 'warn' },
    ], { reveal: [{ from: C, to: D, value: alpha, label: deg(alpha), level: 0 }], ask: { from: C, to: D } });
    return make(ctx, 'oppositeEqual', {
      promptKey: Q('oppositeEqual'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), a: deg(alpha), target: ang(random, C, v, D) },
      angle,
      response: degreesAnswer(alpha),
      explanationKey: X('oppositeEqual'),
      explanationValues: { a: deg(alpha), rest: deg(180 - alpha) },
      steps: [display(`${alpha}° = ${alpha}°`)],
      traps: degreeTraps(alpha, [[180 - alpha, T('adjacentValue')], [360 - 2 * alpha, T('restOfCircle')]]),
      answerText: deg(alpha),
    });
  });
}

function adjacentOfGiven(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = difficulty === 'basic' ? 5 * ri(random, 5, 31) : ri(random, 25, 155);
    if (alpha === 90) throw new Error('avoid the perpendicular case');
    const rest = 180 - alpha;
    const target: [string, string] = chance(random) ? [B, C] : [D, A];
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, label: deg(alpha), level: 0 },
      { from: target[0], to: target[1], value: rest, label: '?', level: 0, tone: 'warn' },
    ], { reveal: [{ from: target[0], to: target[1], value: rest, label: deg(rest), level: 0 }], ask: { from: target[0], to: target[1] } });
    return make(ctx, 'adjacentOfGiven', {
      promptKey: Q('adjacentOfGiven'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), a: deg(alpha), target: ang(random, target[0], v, target[1]) },
      angle,
      response: degreesAnswer(rest),
      explanationKey: X('adjacentOfGiven'),
      explanationValues: { a: deg(alpha), rest: deg(rest) },
      steps: [display(`180° − ${alpha}° = ${rest}°`)],
      traps: degreeTraps(rest, [[alpha, T('sameAsGiven')], [360 - alpha, T('fullTurn')]]),
      answerText: deg(rest),
    });
  });
}

function identifyPair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = ri(random, 35, 145);
    if (Math.abs(alpha - 90) < 14) throw new Error('keep the angles different in size');
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, level: 0, fill: true },
      { from: B, to: C, value: 180 - alpha, level: 0 },
      { from: C, to: D, value: alpha, level: 0, fill: true, tone: 'accent' },
      { from: D, to: A, value: 180 - alpha, level: 0 },
    ]);
    const candidates: { first: [string, string]; second: [string, string]; why?: string }[] = [
      { first: [A, B], second: [C, D] },
      { first: [B, C], second: [D, A] },
      { first: [A, B], second: [B, C], why: T('pairAdjacent') },
      { first: [C, D], second: [D, A], why: T('pairAdjacent') },
      { first: [B, C], second: [C, D], why: T('pairAdjacent') },
      { first: [D, A], second: [A, B], why: T('pairAdjacent') },
    ];
    const vertical = pick(random, candidates.slice(0, 2));
    const others = shuffle(candidates.slice(2), random).slice(0, 3);
    const options: Statement[] = [vertical, ...others].map((pair) => ({
      id: `${ang(random, pair.first[0], v, pair.first[1])}, ${ang(random, pair.second[0], v, pair.second[1])}`,
      holds: isVertical(angle, pair.first, pair.second),
      why: pair.why,
    }));
    const picked = statementChoice(options, random);
    return make(ctx, 'identifyPair', {
      promptKey: Q('identifyPair'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}` },
      angle,
      response: picked.response,
      explanationKey: X('identifyPair'),
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function whichEqual(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = ri(random, 35, 145);
    if (Math.abs(alpha - 90) < 14) throw new Error('keep the angles different in size');
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, label: deg(alpha), level: 0, fill: true },
    ]);
    const candidates: [string, string][] = [[B, C], [C, D], [D, A]];
    const options: Statement[] = candidates.map(([x, y]) => ({ id: ang(random, x, v, y), holds: isVertical(angle, [A, B], [x, y]), why: T('pairAdjacent') }));
    const picked = statementChoice(options, random);
    return make(ctx, 'whichEqual', {
      promptKey: Q('whichEqual'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: `∠${A}${v}${B}`, a: deg(alpha) },
      angle,
      response: picked.response,
      explanationKey: X('whichEqual'),
      explanationValues: { one: `∠${A}${v}${B}`, a: deg(alpha) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

// --- intermediate --------------------------------------------------------------------------------------------------------------

function exprVertical(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const x = ri(random, 5, 24);
    const p = ri(random, 2, 5);
    const r = ri(random, 1, 4);
    const alpha = ri(random, 30, 150);
    const q = alpha - p * x;
    const s = alpha - r * x;
    if (p === r || q === 0 || s === 0 || Math.abs(q) > 40 || Math.abs(s) > 40 || alpha === 90) throw new Error('bad numbers');
    const askX = chance(random, 0.4);
    const answer = askX ? x : alpha;
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, label: `(${linear(p, q)})°`, level: 0, labelRadius: 62 },
      { from: C, to: D, value: alpha, label: `(${linear(r, s)})°`, level: 0, labelRadius: 62 },
    ], { ask: { from: A, to: B } });
    return make(ctx, 'exprVertical', {
      promptKey: Q(askX ? 'exprX' : 'exprAngle'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), two: ang(random, C, v, D), e1: `(${linear(p, q)})°`, e2: `(${linear(r, s)})°` },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askX ? 'exprX' : 'exprAngle'),
      explanationValues: { x, a: deg(alpha) },
      steps: [display(`${linear(p, q)} = ${linear(r, s)}`), display(`x = ${x}`), ...(askX ? [] : [display(`${p === 1 ? x : `${p} × ${x}`}${q >= 0 ? ' + ' : ' − '}${Math.abs(q)} = ${alpha}`)])],
      traps: askX ? degreeTraps(x, [[alpha, T('gaveAngle')]]) : degreeTraps(alpha, [[x, T('gaveX')], [180 - alpha, T('adjacentValue')]]),
      answerText: askX ? String(x) : deg(alpha),
    });
  });
}

function perpendicular(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const target = pick(random, [[B, C], [C, D], [D, A]] as [string, string][]);
    const angle = crossing(random, v, ids, 90, [
      { from: A, to: B, value: 90, right: true, level: 0 },
      { from: target[0], to: target[1], value: 90, label: '?', level: 1, tone: 'warn' },
    ], { reveal: [{ from: target[0], to: target[1], value: 90, right: true, level: 1 }], ask: { from: target[0], to: target[1] } });
    return make(ctx, 'perpendicular', {
      promptKey: Q('perpendicular'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), target: ang(random, target[0], v, target[1]) },
      angle,
      response: degreesAnswer(90),
      explanationKey: X('perpendicular'),
      steps: [display('180° − 90° = 90°')],
      traps: degreeTraps(90, [[180, T('gaveSum')], [45, T('halvedAgain')]]),
      answerText: deg(90),
    });
  });
}

function sumTwoVertical(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = ri(random, 25, 155);
    if (alpha === 90) throw new Error('avoid the perpendicular case');
    const sum = 2 * alpha;
    const adjacent = 180 - alpha;
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, level: 0 },
      { from: C, to: D, value: alpha, level: 0 },
      { from: B, to: C, value: adjacent, label: '?', level: 1, tone: 'warn' },
    ], { reveal: [{ from: B, to: C, value: adjacent, label: deg(adjacent), level: 1 }], ask: { from: B, to: C } });
    return make(ctx, 'sumTwoVertical', {
      promptKey: Q('sumTwoVertical'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: `∠${A}${v}${B}`, two: `∠${C}${v}${D}`, sum: deg(sum), target: ang(random, B, v, C) },
      angle,
      response: degreesAnswer(adjacent),
      explanationKey: X('sumTwoVertical'),
      explanationValues: { sum: deg(sum), a: deg(alpha), rest: deg(adjacent) },
      steps: [display(`${sum}° ÷ 2 = ${alpha}°`), display(`180° − ${alpha}° = ${adjacent}°`)],
      traps: degreeTraps(adjacent, [[alpha, T('stoppedAtHalf')], [sum, T('gaveSum')], [180 - sum > 0 ? 180 - sum : 360 - sum, T('subtractedSum')]]),
      answerText: deg(adjacent),
    });
  });
}

function nonexample(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = ri(random, 40, 130);
    const full = chance(random);
    const skew = pick(random, [-9, -7, 7, 9]);
    // A real second line when told so; otherwise the rays OB and OD are only drawn near each other's opposite.
    const angle = figureOf(
      random,
      v,
      [A, B, C, D],
      [0, alpha, 180, 180 + alpha + (full ? 0 : skew)],
      [
        { from: A, to: B, value: alpha, level: 0, fill: true },
        { from: C, to: D, value: alpha + (full ? 0 : skew), level: 0, fill: true, tone: 'accent' },
      ],
      { opposite: full ? [[A, C], [B, D]] : [[A, C]], summary: 'cross' },
    );
    const holds = isVertical(angle, [A, B], [C, D]);
    const options = ['yes', 'no'].map((id) => ({ id, labelKey: K(`vert.opt.${id}`) }));
    const correct = holds ? 'yes' : 'no';
    return make(ctx, 'nonexample', {
      promptKey: Q(full ? 'nonexampleFull' : 'nonexampleOne'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: `∠${A}${v}${B}`, two: `∠${C}${v}${D}` },
      angle,
      response: { type: 'choice', options, correctIds: [correct] },
      explanationKey: X(full ? 'nonexampleFull' : 'nonexampleOne'),
      traps: [{ answer: holds ? 'no' : 'yes', messageKey: T(holds ? 'saidNotVertical' : 'saidVertical') }],
      answerText: correct,
    });
  });
}

function reasonStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const alpha = ri(random, 40, 140);
    if (alpha === 90) throw new Error('avoid the perpendicular case');
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, ticks: 1, level: 0 },
      { from: C, to: D, value: alpha, ticks: 1, level: 0 },
      { from: B, to: C, value: 180 - alpha, ticks: 2, level: 0 },
    ]);
    const picked = statementChoice(
      [
        { id: 'supplement', labelKey: K('vert.why.supplement'), holds: true },
        { id: 'adjacent', labelKey: K('vert.why.adjacent'), holds: false, why: T('vert.notAdjacent') },
        { id: 'looks', labelKey: K('vert.why.looks'), holds: false, why: T('vert.looksEqual') },
        { id: 'sum360', labelKey: K('vert.why.sum360'), holds: false, why: T('vert.notEnough') },
      ],
      random,
    );
    return make(ctx, 'reasonStep', {
      promptKey: Q('reasonStep'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), two: ang(random, C, v, D), mid: ang(random, B, v, C) },
      angle,
      response: picked.response,
      explanationKey: X('reasonStep'),
      explanationValues: { one: `∠${A}${v}${B}`, mid: `∠${B}${v}${C}`, two: `∠${C}${v}${D}` },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function extraRay(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 5);
    const [A, B, C, D, E] = ids;
    const e = ri(random, 22, 60);
    const f = ri(random, 22, 60);
    const alpha = e + f;
    if (alpha === 90 || alpha > 150) throw new Error('bad numbers');
    const angle = crossing(random, v, [A, B, C, D], alpha, [
      { from: A, to: E, value: e, label: deg(e), level: 0 },
      { from: E, to: B, value: f, label: deg(f), level: 0 },
      { from: C, to: D, value: alpha, label: '?', level: 1, tone: 'warn' },
    ], { reveal: [{ from: C, to: D, value: alpha, label: deg(alpha), level: 1 }], ask: { from: C, to: D } }, [{ id: E, deg: e }]);
    const targetName = ang(random, C, v, D);
    return make(ctx, 'extraRay', {
      promptKey: Q('extraRay'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, ray: `${v}${E}`, one: `∠${A}${v}${B}`, first: ang(random, A, v, E), a: deg(e), second: ang(random, E, v, B), b: deg(f), target: targetName },
      angle,
      response: degreesAnswer(alpha),
      explanationKey: X('extraRay'),
      explanationValues: { target: targetName, a: deg(e), b: deg(f), total: deg(alpha) },
      steps: [display(`${e}° + ${f}° = ${alpha}°`)],
      traps: degreeTraps(alpha, [[180 - alpha, T('adjacentValue')], [e, T('onePart')], [f, T('onePart')]]),
      answerText: deg(alpha),
    });
  });
}

// --- advanced ----------------------------------------------------------------------------------------------------------------------

function threeLines(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 6);
    const [A, B, C, D, E, F] = ids;
    const a = ri(random, 22, 70);
    const b = ri(random, 22, 70);
    const c = 180 - a - b;
    if (c < 22) throw new Error('too small');
    // Lines A-D, B-E, C-F. Gaps around the point: a, b, c, a, b, c.
    const degrees = [0, a, a + b, 180, 180 + a, 180 + a + b];
    const pairs: [string, string][] = [[A, D], [B, E], [C, F]];
    const asks = [
      { from: D, to: E, value: a, kind: 'vertical' },
      { from: E, to: F, value: b, kind: 'vertical' },
      { from: C, to: D, value: c, kind: 'rest' },
      { from: F, to: A, value: c, kind: 'vertical' },
    ] as const;
    const ask = pick(random, asks);
    const angle = figureOf(
      random,
      v,
      ids,
      degrees,
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        { from: B, to: C, value: b, label: deg(b), level: 0 },
        { from: ask.from, to: ask.to, value: ask.value, label: '?', level: 0, tone: 'warn' },
      ],
      { opposite: pairs, reveal: [{ from: ask.from, to: ask.to, value: ask.value, label: deg(ask.value), level: 0 }], ask: { from: ask.from, to: ask.to }, summary: 'cross3' },
    );
    return make(ctx, 'threeLines', {
      promptKey: Q('threeLines'),
      promptValues: { l1: `${A}${v}${D}`, l2: `${B}${v}${E}`, l3: `${C}${v}${F}`, one: `∠${A}${v}${B}`, a: deg(a), two: `∠${B}${v}${C}`, b: deg(b), target: ang(random, ask.from, v, ask.to) },
      angle,
      response: degreesAnswer(ask.value),
      explanationKey: X(ask.value === c && ask.kind === 'rest' ? 'threeLinesRest' : ask.value === c ? 'threeLinesVerticalRest' : 'threeLinesVertical'),
      explanationValues: { a: deg(a), b: deg(b), c: deg(c) },
      steps: [display(`180° − ${a}° − ${b}° = ${c}°`)],
      traps: degreeTraps(ask.value, [[a + b, T('gaveSum')], [c, T('wrongOne')], [a, T('wrongOne')], [b, T('wrongOne')], [180 - a - b + a, T('wrongOne')]]),
      answerText: deg(ask.value),
    });
  });
}

function bisectorVertical(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 6);
    const [A, B, C, D, E, F] = ids;
    const alpha = 2 * ri(random, 25, 70);
    const half = alpha / 2;
    const kind = pick(random, ['same', 'supplement'] as const);
    const target: [string, string] = kind === 'same' ? [C, F] : [E, C];
    const answer = kind === 'same' ? half : 180 - half;
    const angle = crossing(random, v, [A, B, C, D], alpha, [
      { from: A, to: E, value: half, ticks: 1, level: 0 },
      { from: E, to: B, value: half, ticks: 1, level: 0 },
      { from: A, to: B, value: alpha, label: deg(alpha), level: 1 },
      { from: target[0], to: target[1], value: answer, label: '?', level: 2, tone: 'warn' },
    ], { opposite: [[A, C], [B, D], [E, F]], reveal: [{ from: target[0], to: target[1], value: answer, label: deg(answer), level: 2 }], ask: { from: target[0], to: target[1] } }, [
      { id: E, deg: half },
      { id: F, deg: 180 + half },
    ]);
    return make(ctx, 'bisectorVertical', {
      promptKey: Q('bisectorVertical'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, ray: `${v}${E}`, whole: ang(random, A, v, B), a: deg(alpha), opp: `${v}${F}`, target: ang(random, target[0], v, target[1]) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(kind === 'same' ? 'bisectorVerticalSame' : 'bisectorVerticalSupplement'),
      explanationValues: { a: deg(alpha), half: deg(half), answer: deg(answer) },
      steps: kind === 'same' ? [display(`${alpha}° ÷ 2 = ${half}°`)] : [display(`${alpha}° ÷ 2 = ${half}°`), display(`180° − ${half}° = ${180 - half}°`)],
      traps: degreeTraps(answer, [[alpha, T('gaveGiven')], [kind === 'same' ? 180 - half : half, T('wrongOne')]]),
      answerText: deg(answer),
    });
  });
}

function determinedVert(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const verdict = pick(random, ['determined', 'insufficient', 'contradiction'] as const);
    const a = ri(random, 35, 145);
    if (a === 90) throw new Error('avoid the perpendicular case');
    const sketch = figureOf(random, v, ids, [0, 60, 180, 240], [], { opposite: [[A, C], [B, D]], notToScale: true, summary: 'cross' });
    const picked = verdictResponse(verdict);
    return make(ctx, 'determinedVert', {
      promptKey: Q(`determinedVert.${verdict}`),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: `∠${A}${v}${B}`, a: deg(a), two: `∠${C}${v}${D}`, b: deg(a + ri(random, 8, 25)), target: `∠${B}${v}${C}` },
      angle: sketch,
      response: picked.response,
      explanationKey: X(`determinedVert.${verdict}`),
      explanationValues: { a: deg(a), rest: deg(180 - a) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function chainSteps(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const x = ri(random, 6, 26);
    const p = ri(random, 1, 4);
    const r = ri(random, 1, 4);
    const alpha = ri(random, 30, 150);
    const rest = 180 - alpha;
    const q = alpha - p * x;
    const s = rest - r * x;
    if (p === r || q === 0 || s === 0 || Math.abs(q) > 40 || Math.abs(s) > 40 || alpha === 90) throw new Error('bad numbers');
    const angle = crossing(random, v, ids, alpha, [
      { from: A, to: B, value: alpha, label: `(${linear(p, q)})°`, level: 0, labelRadius: 78 },
      { from: B, to: C, value: rest, label: `(${linear(r, s)})°`, level: 0, labelRadius: ri(random, 52, 60) },
      { from: C, to: D, value: alpha, label: '?', level: 1, tone: 'warn' },
    ], { reveal: [{ from: C, to: D, value: alpha, label: deg(alpha), level: 1 }], ask: { from: C, to: D } });
    return make(ctx, 'chainSteps', {
      promptKey: Q('chainSteps'),
      promptValues: { l1: `${A}${v}${C}`, l2: `${B}${v}${D}`, one: ang(random, A, v, B), e1: `(${linear(p, q)})°`, two: ang(random, B, v, C), e2: `(${linear(r, s)})°`, target: ang(random, C, v, D) },
      angle,
      response: degreesAnswer(alpha),
      explanationKey: X('chainSteps'),
      explanationValues: { x, a: deg(alpha), rest: deg(rest) },
      steps: [display(`${linear(p, q)} + ${linear(r, s)} = 180`), display(`x = ${x}`), display(`∠${A}${v}${B} = ${alpha}°`), display(`∠${C}${v}${D} = ${alpha}°`)],
      traps: degreeTraps(alpha, [[x, T('gaveX')], [rest, T('adjacentValue')], [alpha + rest, T('gaveSum')]]),
      answerText: deg(alpha),
    });
  });
}

export const verticalUnit = defineAlgUnit({
  id: 'angleVertical',
  prefix: 'angleUnit.vert',
  unit: 'angleVertical',
  families: VERTICAL_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { oppositeEqual, adjacentOfGiven, identifyPair, whichEqual, exprVertical, perpendicular, sumTwoVertical, nonexample, reasonStep, extraRay, threeLines, bisectorVertical, determinedVert, chainSteps },
});

export const verticalActivity = verticalUnit.activity;
