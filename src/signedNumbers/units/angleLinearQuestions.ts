/**
 * G7A-08, adjacent supplementary angles (a linear pair). Two angles with a
 * common vertex and a common arm whose other arms are opposite rays. The
 * definition is applied to the figure's rays (not to a sum of 180), so two
 * angles that merely add up to 180 are never called a linear pair unless they
 * are adjacent.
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
  measured,
  pick,
  ri,
  statementChoice,
  verdictResponse,
  type Ctx,
  type Statement,
} from './angleKit';

const make = makeFor('angleLinear');
const Q = (name: string): string => K(`lin.q.${name}`);
const X = (name: string): string => K(`lin.x.${name}`);
const T = (name: string): string => K(`trap.${name}`);

export const LINEAR_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['supplement', 'isLinearPair', 'equalPair', 'roadContext', 'supplement', 'isLinearPair'],
  intermediate: ['ratioPair', 'exprPair', 'compareKind', 'possible', 'reverseConstraint', 'roadContext'],
  advanced: ['bisectorHalf', 'notAdjacent', 'threeRaysLine', 'determinedLinear', 'halvesProof', 'exprPair'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const LINEAR_SKILLS: Record<string, string> = {
  supplement: 'The supplement: the other angle of a linear pair is 180 minus the first',
  isLinearPair: 'Which two angles are a linear pair (common arm, other arms opposite), with extra rays',
  equalPair: 'Equal angles of a linear pair are right angles',
  roadContext: 'Road, sign and hinge contexts: the angle on the other side of a straight line',
  ratioPair: 'A linear pair in a given ratio',
  exprPair: 'The angles of a linear pair written with x: solve, then find the angle',
  compareKind: 'If one angle of a linear pair is acute, the other is obtuse',
  possible: 'Can angles of these sizes be a linear pair',
  reverseConstraint: 'One angle is bigger by k, or k times as big as the other',
  bisectorHalf: 'A bisector of one angle of a linear pair: the angle from it to the far arm',
  notAdjacent: 'Angles that add up to 180 but are not adjacent are not a linear pair',
  threeRaysLine: 'Several rays on one side of a straight line: the angles add up to 180',
  determinedLinear: 'Enough, not enough, or contradictory information on a straight line',
  halvesProof: 'Why the bisectors of a linear pair are perpendicular: halves of 180',
};

/** Two angles (each given by its two rays) are a linear pair: one common ray, the other rays opposite. */
export function isLinearPair(figure: AngleFigure, first: [string, string], second: [string, string]): boolean {
  const common = first.filter((ray) => second.includes(ray));
  if (common.length !== 1) return false;
  const others = [first.find((ray) => ray !== common[0])!, second.find((ray) => ray !== common[0])!];
  return areOpposite(figure, others[0], others[1]);
}

const nameOf = (random: () => number, v: string, [a, b]: [string, string]) => ang(random, a, v, b);

/** The line A-O-C with ray B above it. */
function lineFigure(random: () => number, v: string, ids: string[], b: number, arcs: Parameters<typeof figureOf>[4], extra: Partial<AngleFigure> = {}) {
  const [A, B, C] = ids;
  return figureOf(random, v, [A, B, C], [0, b, 180], arcs, { opposite: [[A, C]], summary: 'line', ...extra });
}

// --- basic ----------------------------------------------------------------------------------------------------------------------

