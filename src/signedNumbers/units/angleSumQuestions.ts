/**
 * G7A-08, sum and difference of angles. Rays around one vertex: an angle can
 * be split into non-overlapping sectors, and its measure is the sum of theirs.
 * Every number in a question is a measure of a real figure: the diagram is
 * drawn to scale from the same rays, the answer is re-measured from it by the
 * tests, and statements about equations are decided by measuring.
 */
import { display } from '../exprTree';
import { assertQuestionIsSound, type Random } from '../generatorKit';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { defineAlgUnit } from './algKit';
import {
  K,
  ang,
  deg,
  degreeTraps,
  degreesAnswer,
  figureOf,
  letters,
  makeFor,
  measured,
  pick,
  ri,
  runningTotals,
  splitTotal,
  statementChoice,
  trueFalse,
  verdictResponse,
  type Verdict,
  type Ctx,
  type Statement,
} from './angleKit';

const make = makeFor('angleSum');
const Q = (name: string): string => K(`sum.q.${name}`);
const X = (name: string): string => K(`sum.x.${name}`);
const T = (name: string): string => K(`trap.${name}`);

export const SUM_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['sumWhole', 'partFromWhole', 'rightStraight', 'nameWhole', 'sumWhole', 'partFromWhole'],
  intermediate: ['chooseEquation', 'overlapCheck', 'threeParts', 'diffTwo', 'hingeTurn', 'rightStraight'],
  advanced: ['eqAlgebra', 'determined', 'errorDiagnosis', 'multiRay', 'eqAlgebra', 'determined'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const SUM_SKILLS: Record<string, string> = {
  sumWhole: 'Add two adjacent parts to find the whole angle',
  partFromWhole: 'Subtract a known part from the whole to find the other part',
  rightStraight: 'A right (90) or straight (180) angle split by a ray',
  nameWhole: 'Name the angle made by putting two adjacent angles together',
  chooseEquation: 'Choose the true angle equation (measured, not written by hand)',
  overlapCheck: 'Overlapping sectors or a ray outside the angle: is the sum equation true',
  threeParts: 'Three adjacent parts make the whole',
  diffTwo: 'The difference of two angles with a common arm',
  hingeTurn: 'Hinge and turn contexts: how far did it open',
  eqAlgebra: 'Angle parts written with x: solve, then find the angle',
  determined: 'Enough information, not enough information, or a contradiction',
  errorDiagnosis: 'Find the mistake in a wrong angle equation',
  multiRay: 'Several rays: the angle between non-adjacent rays by subtraction',
};

/** Retries with fresh numbers until the whole question is sound (readable figure, one right answer). */
export function sound(build: () => SignedQuestion, tries = 500): SignedQuestion {
  let last: unknown;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const question = build();
      assertQuestionIsSound(question);
      return question;
    } catch (error) {
      last = error;
    }
  }
  throw last;
}

/** A multiple of 5 in the basic tier, any whole number otherwise. */
const value = (random: Random, difficulty: SignedDifficulty, min: number, max: number): number =>
  difficulty === 'basic' ? 5 * ri(random, Math.ceil(min / 5), Math.floor(max / 5)) : ri(random, min, max);

// --- basic -----------------------------------------------------------------------------------------------------------------

function sumWhole(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const a = value(random, difficulty, 20, 70);
    const b = value(random, difficulty, 20, 80);
    const total = a + b;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, a, total],
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        { from: B, to: C, value: b, label: deg(b), level: 0 },
        { from: A, to: C, value: total, label: '?', level: 1, tone: 'warn' },
      ],
      { reveal: [{ from: A, to: C, value: total, label: deg(total), level: 1 }], ask: { from: A, to: C }, summary: 'fan' },
    );
    return make(ctx, 'sumWhole', {
      promptKey: Q('sumWhole'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), one: ang(random, A, v, B), a: deg(a), two: ang(random, B, v, C), b: deg(b) },
      angle,
      response: degreesAnswer(total),
      explanationKey: X('sumWhole'),
      explanationValues: { whole: `∠${A}${v}${C}`, a: deg(a), b: deg(b), total: deg(total) },
      steps: [display(`${a}° + ${b}° = ${total}°`)],
      traps: degreeTraps(total, [[Math.abs(a - b), T('subtracted')]]),
      answerText: deg(total),
    });
  });
}

