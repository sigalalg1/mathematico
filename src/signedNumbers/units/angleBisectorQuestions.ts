/**
 * G7A-08, the angle bisector. A ray from the vertex that splits an angle into
 * two equal angles. Whether a ray bisects is decided from the facts given
 * (equal marks, equal measures, exact symmetry), never from how the picture
 * looks: some pictures here are nearly symmetric but are not, and some are
 * marked "not to scale".
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { between } from '../angles/angleModel';
import { defineAlgUnit } from './algKit';
import { sound, linear } from './angleSumQuestions';
import {
  K,
  ang,
  chance,
  degreeTraps,
  degreesAnswer,
  degreesOf,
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

const make = makeFor('angleBisector');
const Q = (name: string): string => K(`bis.q.${name}`);
const X = (name: string): string => K(`bis.x.${name}`);
const T = (name: string): string => K(`trap.${name}`);

export const BISECTOR_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['halfFromWhole', 'wholeFromHalf', 'isBisector', 'bisectorWhat', 'halfFromWhole', 'wholeFromHalf'],
  intermediate: ['bisectorExpr', 'nestedBisector', 'enoughFacts', 'foldPaper', 'reasonWhy', 'isBisector'],
  advanced: ['linearBisectors', 'bisectorCombined', 'determinedBis', 'coordSymmetry', 'nestedBisector', 'bisectorExpr'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const BISECTOR_SKILLS: Record<string, string> = {
  halfFromWhole: 'A bisector halves the angle: each part is half of the whole',
  wholeFromHalf: 'Equal marks on two parts: the whole is double a part',
  isBisector: 'Does the ray bisect? Decided from the facts (marks, numbers), not the look',
  bisectorWhat: 'What a bisector is: an angle bisector is not the midpoint of a segment',
  bisectorExpr: 'The two parts are equal expressions in x: solve, then find the angle',
  nestedBisector: 'A bisector of a bisected angle: a quarter, then three quarters',
  enoughFacts: 'Which fact is enough to prove a ray is a bisector',
  foldPaper: 'Folding a paper corner: the crease is the bisector',
  reasonWhy: 'Why equal adjacent parts mean a bisector',
  linearBisectors: 'The bisectors of the two angles of a linear pair meet at 90 degrees',
  bisectorCombined: 'A bisector together with sum and difference of angles',
  determinedBis: 'Enough, not enough, or contradictory information about a bisector',
  coordSymmetry: 'Exact symmetry on the coordinate plane: the line y = x bisects the angle between (a, b) and (b, a)',
};

const even = (random: () => number, difficulty: SignedDifficulty, min: number, max: number): number =>
  difficulty === 'basic' ? 10 * ri(random, Math.ceil(min / 10), Math.floor(max / 10)) : 2 * ri(random, Math.ceil(min / 2), Math.floor(max / 2));

// --- basic -------------------------------------------------------------------------------------------------------------------

function halfFromWhole(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const whole = even(random, difficulty, 50, 170);
    const half = whole / 2;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, whole],
      [
        { from: A, to: B, value: half, label: '?', ticks: 1, level: 0, tone: 'warn' },
        { from: B, to: C, value: half, ticks: 1, level: 0 },
        { from: A, to: C, value: whole, label: deg(whole), level: 1 },
      ],
      { reveal: [{ from: A, to: B, value: half, label: deg(half), ticks: 1, level: 0 }], ask: { from: A, to: B }, summary: 'fan' },
    );
    return make(ctx, 'halfFromWhole', {
      promptKey: Q('halfFromWhole'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), w: deg(whole), part: ang(random, A, v, B) },
      angle,
      response: degreesAnswer(half),
      explanationKey: X('halfFromWhole'),
      explanationValues: { w: deg(whole), half: deg(half) },
      steps: [display(`${whole}° ÷ 2 = ${half}°`)],
      traps: degreeTraps(half, [[whole * 2, T('doubled')], [whole, T('wholeNotHalf')]]),
      answerText: deg(half),
    });
  });
}

function wholeFromHalf(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const half = difficulty === 'basic' ? 5 * ri(random, 5, 17) : ri(random, 25, 87);
    const whole = half * 2;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, whole],
      [
        { from: A, to: B, value: half, label: deg(half), ticks: 1, level: 0 },
        { from: B, to: C, value: half, ticks: 1, level: 0 },
        { from: A, to: C, value: whole, label: '?', level: 1, tone: 'warn' },
      ],
      { reveal: [{ from: A, to: C, value: whole, label: deg(whole), level: 1 }], ask: { from: A, to: C }, summary: 'fan' },
    );
    return make(ctx, 'wholeFromHalf', {
      promptKey: Q('wholeFromHalf'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), part: ang(random, A, v, B), a: deg(half) },
      angle,
      response: degreesAnswer(whole),
      explanationKey: X('wholeFromHalf'),
      explanationValues: { half: deg(half), w: deg(whole) },
      steps: [display(`${half}° × 2 = ${whole}°`)],
      traps: degreeTraps(whole, [[half, T('gaveHalf')], [Math.round(half / 2), T('halvedAgain')]]),
      answerText: deg(whole),
    });
  });
}

type Scenario = 'equal' | 'unequal' | 'unknown';

function isBisector(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const scenario = pick(random, ['equal', 'unequal', 'unknown'] as Scenario[]);
    const a = ri(random, 25, 70);
    const b = scenario === 'equal' ? a : a + pick(random, [-6, -4, 4, 6]);
    // The unequal case is drawn to scale and is close to symmetric on purpose: only the numbers decide.
    const angle =
      scenario === 'unknown'
        ? figureOf(random, v, ids, [0, 45, 90], [{ from: A, to: B, value: 45, label: deg(a), level: 0 }, { from: B, to: C, value: 45, label: '?', level: 0, tone: 'warn' }], { notToScale: true, summary: 'fan' })
        : figureOf(
            random,
            v,
            ids,
            [0, a, a + b],
            [
              { from: A, to: B, value: a, label: deg(a), level: 0 },
              { from: B, to: C, value: b, label: deg(b), level: 0 },
            ],
            { summary: 'fan' },
          );
    const correct = scenario === 'equal' ? 'yes' : scenario === 'unequal' ? 'no' : 'unknown';
    const options = ['yes', 'no', 'unknown'].map((id) => ({ id, labelKey: K(`bis.opt.${id}`) }));
    return make(ctx, 'isBisector', {
      promptKey: Q(`isBisector.${scenario}`),
      promptValues: { ray: `${v}${B}`, whole: `∠${A}${v}${C}`, one: ang(random, A, v, B), two: ang(random, B, v, C), a: deg(a), b: deg(b) },
      angle,
      response: { type: 'choice', options, correctIds: [correct] },
      explanationKey: X(`isBisector.${scenario}`),
      explanationValues: { a: deg(a), b: deg(b) },
      traps: options
        .filter((option) => option.id !== correct)
        .map((option) => ({ answer: option.id, messageKey: T(`bis.${option.id}`) })),
      answerText: correct,
    });
  });
}

function bisectorWhat(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const half = ri(random, 24, 66);
    if (half === 45) throw new Error('keep it away from a right angle');
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, half * 2],
      [
        { from: A, to: B, value: half, ticks: 1, level: 0, fill: true },
        { from: B, to: C, value: half, ticks: 1, level: 0, fill: true },
      ],
      { summary: 'fan' },
    );
    // Each statement about ray OB is decided by measuring the figure.
    const cross = (p: string, q: string, r: string) => {
      const at = (id: string) => angle.rays.find((ray) => ray.id === id)!.deg;
      const point = (id: string) => ({ x: Math.cos((at(id) * Math.PI) / 180), y: Math.sin((at(id) * Math.PI) / 180) });
      const [P, Qp, R] = [point(p), point(q), point(r)];
      return (Qp.x - P.x) * (R.y - P.y) - (Qp.y - P.y) * (R.x - P.x);
    };
    const options: Statement[] = [
      { id: 'angle', labelKey: K('bis.what.angle'), holds: Math.abs(measured(angle, A, B) - measured(angle, B, C)) < 1e-9 },
      { id: 'midpoint', labelKey: K('bis.what.midpoint'), holds: Math.abs(cross(A, C, B)) < 1e-9, why: T('bis.midpoint') },
      { id: 'right', labelKey: K('bis.what.right'), holds: Math.abs(measured(angle, A, B) - 90) < 1e-9, why: T('bis.perpendicular') },
      { id: 'longer', labelKey: K('bis.what.longer'), holds: false, why: T('bis.rayLength') },
    ];
    const picked = statementChoice(options, random);
    return make(ctx, 'bisectorWhat', {
      promptKey: Q('bisectorWhat'),
      promptValues: { ray: `${v}${B}`, whole: `∠${A}${v}${C}` },
      angle,
      response: picked.response,
      explanationKey: X('bisectorWhat'),
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

// --- intermediate --------------------------------------------------------------------------------------------------------

function bisectorExpr(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const p = ri(random, 2, 5);
    const r = ri(random, 1, 4);
    if (p === r) throw new Error('equal coefficients');
    const x = ri(random, 4, 20);
    const half = ri(random, 24, 85);
    const q = half - p * x;
    const s = half - r * x;
    if (q === 0 || s === 0 || Math.abs(q) > 40 || Math.abs(s) > 40) throw new Error('bad numbers');
    const whole = half * 2;
    const askX = chance(random, 0.35);
    const answer = askX ? x : whole;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, whole],
      [
        { from: A, to: B, value: half, label: `(${linear(p, q)})°`, ticks: 1, level: 0, labelRadius: 92 },
        { from: B, to: C, value: half, label: `(${linear(r, s)})°`, ticks: 1, level: 0, labelRadius: 62 },
      ],
      { reveal: [{ from: A, to: C, value: whole, label: deg(whole), level: 1 }], ask: { from: A, to: C }, summary: 'fan' },
    );
    return make(ctx, 'bisectorExpr', {
      promptKey: Q(askX ? 'exprX' : 'exprAngle'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), one: ang(random, A, v, B), two: ang(random, B, v, C), e1: `(${linear(p, q)})°`, e2: `(${linear(r, s)})°` },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askX ? 'exprX' : 'exprAngle'),
      explanationValues: { x, half: deg(half), w: deg(whole) },
      steps: [display(`${linear(p, q)} = ${linear(r, s)}`), display(`x = ${x}`), ...(askX ? [] : [display(`2 × ${half}° = ${whole}°`)])],
      traps: askX ? degreeTraps(x, [[half, T('gaveAngle')]]) : degreeTraps(whole, [[half, T('gaveHalf')], [x, T('gaveX')]]),
      answerText: askX ? String(x) : deg(whole),
    });
  });
}

function nestedBisector(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, D, B, C] = ids;
    const whole = 4 * (difficulty === 'basic' ? 5 * ri(random, 4, 8) : ri(random, 18, 40));
    const quarter = whole / 4;
    const askFirst = chance(random);
    const answer = askFirst ? quarter : 3 * quarter;
    const target: [string, string] = askFirst ? [A, D] : [D, C];
    const angle = figureOf(
      random,
      v,
      ids,
      [0, quarter, whole / 2, whole],
      [
        { from: A, to: D, value: quarter, ticks: 2, level: 0, label: askFirst ? '?' : undefined, tone: askFirst ? 'warn' : undefined },
        { from: D, to: B, value: quarter, ticks: 2, level: 0 },
        { from: B, to: C, value: whole / 2, ticks: 1, level: 0 },
        { from: A, to: C, value: whole, label: deg(whole), level: 1 },
        ...(askFirst ? [] : [{ from: D, to: C, value: 3 * quarter, label: '?', level: 2, tone: 'warn' as const }]),
      ],
      { reveal: [{ from: target[0], to: target[1], value: answer, label: deg(answer), level: askFirst ? 0 : 2 }], ask: { from: target[0], to: target[1] }, summary: 'fan' },
    );
    return make(ctx, 'nestedBisector', {
      promptKey: Q('nestedBisector'),
      promptValues: { first: `${v}${B}`, whole: ang(random, A, v, C), w: deg(whole), second: `${v}${D}`, half: ang(random, A, v, B), target: ang(random, target[0], v, target[1]) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askFirst ? 'nestedQuarter' : 'nestedThree'),
      explanationValues: { w: deg(whole), half: deg(whole / 2), quarter: deg(quarter), three: deg(3 * quarter) },
      steps: [display(`${whole}° ÷ 2 = ${whole / 2}°`), display(`${whole / 2}° ÷ 2 = ${quarter}°`), ...(askFirst ? [] : [display(`${whole}° − ${quarter}° = ${3 * quarter}°`)])],
      traps: degreeTraps(answer, [[whole / 2, T('stoppedAtHalf')], [askFirst ? 3 * quarter : quarter, T('wrongPart')]]),
      answerText: deg(answer),
    });
  });
}

function enoughFacts(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const p = ri(random, 25, 65);
    const angle = figureOf(random, v, ids, [0, 47, 91], [], { notToScale: true, summary: 'fan' });
    // A fact proves the ray is a bisector exactly when it says the two parts are equal (and the ray is inside).
    type Fact = { id: string; labelKey: string; values: Record<string, string>; proves: boolean; why?: string };
    const facts: Fact[] = [
      { id: 'equalNumbers', labelKey: K('bis.fact.equalNumbers'), values: { one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, p: deg(p) }, proves: true },
      { id: 'looks', labelKey: K('bis.fact.looks'), values: { ray: `${v}${B}` }, proves: false, why: T('bis.looksEqual') },
      { id: 'closeNumbers', labelKey: K('bis.fact.closeNumbers'), values: { one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, p: deg(p), q: deg(p + 4) }, proves: p === p + 4, why: T('bis.closeNotEqual') },
      { id: 'acute', labelKey: K('bis.fact.acute'), values: { one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}` }, proves: false, why: T('bis.bothAcute') },
    ];
    const picked = statementChoice(
      facts.map((fact) => ({ id: fact.id, labelKey: fact.labelKey, labelValues: fact.values, holds: fact.proves, why: fact.why })),
      random,
    );
    return make(ctx, 'enoughFacts', {
      promptKey: Q('enoughFacts'),
      promptValues: { ray: `${v}${B}`, whole: `∠${A}${v}${C}` },
      angle,
      response: picked.response,
      explanationKey: X('enoughFacts'),
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function foldPaper(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const whole = even(random, difficulty, 50, 150);
    const half = whole / 2;
    const askCorner = chance(random, 0.35);
    const given = askCorner ? half : whole;
    const answer = askCorner ? whole : half;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, whole],
      [
        { from: A, to: B, value: half, ticks: 1, label: askCorner ? deg(half) : '?', level: 0, tone: askCorner ? undefined : 'warn' },
        { from: B, to: C, value: half, ticks: 1, level: 0 },
        { from: A, to: C, value: whole, label: askCorner ? '?' : deg(whole), level: 1, tone: askCorner ? 'warn' : undefined },
      ],
      {
        reveal: [askCorner ? { from: A, to: C, value: whole, label: deg(whole), level: 1 } : { from: A, to: B, value: half, label: deg(half), ticks: 1, level: 0 }],
        ask: askCorner ? { from: A, to: C } : { from: A, to: B },
        summary: 'fan',
      },
    );
    return make(ctx, 'foldPaper', {
      promptKey: Q(askCorner ? 'foldCorner' : 'foldCrease'),
      promptValues: { given: deg(given), corner: ang(random, A, v, C), crease: `${v}${B}`, part: ang(random, A, v, B) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askCorner ? 'foldCorner' : 'foldCrease'),
      explanationValues: { whole: deg(whole), half: deg(half) },
      steps: [display(askCorner ? `${half}° × 2 = ${whole}°` : `${whole}° ÷ 2 = ${half}°`)],
      traps: degreeTraps(answer, askCorner ? [[half, T('gaveHalf')]] : [[whole, T('wholeNotHalf')], [whole * 2, T('doubled')]]),
      answerText: deg(answer),
    });
  });
}

function reasonWhy(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const half = ri(random, 24, 66);
    const angle = figureOf(random, v, ids, [0, half, half * 2], [
      { from: A, to: B, value: half, label: deg(half), ticks: 1, level: 0 },
      { from: B, to: C, value: half, label: deg(half), ticks: 1, level: 0 },
    ], { summary: 'fan' });
    const picked = statementChoice(
      [
        { id: 'equalParts', labelKey: K('bis.why.equalParts'), holds: true },
        { id: 'looks', labelKey: K('bis.why.looks'), holds: false, why: T('bis.looksEqual') },
        { id: 'touch', labelKey: K('bis.why.touch'), holds: false, why: T('bis.shareArm') },
        { id: 'sum', labelKey: K('bis.why.sum'), holds: false, why: T('bis.sumOnly') },
      ],
      random,
    );
    return make(ctx, 'reasonWhy', {
      promptKey: Q('reasonWhy'),
      promptValues: { ray: `${v}${B}`, whole: `∠${A}${v}${C}`, one: ang(random, A, v, B), two: ang(random, B, v, C), a: deg(half) },
      angle,
      response: picked.response,
      explanationKey: X('reasonWhy'),
      explanationValues: { a: deg(half), w: deg(half * 2) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------------

function linearBisectors(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 5);
    const [A, D, B, E, C] = ids;
    const b = 2 * ri(random, 22, 68);
    const angle = figureOf(
      random,
      v,
      ids,
      [0, b / 2, b, 90 + b / 2, 180],
      [
        { from: A, to: D, value: b / 2, ticks: 1, level: 0 },
        { from: D, to: B, value: b / 2, ticks: 1, level: 0 },
        { from: B, to: E, value: 90 - b / 2, ticks: 2, level: 0 },
        { from: E, to: C, value: 90 - b / 2, ticks: 2, level: 0 },
        { from: A, to: B, value: b, label: deg(b), level: 1 },
        { from: D, to: E, value: 90, label: '?', level: 2, tone: 'warn' },
      ],
      { opposite: [[A, C]], reveal: [{ from: D, to: E, value: 90, right: true, level: 2 }], ask: { from: D, to: E }, summary: 'line' },
    );
    return make(ctx, 'linearBisectors', {
      promptKey: Q('linearBisectors'),
      promptValues: { line: `${A}${v}${C}`, first: `${v}${D}`, a: ang(random, A, v, B), b: deg(b), second: `${v}${E}`, c: ang(random, B, v, C), target: ang(random, D, v, E) },
      angle,
      response: degreesAnswer(90),
      explanationKey: X('linearBisectors'),
      explanationValues: { b: deg(b), half: deg(b / 2), rest: deg(180 - b), halfRest: deg(90 - b / 2) },
      steps: [display(`${b / 2}° + ${90 - b / 2}° = 90°`)],
      traps: degreeTraps(90, [[b / 2, T('gaveHalf')], [b, T('gaveGiven')], [180 - b, T('gaveOtherAngle')]]),
      answerText: deg(90),
    });
  });
}

function bisectorCombined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, D, C] = ids;
    const half = ri(random, 38, 80);
    const whole = half * 2;
    const d = ri(random, 20, half - 20);
    const answer = half - d;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, half, whole - d, whole],
      [
        { from: A, to: B, value: half, ticks: 1, level: 0 },
        { from: B, to: C, value: half, ticks: 1, level: 1 },
        { from: A, to: C, value: whole, label: deg(whole), level: 2 },
        { from: D, to: C, value: d, label: deg(d), level: 0 },
        { from: B, to: D, value: answer, label: '?', level: 0, tone: 'warn' },
      ],
      { reveal: [{ from: B, to: D, value: answer, label: deg(answer), level: 0 }], ask: { from: B, to: D }, summary: 'fan' },
    );
    return make(ctx, 'bisectorCombined', {
      promptKey: Q('bisectorCombined'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), w: deg(whole), inner: ang(random, D, v, C), d: deg(d), target: ang(random, B, v, D) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X('bisectorCombined'),
      explanationValues: { w: deg(whole), half: deg(half), d: deg(d), answer: deg(answer) },
      steps: [display(`${whole}° ÷ 2 = ${half}°`), display(`${half}° − ${d}° = ${answer}°`)],
      traps: degreeTraps(answer, [[half, T('stoppedAtHalf')], [whole - d, T('forgotHalf')]]),
      answerText: deg(answer),
    });
  });
}

function determinedBis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const verdict = pick(random, ['determined', 'insufficient', 'contradiction'] as const);
    const a = ri(random, 25, 70);
    const angle = figureOf(random, v, ids, [0, 45, 90], [], { notToScale: true, summary: 'fan' });
    const picked = verdictResponse(verdict);
    return make(ctx, 'determinedBis', {
      promptKey: Q(`determinedBis.${verdict}`),
      promptValues: { ray: `${v}${B}`, whole: `∠${A}${v}${C}`, one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, a: deg(a), b: deg(a + ri(random, 5, 15)) },
      angle,
      response: picked.response,
      explanationKey: X(`determinedBis.${verdict}`),
      explanationValues: { a: deg(a), w: deg(2 * a) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function coordSymmetry(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 4, 9);
    const b = ri(random, 1, a - 2);
    const kind = pick(random, ['mirror', 'notMirror', 'offDiagonal'] as const);
    const P = { x: a, y: b };
    const Q2 = kind === 'notMirror' ? { x: b, y: a + ri(random, 1, 3) } : { x: b, y: a };
    const k = ri(random, 3, 8);
    const R = kind === 'offDiagonal' ? { x: k + 1, y: k - ri(random, 1, 2) } : { x: k, y: k };
    const ids = ['P', 'R', 'Q'];
    const degrees = [P, R, Q2].map((point) => degreesOf(point.x, point.y));
    const angle = figureOf(
      random,
      'O',
      ids,
      degrees,
      [],
      { axes: true, summary: 'plane' },
      { turn: false },
    );
    const exact = (p: string, q: string) => between(angle.rays.find((ray) => ray.id === p)!.deg, angle.rays.find((ray) => ray.id === q)!.deg);
    angle.arcs.push(
      { from: 'P', to: 'R', value: exact('P', 'R'), level: 0, fill: true },
      { from: 'R', to: 'Q', value: exact('R', 'Q'), level: 0, fill: true, tone: 'accent' },
    );
    // Decided by measuring the two parts of the drawing, which comes from the coordinates (atan2).
    const bisects =
      Math.abs(exact('P', 'R') - exact('R', 'Q')) < 1e-9 && Math.abs(exact('P', 'R') + exact('R', 'Q') - exact('P', 'Q')) < 1e-9;
    const options = ['yes', 'no'].map((id) => ({ id, labelKey: K(`bis.opt.${id}`) }));
    const correct = bisects ? 'yes' : 'no';
    const pt = (p: { x: number; y: number }) => `(${p.x}, ${p.y})`;
    return make(ctx, 'coordSymmetry', {
      promptKey: Q('coordSymmetry'),
      promptValues: { p: `P${pt(P)}`, q: `Q${pt(Q2)}`, r: `R${pt(R)}`, whole: '∠POQ' },
      angle,
      response: { type: 'choice', options, correctIds: [correct] },
      explanationKey: X(`coordSymmetry.${kind}`),
      explanationValues: { p: pt(P), q: pt(Q2), r: pt(R), a, b },
      traps: [{ answer: bisects ? 'no' : 'yes', messageKey: T(bisects ? 'bis.coordMirror' : kind === 'offDiagonal' ? 'bis.coordOff' : 'bis.coordNotMirror') }],
      answerText: correct,
    });
  });
}

export const bisectorUnit = defineAlgUnit({
  id: 'angleBisector',
  prefix: 'angleUnit.bis',
  unit: 'angleBisector',
  families: BISECTOR_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { halfFromWhole, wholeFromHalf, isBisector, bisectorWhat, bisectorExpr, nestedBisector, enoughFacts, foldPaper, reasonWhy, linearBisectors, bisectorCombined, determinedBis, coordSymmetry },
});

export const bisectorActivity = bisectorUnit.activity;