function supplementQuestion(ctx: Ctx, family: string, contextKey?: string): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const b = difficulty === 'basic' ? 5 * ri(random, 4, 34) : ri(random, 21, 159);
    if (b === 90) throw new Error('avoid the symmetric case');
    const rest = 180 - b;
    const angle = lineFigure(random, v, ids, b, [
      { from: A, to: B, value: b, label: deg(b), level: 0 },
      { from: B, to: C, value: rest, label: '?', level: 0, tone: 'warn' },
    ], { reveal: [{ from: B, to: C, value: rest, label: deg(rest), level: 0 }], ask: { from: B, to: C } });
    return make(ctx, family, {
      promptKey: Q(contextKey ? `road.${contextKey}` : 'supplement'),
      promptValues: { line: `${A}${v}${C}`, ray: `${v}${B}`, one: ang(random, A, v, B), a: deg(b), other: ang(random, B, v, C) },
      angle,
      response: degreesAnswer(rest),
      explanationKey: X(contextKey ? `road.${contextKey}` : 'supplement'),
      explanationValues: { a: deg(b), rest: deg(rest) },
      steps: [display(`180° − ${b}° = ${rest}°`)],
      traps: degreeTraps(rest, [[b < 90 ? 90 - b : 360 - b, T('complementInstead')], [b, T('sameAngle')], [360 - b, T('fullTurn')]]),
      answerText: deg(rest),
    });
  });
}

const supplement = (ctx: Ctx) => supplementQuestion(ctx, 'supplement');
const ROADS = ['junction', 'sign', 'door'] as const;
const roadContext = (ctx: Ctx) => supplementQuestion(ctx, 'roadContext', pick(ctx.random, ROADS));

function isLinearPairQuestion(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const b = ri(random, 35, 145);
    const d = ri(random, 35, 145);
    if (Math.abs(b - d) < 12 || Math.abs(b + d - 180) < 12) throw new Error('keep the figure readable');
    const angle = figureOf(
      random,
      v,
      [A, B, C, D],
      [0, b, 180, 180 + d],
      [
        { from: A, to: B, value: b, level: 0, fill: true },
        { from: B, to: C, value: 180 - b, level: 0 },
        { from: C, to: D, value: d, level: 0, fill: true, tone: 'accent' },
        { from: D, to: A, value: 180 - d, level: 0 },
      ],
      { opposite: [[A, C]], summary: 'line' },
    );
    const pairs: { id: string; first: [string, string]; second: [string, string]; why?: string }[] = [
      { id: 'p1', first: [A, B], second: [B, C] },
      { id: 'p2', first: [B, C], second: [C, D], why: T('pairNotOpposite') },
      { id: 'p3', first: [A, B], second: [C, D], why: T('pairNoCommonArm') },
      { id: 'p4', first: [D, A], second: [A, B], why: T('pairNotOpposite') },
    ];
    const swap = chance(random);
    const options: Statement[] = pairs.map((pair) => {
      const text = `${nameOf(random, v, swap ? pair.second : pair.first)}, ${nameOf(random, v, swap ? pair.first : pair.second)}`;
      return { id: text, holds: isLinearPair(angle, pair.first, pair.second), why: pair.why };
    });
    const picked = statementChoice(options, random);
    return make(ctx, 'isLinearPair', {
      promptKey: Q('isLinearPair'),
      promptValues: { line: `${A}${v}${C}` },
      angle,
      response: picked.response,
      explanationKey: X('isLinearPair'),
      explanationValues: { line: `${A}${v}${C}` },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function equalPair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const angle = lineFigure(random, v, ids, 90, [
      { from: A, to: B, value: 90, ticks: 1, label: '?', level: 0, tone: 'warn' },
      { from: B, to: C, value: 90, ticks: 1, level: 0 },
    ], { reveal: [{ from: A, to: B, value: 90, right: true, level: 0 }], ask: { from: A, to: B } });
    return make(ctx, 'equalPair', {
      promptKey: Q('equalPair'),
      promptValues: { line: `${A}${v}${C}`, one: ang(random, A, v, B), two: ang(random, B, v, C) },
      angle,
      response: degreesAnswer(90),
      explanationKey: X('equalPair'),
      steps: [display('180° ÷ 2 = 90°')],
      traps: degreeTraps(90, [[180, T('gaveSum')], [45, T('halvedAgain')]]),
      answerText: deg(90),
    });
  });
}

// --- intermediate ------------------------------------------------------------------------------------------------------

const RATIOS: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 5], [4, 5], [2, 7], [3, 7], [5, 7], [1, 8], [3, 2], [5, 4], [7, 2]];