function partFromWhole(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const whole = value(random, difficulty, 60, 140);
    const a = value(random, difficulty, 20, whole - 20);
    const rest = whole - a;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, a, whole],
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        { from: B, to: C, value: rest, label: '?', level: 0, tone: 'warn' },
        { from: A, to: C, value: whole, label: deg(whole), level: 1 },
      ],
      { reveal: [{ from: B, to: C, value: rest, label: deg(rest), level: 0 }], ask: { from: B, to: C }, summary: 'fan' },
    );
    return make(ctx, 'partFromWhole', {
      promptKey: Q('partFromWhole'),
      promptValues: { ray: `${v}${B}`, whole: ang(random, A, v, C), w: deg(whole), one: ang(random, A, v, B), a: deg(a), other: ang(random, B, v, C) },
      angle,
      response: degreesAnswer(rest),
      explanationKey: X('partFromWhole'),
      explanationValues: { whole: deg(whole), a: deg(a), rest: deg(rest) },
      steps: [display(`${whole}° − ${a}° = ${rest}°`)],
      traps: degreeTraps(rest, [[whole + a, T('added')]]),
      answerText: deg(rest),
    });
  });
}

function rightStraight(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const straight = random() < 0.5;
    const total = straight ? 180 : 90;
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const a = value(random, difficulty, straight ? 25 : 20, straight ? 155 : 70);
    const rest = total - a;
    const arcs = [
      { from: A, to: B, value: a, label: deg(a), level: 0 },
      { from: B, to: C, value: rest, label: '?', level: 0, tone: 'warn' as const },
      ...(straight ? [] : [{ from: A, to: C, value: 90, right: true, level: 1 }]),
    ];
    const angle = figureOf(random, v, ids, [0, a, total], arcs, {
      ...(straight ? { opposite: [[A, C]] as [string, string][] } : {}),
      reveal: [{ from: B, to: C, value: rest, label: deg(rest), level: 0 }],
      ask: { from: B, to: C },
      summary: straight ? 'line' : 'right',
    });
    return make(ctx, 'rightStraight', {
      promptKey: Q(straight ? 'straight' : 'right'),
      promptValues: { whole: ang(random, A, v, C), one: ang(random, A, v, B), a: deg(a), other: ang(random, B, v, C), line: `${A}${v}${C}` },
      angle,
      response: degreesAnswer(rest),
      explanationKey: X(straight ? 'straight' : 'right'),
      explanationValues: { total: deg(total), a: deg(a), rest: deg(rest) },
      steps: [display(`${total}° − ${a}° = ${rest}°`)],
      traps: degreeTraps(rest, [[(straight ? 90 : 180) - a, T('wrongTotal'), { right: '90°', straight: '180°' }]]),
      answerText: deg(rest),
    });
  });
}