function ratioPair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const [m, n] = pick(random, RATIOS);
    if (180 % (m + n) !== 0) throw new Error('not a whole number of degrees');
    const unit = 180 / (m + n);
    const first = m * unit;
    const second = n * unit;
    if (first === second) throw new Error('equal');
    const askLarger = chance(random);
    const answer = askLarger ? Math.max(first, second) : Math.min(first, second);
    const target: [string, string] = (first > second) === askLarger ? [A, B] : [B, C];
    const angle = lineFigure(random, v, ids, first, [
      { from: A, to: B, value: first, level: 0, label: target[0] === A ? '?' : undefined, tone: target[0] === A ? 'warn' : undefined },
      { from: B, to: C, value: second, level: 0, label: target[0] === B ? '?' : undefined, tone: target[0] === B ? 'warn' : undefined },
    ], { reveal: [{ from: target[0], to: target[1], value: answer, label: deg(answer), level: 0 }], ask: { from: target[0], to: target[1] } });
    return make(ctx, 'ratioPair', {
      promptKey: Q(askLarger ? 'ratioLarger' : 'ratioSmaller'),
      promptValues: { line: `${A}${v}${C}`, one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, m, n },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X('ratioPair'),
      explanationValues: { parts: m + n, unit: deg(unit), first: deg(first), second: deg(second) },
      steps: [display(`${m} + ${n} = ${m + n}`), display(`180° ÷ ${m + n} = ${unit}°`), display(`${askLarger ? Math.max(m, n) : Math.min(m, n)} × ${unit}° = ${answer}°`)],
      traps: degreeTraps(answer, [[unit, T('onePart')], [askLarger ? Math.min(first, second) : Math.max(first, second), T('otherAngle')], [Math.round(180 / 2), T('splitEvenly')]]),
      answerText: deg(answer),
    });
  });
}

function exprPair(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const x = ri(random, 6, 28);
    const p = ri(random, 1, 4);
    const r = ri(random, 1, 4);
    const first = ri(random, 25, 120);
    const second = 180 - first;
    const q = first - p * x;
    const s = second - r * x;
    if (p === r || q === 0 || s === 0 || Math.abs(q) > 40 || Math.abs(s) > 40 || second < 25 || first === second) throw new Error('bad numbers');
    const askX = chance(random, 0.4);
    const answer = askX ? x : Math.max(first, second);
    const target: [string, string] = first >= second ? [A, B] : [B, C];
    const angle = lineFigure(random, v, ids, first, [
      { from: A, to: B, value: first, label: `(${linear(p, q)})°`, level: 0, labelRadius: 92 },
      { from: B, to: C, value: second, label: `(${linear(r, s)})°`, level: 0, labelRadius: ri(random, 58, 66) },
    ], { ask: { from: target[0], to: target[1] } });
    return make(ctx, 'exprPair', {
      promptKey: Q(askX ? 'exprX' : 'exprLarger'),
      promptValues: { line: `${A}${v}${C}`, one: ang(random, A, v, B), two: ang(random, B, v, C), e1: `(${linear(p, q)})°`, e2: `(${linear(r, s)})°` },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askX ? 'exprX' : 'exprLarger'),
      explanationValues: { x, first: deg(first), second: deg(second) },
      steps: [
        display(`${linear(p, q)} + ${linear(r, s)} = 180`),
        display(`${p + r}x ${q + s >= 0 ? '+' : '−'} ${Math.abs(q + s)} = 180`),
        display(`x = ${x}`),
      ],
      traps: askX ? degreeTraps(x, [[first, T('gaveAngle')], [second, T('gaveAngle')]]) : degreeTraps(answer, [[x, T('gaveX')], [Math.min(first, second), T('otherAngle')]]),
      answerText: askX ? String(x) : deg(answer),
    });
  });
}

function compareKind(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const given = pick(random, ['acute', 'obtuse', 'right'] as const);
    const b = given === 'acute' ? ri(random, 22, 80) : given === 'obtuse' ? ri(random, 100, 158) : 90;
    const answerKind = b < 90 ? 'obtuse' : b > 90 ? 'acute' : 'right';
    const kinds = ['acute', 'right', 'obtuse', 'unknown'];
    const angle = lineFigure(random, v, ids, b, [
      { from: A, to: B, value: b, level: 0, fill: true, ...(b === 90 ? { right: true } : {}) },
      { from: B, to: C, value: 180 - b, level: 0 },
    ], { ask: { from: B, to: C } });
    return make(ctx, 'compareKind', {
      promptKey: Q('compareKind'),
      promptValues: { line: `${A}${v}${C}`, one: ang(random, A, v, B), other: ang(random, B, v, C) },
      promptRefs: { kind: { key: K(`common.kindIs.${given}`) } },
      angle,
      response: { type: 'choice', options: kinds.map((id) => ({ id, labelKey: K(`common.kind.${id}`) })), correctIds: [answerKind] },
      explanationKey: X(`compareKind.${answerKind}`),
      traps: kinds.filter((id) => id !== answerKind).map((id) => ({ answer: id, messageKey: T(id === 'unknown' ? 'saidUnknownKind' : id === given ? 'sameKind' : 'wrongKind') })),
      answerText: answerKind,
    });
  });
}

function possible(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, , C] = ids;
    const yes = chance(random);
    const p = ri(random, 25, 155);
    const q = yes ? 180 - p : 180 - p + pick(random, [-20, -15, -10, 10, 15, 20]);
    if (q <= 0 || q >= 180) throw new Error('out of range');
    const holds = p + q === 180;
    const sketch = figureOf(random, v, ids, [0, 60, 180], [], { opposite: [[A, C]], notToScale: true, summary: 'line' });
    const options = ['yes', 'no'].map((id) => ({ id, labelKey: K(`lin.opt.${id}`) }));
    const correct = holds ? 'yes' : 'no';
    return make(ctx, 'possible', {
      promptKey: Q('possible'),
      promptValues: { a: deg(p), b: deg(q) },
      angle: sketch,
      response: { type: 'choice', options, correctIds: [correct] },
      explanationKey: X(holds ? 'possibleYes' : 'possibleNo'),
      explanationValues: { a: deg(p), b: deg(q), sum: deg(p + q) },
      traps: [{ answer: holds ? 'no' : 'yes', messageKey: T(holds ? 'saidNoPossible' : 'saidYesPossible'), values: { sum: deg(p + q) } }],
      answerText: correct,
    });
  });
}