function nameWhole(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    let gaps = splitTotal(random, ri(random, 100, 160), 3, 22);
    while (new Set(gaps).size < 3) gaps = splitTotal(random, ri(random, 100, 160), 3, 22);
    const degrees = runningTotals(gaps);
    const angle = figureOf(
      random,
      v,
      ids,
      degrees,
      [
        { from: A, to: B, value: gaps[0], fill: true, level: 0 },
        { from: B, to: C, value: gaps[1], fill: true, level: 0, tone: 'accent' },
      ],
      { summary: 'fan' },
    );
    const candidate = (x: string, y: string, holds: boolean, why?: string): Statement => ({ id: ang(random, x, v, y), holds, why, whyValues: { one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}` } });
    const options: Statement[] = [
      candidate(A, C, true),
      candidate(A, D, false, T('namedTooMuch')),
      candidate(B, D, false, T('namedShifted')),
      candidate(C, D, false, T('namedOther')),
    ];
    const picked = statementChoice(options, random);
    return make(ctx, 'nameWhole', {
      promptKey: Q('nameWhole'),
      promptValues: { one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}` },
      angle,
      response: picked.response,
      explanationKey: X('nameWhole'),
      explanationValues: { whole: `∠${A}${v}${C}`, one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}` },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

// --- intermediate --------------------------------------------------------------------------------------------------------------

/** Measures an equation `whole = parts` from the figure: the measure of the whole against the sum of the parts. */
const holdsByMeasure = (figure: ReturnType<typeof figureOf>, whole: [string, string], parts: [string, string][]): boolean =>
  Math.abs(measured(figure, ...whole) - parts.reduce((sum, part) => sum + measured(figure, ...part), 0)) < 1e-9;

function chooseEquation(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    let gaps = splitTotal(random, ri(random, 100, 165), 3, 20);
    while (new Set(gaps).size < 3) gaps = splitTotal(random, ri(random, 100, 165), 3, 20);
    const degrees = runningTotals(gaps);
    const angle = figureOf(
      random,
      v,
      ids,
      degrees,
      [
        { from: A, to: B, value: gaps[0], label: deg(gaps[0]), level: 0 },
        { from: B, to: C, value: gaps[1], label: deg(gaps[1]), level: 0 },
        { from: C, to: D, value: gaps[2], label: deg(gaps[2]), level: 0 },
      ],
      { summary: 'fan' },
    );
    const name = (x: string, y: string) => ang(random, x, v, y);
    type Eq = { text: string; whole: [string, string]; parts: [string, string][]; why?: string };
    const wholeIsBD = random() < 0.5;
    const eqs: Eq[] = wholeIsBD
      ? [
          { text: `${name(B, D)} = ${name(B, C)} + ${name(C, D)}`, whole: [B, D], parts: [[B, C], [C, D]] },
          { text: `${name(B, D)} = ${name(A, B)} + ${name(C, D)}`, whole: [B, D], parts: [[A, B], [C, D]], why: T('eqGap') },
          { text: `${name(A, D)} = ${name(B, C)} + ${name(C, D)}`, whole: [A, D], parts: [[B, C], [C, D]], why: T('eqMissingPart') },
          { text: `${name(B, C)} = ${name(B, D)} + ${name(C, D)}`, whole: [B, C], parts: [[B, D], [C, D]], why: T('eqPartIsWhole') },
        ]
      : [
          { text: `${name(A, C)} = ${name(A, B)} + ${name(B, C)}`, whole: [A, C], parts: [[A, B], [B, C]] },
          { text: `${name(A, C)} = ${name(A, B)} + ${name(C, D)}`, whole: [A, C], parts: [[A, B], [C, D]], why: T('eqGap') },
          { text: `${name(A, D)} = ${name(A, B)} + ${name(B, C)}`, whole: [A, D], parts: [[A, B], [B, C]], why: T('eqMissingPart') },
          { text: `${name(A, B)} = ${name(A, C)} + ${name(B, C)}`, whole: [A, B], parts: [[A, C], [B, C]], why: T('eqPartIsWhole') },
        ];
    const picked = statementChoice(
      eqs.map((eq) => ({ id: display(eq.text), holds: holdsByMeasure(angle, eq.whole, eq.parts), why: eq.why })),
      random,
    );
    return make(ctx, 'chooseEquation', {
      promptKey: Q('chooseEquation'),
      angle,
      response: picked.response,
      explanationKey: X('chooseEquation'),
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function overlapCheck(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const scenario = pick(random, ['inside', 'beyond', 'before'] as const);
    const c = ri(random, 50, 100);
    const x = ri(random, 25, 55);
    const degrees = scenario === 'inside' ? [0, ri(random, 22, c - 22), c] : scenario === 'beyond' ? [0, c + x, c] : [0, -x + 360, c];
    const angle = figureOf(random, v, ids, degrees.map((d) => d % 360), [], { summary: 'fan' });
    const ab = measured(angle, A, B);
    const bc = measured(angle, B, C);
    const ac = measured(angle, A, C);
    angle.arcs.push(
      { from: A, to: B, value: ab, label: deg(ab), level: scenario === 'beyond' ? 1 : 0 },
      { from: B, to: C, value: bc, label: deg(bc), level: scenario === 'before' ? 1 : 0 },
      { from: A, to: C, value: ac, label: deg(ac), level: scenario === 'inside' ? 1 : 0 },
    );
    const holds = Math.abs(ab + bc - ac) < 1e-9;
    const answer = trueFalse(holds, T('sumNotWhole'), { ab: deg(ab), bc: deg(bc), ac: deg(ac) });
    return make(ctx, 'overlapCheck', {
      promptKey: Q('overlapCheck'),
      promptValues: { whole: ang(random, A, v, C), one: ang(random, A, v, B), two: ang(random, B, v, C) },
      angle,
      response: answer.response,
      explanationKey: X(holds ? 'overlapTrue' : scenario === 'beyond' ? 'overlapBeyond' : 'overlapBefore'),
      explanationValues: { ab: deg(ab), bc: deg(bc), ac: deg(ac), sum: deg(ab + bc), ray: `${v}${B}` },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function threeParts(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    const gaps = [value(random, difficulty, 20, 55), value(random, difficulty, 20, 55), value(random, difficulty, 20, 55)];
    const total = gaps[0] + gaps[1] + gaps[2];
    const angle = figureOf(
      random,
      v,
      ids,
      runningTotals(gaps),
      [
        { from: A, to: B, value: gaps[0], label: deg(gaps[0]), level: 0 },
        { from: B, to: C, value: gaps[1], label: deg(gaps[1]), level: 0 },
        { from: C, to: D, value: gaps[2], label: deg(gaps[2]), level: 0 },
        { from: A, to: D, value: total, label: '?', level: 1, tone: 'warn' },
      ],
      { reveal: [{ from: A, to: D, value: total, label: deg(total), level: 1 }], ask: { from: A, to: D }, summary: 'fan' },
    );
    return make(ctx, 'threeParts', {
      promptKey: Q('threeParts'),
      promptValues: { whole: ang(random, A, v, D), one: `∠${A}${v}${B}`, two: `∠${B}${v}${C}`, three: `∠${C}${v}${D}`, a: deg(gaps[0]), b: deg(gaps[1]), c: deg(gaps[2]) },
      angle,
      response: degreesAnswer(total),
      explanationKey: X('threeParts'),
      explanationValues: { total: deg(total) },
      steps: [display(`${gaps[0]}° + ${gaps[1]}° + ${gaps[2]}° = ${total}°`)],
      traps: degreeTraps(total, [[gaps[0] + gaps[1], T('leftOut')], [gaps[1] + gaps[2], T('leftOut')]]),
      answerText: deg(total),
    });
  });
}

function diffTwo(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const a = value(random, difficulty, 25, 85);
    const whole = a + value(random, difficulty, 20, 70);
    const diff = whole - a;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, a, whole],
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        { from: A, to: C, value: whole, label: deg(whole), level: 1 },
        { from: B, to: C, value: diff, label: '?', level: 0, tone: 'warn' },
      ],
      { reveal: [{ from: B, to: C, value: diff, label: deg(diff), level: 0 }], ask: { from: B, to: C }, summary: 'fan' },
    );
    return make(ctx, 'diffTwo', {
      promptKey: Q('diffTwo'),
      promptValues: { big: ang(random, A, v, C), small: ang(random, A, v, B), w: deg(whole), a: deg(a) },
      angle,
      response: degreesAnswer(diff),
      explanationKey: X('diffTwo'),
      explanationValues: { w: deg(whole), a: deg(a), diff: deg(diff) },
      steps: [display(`${whole}° − ${a}° = ${diff}°`)],
      traps: degreeTraps(diff, [[whole + a, T('added')]]),
      answerText: deg(diff),
    });
  });
}

const CONTEXTS = ['door', 'laptop', 'scissors', 'fan'] as const;

function hingeTurn(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const thing = pick(random, CONTEXTS);
    const a = value(random, difficulty, 20, 80);
    const more = value(random, difficulty, 20, 75);
    const whole = a + more;
    const askTotal = random() < 0.5;
    const answer = askTotal ? whole : more;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, a, whole],
      [
        { from: A, to: B, value: a, label: deg(a), level: 0 },
        askTotal
          ? { from: B, to: C, value: more, label: deg(more), level: 0 }
          : { from: A, to: C, value: whole, label: deg(whole), level: 1 },
        askTotal ? { from: A, to: C, value: whole, label: '?', level: 1, tone: 'warn' as const } : { from: B, to: C, value: more, label: '?', level: 0, tone: 'warn' as const },
      ],
      {
        reveal: [askTotal ? { from: A, to: C, value: whole, label: deg(whole), level: 1 } : { from: B, to: C, value: more, label: deg(more), level: 0 }],
        ask: askTotal ? { from: A, to: C } : { from: B, to: C },
        summary: 'fan',
      },
    );
    return make(ctx, 'hingeTurn', {
      promptKey: Q(askTotal ? 'hingeTotal' : 'hingeMore'),
      promptRefs: { thing: { key: K(`sum.ctx.${thing}`) } },
      promptValues: { a: deg(a), more: deg(more), w: deg(whole), first: ang(random, A, v, B), all: ang(random, A, v, C) },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askTotal ? 'hingeTotal' : 'hingeMore'),
      explanationValues: { a: deg(a), more: deg(more), w: deg(whole) },
      steps: [display(askTotal ? `${a}° + ${more}° = ${whole}°` : `${whole}° − ${a}° = ${more}°`)],
      traps: degreeTraps(answer, askTotal ? [[Math.abs(more - a), T('subtracted')]] : [[whole + a, T('added')]]),
      answerText: deg(answer),
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------------

/** `2x + 10`, `x − 5`, `3x`: a linear expression as a student writes it. */
export function linear(p: number, q: number): string {
  const head = p === 1 ? 'x' : `${p}x`;
  return q === 0 ? head : `${head} ${q > 0 ? '+' : '−'} ${Math.abs(q)}`;
}

function eqAlgebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const x = ri(random, 6, 28);
    const p = ri(random, 1, 4);
    const r = ri(random, 1, 4);
    const first = ri(random, 25, 95);
    const second = ri(random, 25, 95);
    const q = first - p * x;
    const s = second - r * x;
    const whole = first + second;
    if (whole > 170 || first === second || p === r || Math.abs(q) > 40 || Math.abs(s) > 40 || q === 0 || s === 0) throw new Error('bad numbers');
    const askX = random() < 0.35;
    const answer = askX ? x : second;
    const angle = figureOf(
      random,
      v,
      ids,
      [0, first, whole],
      [
        { from: A, to: B, value: first, label: `(${linear(p, q)})°`, level: 0, labelRadius: 92 },
        { from: B, to: C, value: second, label: `(${linear(r, s)})°`, level: 0, labelRadius: ri(random, 58, 66) },
        { from: A, to: C, value: whole, label: deg(whole), level: 1 },
      ],
      { ask: { from: B, to: C }, summary: 'fan' },
    );
    return make(ctx, 'eqAlgebra', {
      promptKey: Q(askX ? 'eqX' : 'eqAngle'),
      promptValues: { whole: ang(random, A, v, C), w: deg(whole), one: ang(random, A, v, B), two: ang(random, B, v, C), e1: `(${linear(p, q)})°`, e2: `(${linear(r, s)})°` },
      angle,
      response: degreesAnswer(answer),
      explanationKey: X(askX ? 'eqX' : 'eqAngle'),
      explanationValues: { x, second: deg(second) },
      steps: [
        display(`${linear(p, q)} + ${linear(r, s)} = ${whole}`),
        display(`${p + r}x ${q + s >= 0 ? '+' : '−'} ${Math.abs(q + s)} = ${whole}`),
        display(`x = ${x}`),
        ...(askX ? [] : [display(`${r === 1 ? x : `${r} × ${x}`}${s === 0 ? '' : ` ${s > 0 ? '+' : '−'} ${Math.abs(s)}`} = ${second}`)]),
      ],
      traps: askX
        ? degreeTraps(x, [[first, T('gaveAngle')], [second, T('gaveAngle')]])
        : degreeTraps(second, [[x, T('gaveX')], [first, T('wrongAngle')]]),
      answerText: askX ? String(x) : deg(second),
    });
  });
}

function determined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 3);
    const [A, B, C] = ids;
    const verdict = pick(random, ['determined', 'insufficient', 'contradiction'] as Verdict[]);
    const a = ri(random, 25, 70);
    const b = ri(random, 25, 70);
    const bigger = a + ri(random, 15, 60);
    // The drawing is only a sketch (and says so): the facts alone decide.
    const sketch = verdict === 'contradiction' ? [0, 60, 100] : [0, 45, 95];
    const angle = figureOf(random, v, ids, sketch, [], { notToScale: true, summary: 'fan' });
    const facts: { key: string; values: Record<string, string> } =
      verdict === 'contradiction'
        ? { key: 'contradiction', values: { ray: `${v}${B}`, whole: `∠${A}${v}${C}`, w: deg(a), one: `∠${A}${v}${B}`, a: deg(bigger) } }
        : verdict === 'determined'
          ? { key: 'determined', values: { ray: `${v}${B}`, whole: `∠${A}${v}${C}`, one: `∠${A}${v}${B}`, a: deg(a), two: `∠${B}${v}${C}`, b: deg(b) } }
          : { key: 'insufficient', values: { whole: `∠${A}${v}${C}`, one: `∠${A}${v}${B}`, a: deg(a), two: `∠${B}${v}${C}`, b: deg(b) } };
    const picked = verdictResponse(verdict);
    return make(ctx, 'determined', {
      promptKey: Q(`determined.${facts.key}`),
      promptValues: facts.values,
      angle,
      response: picked.response,
      explanationKey: X(`determined.${verdict}`),
      explanationValues: { total: deg(a + b), w: deg(a), a: deg(bigger) },
      traps: picked.traps,
      answerText: picked.answerText,
    });
  });
}

function errorDiagnosis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 4);
    const [A, B, C, D] = ids;
    let gaps = splitTotal(random, ri(random, 110, 165), 3, 22);
    while (new Set(gaps).size < 3) gaps = splitTotal(random, ri(random, 110, 165), 3, 22);
    const angle = figureOf(
      random,
      v,
      ids,
      runningTotals(gaps),
      gaps.map((g, index) => ({ from: ids[index], to: ids[index + 1], value: g, label: deg(g), level: 0 })),
      { summary: 'fan' },
    );
    const kind = pick(random, ['skipped', 'notAdjacent', 'swapped'] as const);
    const claim =
      kind === 'skipped'
        ? `∠${A}${v}${D} = ∠${A}${v}${B} + ∠${B}${v}${C}`
        : kind === 'notAdjacent'
          ? `∠${A}${v}${C} = ∠${A}${v}${B} + ∠${C}${v}${D}`
          : `∠${A}${v}${B} = ∠${A}${v}${C} + ∠${B}${v}${C}`;
    // A claim that really is false: check it by measuring.
    const holds =
      kind === 'skipped'
        ? holdsByMeasure(angle, [A, D], [[A, B], [B, C]])
        : kind === 'notAdjacent'
          ? holdsByMeasure(angle, [A, C], [[A, B], [C, D]])
          : holdsByMeasure(angle, [A, B], [[A, C], [B, C]]);
    if (holds) throw new Error('the claim is true');
    const options = ['skipped', 'notAdjacent', 'swapped', 'fine'].map((id) => ({
      id,
      labelKey: K(`sum.diagnosis.${id}`),
      right: id === kind,
      why: id === kind ? undefined : T(id === 'fine' ? 'saidFine' : 'saidWrongMistake'),
    }));
    return make(ctx, 'errorDiagnosis', {
      promptKey: Q('errorDiagnosis'),
      promptValues: { claim: display(claim) },
      angle,
      response: { type: 'choice', options: options.map(({ id, labelKey }) => ({ id, labelKey })), correctIds: [kind] },
      explanationKey: X(`diagnosis.${kind}`),
      explanationValues: { claim: display(claim) },
      traps: options.filter((option) => !option.right).map((option) => ({ answer: option.id, messageKey: option.why! })),
      answerText: kind,
    });
  });
}

function multiRay(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { v, ids } = letters(random, 5);
    const [A, B, C, D, E] = ids;
    const gaps = splitTotal(random, ri(random, 120, 175), 4, 22);
    const total = gaps.reduce((sum, g) => sum + g, 0);
    const middle = gaps[2];
    const angle = figureOf(
      random,
      v,
      ids,
      runningTotals(gaps),
      [
        { from: A, to: B, value: gaps[0], label: deg(gaps[0]), level: 0 },
        { from: B, to: C, value: gaps[1], label: deg(gaps[1]), level: 0 },
        { from: C, to: D, value: middle, label: '?', level: 0, tone: 'warn' },
        { from: D, to: E, value: gaps[3], label: deg(gaps[3]), level: 0 },
        { from: A, to: E, value: total, label: deg(total), level: 1 },
      ],
      { reveal: [{ from: C, to: D, value: middle, label: deg(middle), level: 0 }], ask: { from: C, to: D }, summary: 'fan' },
    );
    return make(ctx, 'multiRay', {
      promptKey: Q('multiRay'),
      promptValues: { target: ang(random, C, v, D), whole: ang(random, A, v, E), w: deg(total) },
      angle,
      response: degreesAnswer(middle),
      explanationKey: X('multiRay'),
      explanationValues: { total: deg(total), middle: deg(middle) },
      steps: [display(`${total}° − ${gaps[0]}° − ${gaps[1]}° − ${gaps[3]}° = ${middle}°`)],
      traps: degreeTraps(middle, [[gaps[0] + gaps[1] + gaps[3], T('forgotToSubtract')]]),
      answerText: deg(middle),
    });
  });
}

export const sumUnit = defineAlgUnit({
  id: 'angleSum',
  prefix: 'angleUnit.sum',
  unit: 'angleSum',
  families: SUM_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { sumWhole, partFromWhole, rightStraight, nameWhole, chooseEquation, overlapCheck, threeParts, diffTwo, hingeTurn, eqAlgebra, determined, errorDiagnosis, multiRay },
});

export const sumActivity = sumUnit.activity;