function reverseConstraint(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const byMultiple = chance(random);
    let small: number;
    let big: number;
    let promptKey: string;
    let values: Record<string, string | number>;
    if (byMultiple) {
      const m = pick(random, [2, 3, 4, 5, 8]);
      if (180 % (m + 1) !== 0) throw new Error('not whole');
      small = 180 / (m + 1);
      big = small * m;
      promptKey = Q('times');
      values = { m };
    } else {
      const k = 2 * ri(random, 5, 30);
      small = (180 - k) / 2;
      big = small + k;
      promptKey = Q('more');
      values = { k: deg(k) };
    }
    if (small < 18) throw new Error('too small');
    const askSmall = chance(random);
    const answer = askSmall ? small : big;
    const target: [string, string] = askSmall ? [A, B] : [B, C];
    const angle = lineFigure(random, v, ids, small, [
      { from: A, to: B, value: small, level: 0, label: askSmall ? '?' : undefined, tone: askSmall ? 'warn' : undefined },
      { from: B, to: C, value: big, level: 0, label: askSmall ? undefined : '?', tone: askSmall ? undefined : 'warn' },
    ], { reveal: [{ from: target[0], to: target[1], value: answer, label: deg(answer), level: 0 }], ask: { from: target[0], to: target[1] } });
    return make(ctx, 'reverseConstraint', {
      promptKey,
      promptValues: { line: `${A}${v}${C}`, ...values, small: ang(random, A, v, B), big: ang(random, B, v, C), ask: askSmall ? ang(random, A, v, B) : ang(random, B, v, C) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(byMultiple ? 'times' : 'more'),
      explanationValues: { small: deg(small), big: deg(big) },
      steps: byMultiple ? [display(`${big / small + 1} × ${small}° = 180°`)] : [display(`2 × ${small}° + ${big - small}° = 180°`)],
      traps: degreeTraps(answer, [[askSmall ? big : small, T('otherAngle')], [Math.round(180 / 2), T('splitEvenly')]]),
      answerText: deg(answer),
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------------

function bisectorHalf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, D, B, C] = ids;
    const b = 2 * ri(random, 25, 78);
    const answer = 180 - b / 2;
    const angle = figureOf(
      random,
      v,
      [A, D, B, C],
      [0, b / 2, b, 180],
      [
        { from: A, to: D, value: b / 2, ticks: 1, level: 0 },
        { from: D, to: B, value: b / 2, ticks: 1, level: 0 },
        { from: A, to: B, value: b, label: deg(b), level: 1 },
        { from: D, to: C, value: answer, label: '?', level: 2, tone: 'warn' },
      ],
      { opposite: [[A, C]], reveal: [{ from: D, to: C, value: answer, label: deg(answer), level: 2 }], ask: { from: D, to: C }, summary: 'line' },
    );
    return make(ctx, 'bisectorHalf', {
      promptKey: Q('bisectorHalf'),
      promptValues: { line: `${A}${v}${C}`, ray: `${v}${D}`, whole: ang(random, A, v, B), b: deg(b), target: ang(random, D, v, C) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X('bisectorHalf'),
      explanationValues: { b: deg(b), half: deg(b / 2), answer: deg(answer) },
      steps: [display(`${b}° ÷ 2 = ${b / 2}°`), display(`180° − ${b / 2}° = ${answer}°`)],
      traps: degreeTraps(answer, [[b / 2, T('stoppedAtHalf')], [180 - b, T('forgotHalf')]]),
      answerText: deg(answer),
    });
  });
}

function notAdjacent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const b = ri(random, 35, 145);
    if (Math.abs(b - 90) < 12) throw new Error('keep it away from 90');
    const d = 180 - b;
    // COD is placed so that the two angles add up to 180 but share no arm.
    const angle = figureOf(
      random,
      v,
      [A, B, C, D],
      [0, b, 180, 180 + d],
      [
        { from: A, to: B, value: b, label: deg(b), level: 0 },
        { from: C, to: D, value: d, label: deg(d), level: 0 },
      ],
      { opposite: [[A, C]], summary: 'line' },
    );
    const linear = isLinearPair(angle, [A, B], [C, D]);
    const sumIs180 = measured(angle, A, B) + measured(angle, C, D) === 180;
    if (linear || !sumIs180) throw new Error('not the intended counterexample');
    const options = ['yes', 'no'].map((id) => ({ id, labelKey: K(`lin.opt.${id}`) }));
    return make(ctx, 'notAdjacent', {
      promptKey: Q('notAdjacent'),
      promptValues: { one: `∠${A}${v}${B}`, a: deg(b), two: `∠${C}${v}${D}`, b: deg(d), sum: deg(180) },
      angle,
      response: { type: 'choice', options, correctIds: ['no'] },
      explanationKey: X('notAdjacent'),
      explanationValues: { one: `∠${A}${v}${B}`, two: `∠${C}${v}${D}` },
      traps: [{ answer: 'yes', messageKey: T('sumIsNotEnough') }],
      answerText: 'no',
    });
  });
}

function threeRaysLine(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, D, C] = ids;
    const a = ri(random, 25, 70);
    const b = ri(random, 25, 70);
    const rest = 180 - a - b;
    if (rest < 25) throw new Error('too small');
    const angle = figureOf(
      random,
      v,
      [A, B, D, C],
      [0, a, a + b, 180],
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        { from: B, to: D, value: b, label: deg(b), level: 0 },
        { from: D, to: C, value: rest, label: '?', level: 0, tone: 'warn' },
      ],
      { opposite: [[A, C]], reveal: [{ from: D, to: C, value: rest, label: deg(rest), level: 0 }], ask: { from: D, to: C }, summary: 'line' },
    );
    return make(ctx, 'threeRaysLine', {
      promptKey: Q('threeRaysLine'),
      promptValues: { line: `${A}${v}${C}`, one: `∠${A}${v}${B}`, a: deg(a), two: `∠${B}${v}${D}`, b: deg(b), target: ang(random, D, v, C) },
      angle,
      response: degreesAnswer(rest),
      explanationKey: X('threeRaysLine'),
      explanationValues: { a: deg(a), b: deg(b), rest: deg(rest) },
      steps: [display(`180° − ${a}° − ${b}° = ${rest}°`)],
      traps: degreeTraps(rest, [[180 - a, T('leftOutPart')], [180 - b, T('leftOutPart')], [a + b, T('gaveSum')]]),
      answerText: deg(rest),
    });
  });
}

function determinedLinear(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const verdict = pick(random, ['determined', 'insufficient', 'contradiction'] as const);
    const a = ri(random, 40, 130);
    const b = verdict === 'contradiction' ? 180 - a + pick(random, [-30, -20, 20, 30]) : 180 - a;
    const sketch = figureOf(random, v, ids, [0, 60, 180], [], { opposite: verdict === 'insufficient' ? [] : [[A, C]], notToScale: true, summary: 'line' });
    if (verdict === 'insufficient') sketch.rays[2].deg = (sketch.rays[2].deg + 35) % 360;
    const picked = verdictResponse(verdict);
    return make(ctx, 'determinedLinear', {
      promptKey: Q(`determinedLinear.${verdict}`),
      promptValues: { line: `${A}${v}${C}`, one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, a: deg(a), b: deg(b) },
      angle: sketch,
      response: picked.response,
      explanationKey: X(`determinedLinear.${verdict}`),
      explanationValues: { a: deg(a), b: deg(b), sum: deg(a + b), rest: deg(180 - a) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function halvesProof(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 5);
    const [A, D, B, E, C] = ids;
    const b = 2 * ri(random, 25, 70);
    const angle = figureOf(
      random,
      v,
      [A, D, B, E, C],
      [0, b / 2, b, 90 + b / 2, 180],
      [
        { from: A, to: D, value: b / 2, ticks: 1, level: 0 },
        { from: D, to: B, value: b / 2, ticks: 1, level: 0 },
        { from: B, to: E, value: 90 - b / 2, ticks: 2, level: 0 },
        { from: E, to: C, value: 90 - b / 2, ticks: 2, level: 0 },
      ],
      { opposite: [[A, C]], summary: 'line' },
    );
    const picked = statementChoice(
      [
        { id: 'halves', labelKey: K('lin.why.halves'), holds: true },
        { id: 'looks', labelKey: K('lin.why.looks'), holds: false, why: T('lin.looksRight') },
        { id: 'oneAngle', labelKey: K('lin.why.oneAngle'), holds: false, why: T('lin.onlyWhenEqual') },
        { id: 'whole', labelKey: K('lin.why.whole'), holds: false, why: T('lin.wholeNotHalf') },
      ],
      random,
    );
    return make(ctx, 'halvesProof', {
      promptKey: Q('halvesProof'),
      promptValues: { line: `${A}${v}${C}`, first: `${v}${D}`, a: ang(random, A, v, B), second: `${v}${E}`, c: ang(random, B, v, C), target: ang(random, D, v, E) },
      angle,
      response: picked.response,
      explanationKey: X('halvesProof'),
      explanationValues: { b: deg(b), half: deg(b / 2), rest: deg(90 - b / 2) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

export const linearUnit = defineAlgUnit({
  id: 'angleLinear',
  prefix: 'angleUnit.lin',
  unit: 'angleLinear',
  families: LINEAR_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: {
    supplement,
    isLinearPair: isLinearPairQuestion,
    equalPair,
    roadContext,
    ratioPair,
    exprPair,
    compareKind,
    possible,
    reverseConstraint,
    bisectorHalf,
    notAdjacent,
    threeRaysLine,
    determinedLinear,
    halvesProof,
  },
});

export const linearActivity = linearUnit.activity;
