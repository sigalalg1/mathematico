/**
 * G7A-09, T3: the angle sum of a triangle. Figures are built from the angles
 * (law of sines), so every arc is the angle it says. Exterior angles come from
 * extending a side, vertical angles from extending two sides through a vertex,
 * a bisector and a nested triangle from a point placed on a side by the sine
 * rule. Questions that cannot be drawn exactly (a contradiction) are marked
 * "not to scale". Reasoning and the multiple valid answers use the response
 * types that grade by constraint, not by one canonical answer.
 */
import { display } from '../exprTree';
import { bin, num, vr } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { rat } from '../rational';
import { triFromAngles, sin, type Raw } from '../polygons/polyBuild';
import { defineAlgUnit, choiceOf } from './algKit';
import { cond } from './mulDivKit';
import { verdictResponse, type Verdict } from './angleKit';
import {
  K,
  T,
  ang,
  askedMark,
  chance,
  corner,
  dedupeTraps,
  degreeTraps,
  degreesAnswer,
  figure,
  kindOfAngle,
  makeFor,
  mark,
  pick,
  placed,
  polygonName,
  ri,
  shuffle,
  side,
  sound,
  unitsAnswer,
  vertexNames,
  yesNo,
  type Ctx,
} from './triKit';
import type { AngleMark } from '../polygons/polyModel';

const make = makeFor('triAngleSum');
const Q = (name: string): string => K(`sum.q.${name}`);
const X = (name: string): string => K(`sum.x.${name}`);
const O = (name: string): string => K(`sum.opt.${name}`);

export const SUM_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['missingAngle', 'classify', 'possible', 'isoAngles', 'rightAcute', 'missingAngle'],
  intermediate: ['exterior', 'crossLines', 'bisector', 'ratio', 'algebra', 'twoObtuse'],
  advanced: ['nested', 'exteriorDerive', 'isoCases', 'openTriple', 'verdict', 'errorFind'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const SUM_SKILLS: Record<string, string> = {
  missingAngle: 'Find the third angle of a triangle (sails, roofs and tents included)',
  classify: 'Classify a triangle as acute, right or obtuse after finding the third angle',
  possible: 'Can three angles be the angles of a triangle (positive, sum 180)',
  isoAngles: 'Apex from the base angles, base angles from the apex',
  rightAcute: 'The two acute angles of a right triangle',
  exterior: 'The exterior angle: with its interior neighbour, and as the sum of the two remote angles',
  crossLines: 'A vertical angle at a vertex, then the triangle sum',
  bisector: 'An angle bisector in a triangle and the angles it makes',
  ratio: 'Angles in a ratio',
  algebra: 'Angles written as expressions in x',
  twoObtuse: 'Why a triangle cannot have two obtuse angles',
  nested: 'A triangle cut by a line from a vertex: a chain of angles across two triangles',
  exteriorDerive: 'Derive the exterior angle fact from the angle sum and the straight line',
  isoCases: 'An isosceles triangle with one given angle: which angle is it, apex or base',
  openTriple: 'Construct angles that satisfy conditions (any valid answer)',
  verdict: 'Enough information, not enough, or contradictory facts',
  errorFind: 'Find the mistake in a wrong angle-sum calculation',
};

const linear = (m: number, k: number): string => `${m === 1 ? '' : m}x${k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${-k}`}`;
const FREE = ['D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T'];
const freeLetter = (used: string[], skip = 0): string => FREE.filter((letter) => !used.includes(letter))[skip];

/** An angle triple (a, b, c), sum 180, each at least `min`, in whole degrees (multiples of 5 when `five`). */
function triple(random: () => number, five: boolean, min = 22, max = 120): [number, number, number] {
  for (let tries = 0; tries < 500; tries += 1) {
    const step = five ? 5 : 1;
    const a = step * ri(random, Math.ceil(min / step), Math.floor(max / step));
    const b = step * ri(random, Math.ceil(min / step), Math.floor(max / step));
    const c = 180 - a - b;
    if (c >= min && c <= max && c % step === 0) return [a, b, c];
  }
  throw new Error('no triple');
}

const triangle = (random: () => number, names: string[], angles: number[], options = {}) => placed(triFromAngles(angles[0], angles[1], angles[2]), names, random, options);

// --- basic -------------------------------------------------------------------------------------------------------------------

function missingAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const angles = triple(random, ctx.difficulty === 'basic', 25, 110);
    const at = ri(random, 0, 2);
    const given = [0, 1, 2].filter((i) => i !== at);
    const thing = ctx.difficulty === 'basic' && chance(random, 0.5) ? 'plain' : pick(random, ['plain', 'sail', 'roof', 'tent']);
    const marks: AngleMark[] = [0, 1, 2].map((i) => (i === at ? askedMark(corner(names, names[i], angles[i])).shown : corner(names, names[i], angles[i], { label: `${angles[i]}°` })));
    const asked = corner(names, names[at], angles[at]);
    const [g1, g2] = given;
    const total = angles[g1] + angles[g2];
    return make(ctx, 'missingAngle', {
      promptKey: Q(thing === 'plain' ? 'missingAngle' : `missing_${thing}`),
      promptValues: { name: polygonName(random, names), a1: ang(random, ...neighbours(names, g1)), v1: `${angles[g1]}°`, a2: ang(random, ...neighbours(names, g2)), v2: `${angles[g2]}°`, target: ang(random, ...neighbours(names, at)) },
      poly: figure(triangle(random, names, angles), { outline: names, angles: marks, reveal: [askedMark(asked).revealed], ask: { at: names[at], from: asked.from, to: asked.to }, summary: 'triangle' }),
      response: degreesAnswer(angles[at]),
      explanationKey: X('missingAngle'),
      explanationValues: { a: `${angles[g1]}°`, b: `${angles[g2]}°`, total: `${total}°`, answer: `${angles[at]}°` },
      steps: [display(`${angles[g1]}° + ${angles[g2]}° = ${total}°`), display(`180° − ${total}° = ${angles[at]}°`)],
      traps: degreeTraps(angles[at], [[total, T('gaveSum')], [180 - angles[g1], T('forgotOne')], [360 - total, T('used360')], [90 - total > 0 ? 90 - total : 0, T('used90')]]),
      answerText: `${angles[at]}°`,
    });
  });
}

/** The endpoints of the angle at a corner of the triangle, for its name: (previous, vertex, next). */
function neighbours(names: string[], i: number): [string, string, string] {
  return [names[(i + 2) % 3], names[i], names[(i + 1) % 3]];
}

function classify(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['acute', 'right', 'obtuse', 'acute', 'obtuse'] as const);
    let angles: number[];
    if (kind === 'right') {
      const x = 5 * ri(random, 5, 16);
      angles = shuffle([90, x, 90 - x], random);
    } else if (kind === 'obtuse') {
      const big = 5 * ri(random, 19, 30);
      const x = 5 * ri(random, 4, Math.floor((180 - big - 20) / 5));
      angles = shuffle([big, x, 180 - big - x], random);
    } else {
      const t = triple(random, true, 30, 85);
      angles = t;
    }
    const names = vertexNames(random, 3);
    const at = ri(random, 0, 2);
    const marks = angles.map((value, i) => (i === at ? askedMark(corner(names, names[i], value)).shown : corner(names, names[i], value, { label: `${value}°` })));
    const asked = corner(names, names[at], angles[at]);
    const actual = kindOfAngle(Math.max(...angles));
    const picked = choiceOf(
      (['acute', 'right', 'obtuse'] as const).map((id) => ({ id, labelKey: K(`common.triangle.${id}`), right: id === actual, why: T('classifyNeedsThird') })),
      random,
    );
    return make(ctx, 'classify', {
      promptKey: Q('classify'),
      promptValues: { name: polygonName(random, names), target: ang(random, ...neighbours(names, at)) },
      poly: figure(triangle(random, names, angles), { outline: names, angles: marks, reveal: [askedMark(asked).revealed], summary: 'triangle' }),
      ...picked,
      explanationKey: X(`classify_${actual}`),
      explanationValues: { third: `${angles[at]}°`, big: `${Math.max(...angles)}°` },
    });
  });
}

function possible(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['ok', 'ok', 'sumOff', 'sumOff', 'zero'] as const);
    let angles: number[];
    if (kind === 'ok') angles = triple(random, true, 10, 140);
    else if (kind === 'zero') angles = [90, 90, 0].map((n, i) => (i === 0 ? 5 * ri(random, 8, 20) : n)).map((n, i, all) => (i === 1 ? 180 - all[0] : n));
    else {
      const t = triple(random, true, 10, 140);
      const delta = pick(random, [-20, -10, 10, 20]);
      angles = [t[0] + delta, t[1], t[2]];
    }
    angles = shuffle(angles, random);
    const sum = angles.reduce((s, n) => s + n, 0);
    const yes = sum === 180 && angles.every((n) => n > 0);
    const answer = yesNo(yes, { yes: kind === 'zero' ? T('zeroNotAngle') : T('sumNot180'), no: T('sumIs180') });
    return make(ctx, 'possible', {
      promptKey: Q('possible'),
      promptValues: { a: `${angles[0]}°`, b: `${angles[1]}°`, c: `${angles[2]}°` },
      ...answer,
      explanationKey: X(yes ? 'possibleYes' : kind === 'zero' ? 'possibleZero' : 'possibleNo'),
      explanationValues: { sum: `${sum}°` },
      steps: [display(`${angles[0]}° + ${angles[1]}° + ${angles[2]}° = ${sum}°`)],
    });
  });
}

function isoAngles(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const base = 5 * ri(random, 7, 16);
    const apex = 180 - 2 * base;
    const names = vertexNames(random, 3);
    const givenApex = chance(random);
    const angles = [apex, base, base];
    const marks: AngleMark[] = [];
    const asked = givenApex ? corner(names, names[1], base) : corner(names, names[0], apex);
    marks.push(corner(names, names[0], apex, givenApex ? { label: `${apex}°` } : { ...askedMark(asked).shown }));
    marks.push(givenApex ? { ...askedMark(asked).shown, ticks: 1 } : corner(names, names[1], base, { label: `${base}°`, ticks: 1 }));
    marks.push(corner(names, names[2], base, { ticks: 1 }));
    const answer = givenApex ? base : apex;
    const revealed = givenApex ? { ...askedMark(asked).revealed, ticks: 1 } : askedMark(asked).revealed;
    return make(ctx, 'isoAngles', {
      promptKey: Q(givenApex ? 'isoFromApex' : 'isoFromBase'),
      promptValues: { name: polygonName(random, names), legs: `${names[0]}${names[1]} = ${names[0]}${names[2]}`, apexAngle: `∠${names[1]}${names[0]}${names[2]}`, g: `${givenApex ? apex : base}°`, target: ang(random, ...neighbours(names, givenApex ? 1 : 0)) },
      poly: figure(triangle(random, names, angles), {
        outline: names,
        sides: [side(names[0], names[1], { ticks: 1 }), side(names[0], names[2], { ticks: 1 })],
        angles: marks,
        reveal: [revealed],
        ask: { at: asked.at, from: asked.from, to: asked.to },
        summary: 'triangle',
      }),
      response: degreesAnswer(answer),
      explanationKey: X(givenApex ? 'isoFromApex' : 'isoFromBase'),
      explanationValues: { apex: `${apex}°`, base: `${base}°`, twice: `${2 * base}°` },
      steps: givenApex ? [display(`180° − ${apex}° = ${180 - apex}°`), display(`${180 - apex}° ÷ 2 = ${base}°`)] : [display(`${base}° + ${base}° = ${2 * base}°`), display(`180° − ${2 * base}° = ${apex}°`)],
      traps: degreeTraps(answer, givenApex ? [[180 - apex, T('forgotHalf')], [apex, T('copiedApex')]] : [[2 * base, T('stoppedAtTwoBases')], [180 - base, T('forgotOneBase')]]),
      answerText: `${answer}°`,
    });
  });
}

function rightAcute(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const x = 5 * ri(random, 5, 16);
    const names = vertexNames(random, 3);
    const angles = [90, x, 90 - x];
    const askFirst = chance(random);
    const asked = corner(names, names[askFirst ? 1 : 2], askFirst ? x : 90 - x);
    const marks = [
      corner(names, names[0], 90, { right: true }),
      askFirst ? askedMark(asked).shown : corner(names, names[1], x, { label: `${x}°` }),
      askFirst ? corner(names, names[2], 90 - x, { label: `${90 - x}°` }) : askedMark(asked).shown,
    ];
    const answer = askFirst ? x : 90 - x;
    const given = askFirst ? 90 - x : x;
    return make(ctx, 'rightAcute', {
      promptKey: Q('rightAcute'),
      promptValues: { name: polygonName(random, names), right: `∠${names[2]}${names[0]}${names[1]}`, given: ang(random, ...neighbours(names, askFirst ? 2 : 1)), g: `${given}°`, target: ang(random, ...neighbours(names, askFirst ? 1 : 2)) },
      poly: figure(triangle(random, names, angles), { outline: names, angles: marks, reveal: [askedMark(asked).revealed], ask: { at: asked.at, from: asked.from, to: asked.to }, summary: 'triangle' }),
      response: degreesAnswer(answer),
      explanationKey: X('rightAcute'),
      explanationValues: { given: `${given}°`, answer: `${answer}°` },
      steps: [display(`90° + ${given}° = ${90 + given}°`), display(`180° − ${90 + given}° = ${answer}°`)],
      traps: degreeTraps(answer, [[180 - given, T('forgotRight')], [given, T('copiedGiven')], [90 + given, T('gaveSum')]]),
      answerText: `${answer}°`,
    });
  });
}

// --- intermediate -------------------------------------------------------------------------------------------------------------

function exterior(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const used = freeLetter(names);
    const angles = triple(random, ctx.difficulty === 'basic', 28, 110);
    const [a, b, c] = angles;
    const ext = 180 - b;
    const raw: Raw = triFromAngles(a, b, c);
    const [ax, ay] = raw.A;
    const [bx, by] = raw.B;
    raw.D = [bx + (bx - ax) * 0.5, by + (by - ay) * 0.5];
    const points = placed(raw, [A, B, C, used], random);
    const variant = pick(random, ['linear', 'remote', 'remote', 'reverse'] as const);
    const extMark = mark(B, C, used, ext);
    const e = askedMark(extMark);
    const cornerA = corner(names, A, a);
    const cornerC = corner(names, C, c);
    let marks: AngleMark[];
    let reveal: AngleMark[];
    let answer: number;
    let ask: { at: string; from: string; to: string };
    if (variant === 'linear') {
      marks = [corner(names, B, b, { label: `${b}°` }), e.shown];
      reveal = [e.revealed];
      answer = ext;
      ask = { at: B, from: C, to: used };
    } else if (variant === 'remote') {
      marks = [corner(names, A, a, { label: `${a}°` }), corner(names, C, c, { label: `${c}°` }), e.shown];
      reveal = [e.revealed];
      answer = a + c;
      ask = { at: B, from: C, to: used };
    } else {
      marks = [corner(names, A, a, { label: `${a}°` }), { ...extMark, label: `${ext}°` }, askedMark(cornerC).shown];
      reveal = [askedMark(cornerC).revealed];
      answer = c;
      ask = { at: C, from: cornerC.from, to: cornerC.to };
    }
    void cornerA;
    return make(ctx, 'exterior', {
      promptKey: Q(`exterior_${variant}`),
      promptValues: { name: polygonName(random, names), extended: `${A}${B}`, d: used, a: ang(random, ...neighbours(names, 0)), av: `${a}°`, bAngle: ang(random, ...neighbours(names, 1)), bv: `${b}°`, c: ang(random, ...neighbours(names, 2)), cv: `${c}°`, ext: `∠${C}${B}${used}`, extv: `${ext}°` },
      poly: figure(points, { outline: names, segments: [{ a: B, b: used, dashed: true }], angles: marks, reveal, ask, summary: 'exterior' }),
      response: degreesAnswer(answer),
      explanationKey: X(`exterior_${variant}`),
      explanationValues: { b: `${b}°`, ext: `${ext}°`, a: `${a}°`, c: `${c}°`, sum: `${a + c}°`, answer: `${answer}°` },
      steps: variant === 'linear' ? [display(`180° − ${b}° = ${ext}°`)] : variant === 'remote' ? [display(`${a}° + ${c}° = ${a + c}°`)] : [display(`${ext}° − ${a}° = ${c}°`)],
      traps: dedupeTraps(
        variant === 'linear'
          ? [{ answer: String(b), messageKey: T('gaveInteriorB') }, { answer: String(90 - b > 0 ? 90 - b : 1), messageKey: T('usedComplement') }]
          : variant === 'remote'
            ? [{ answer: String(b), messageKey: T('gaveInteriorB') }, { answer: String(180 - a), messageKey: T('forgotOneRemote') }]
            : [{ answer: String(ext + a), messageKey: T('addedInstead') }, { answer: String(180 - ext), messageKey: T('gaveNeighbour') }],
        [String(answer)],
      ),
      answerText: `${answer}°`,
    });
  });
}

function crossLines(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const d = freeLetter(names, 0);
    const e = freeLetter(names, 1);
    const [a, b, c] = triple(random, false, 30, 100);
    const raw: Raw = triFromAngles(a, b, c);
    const [ax, ay] = raw.A;
    raw.D = [ax + (ax - raw.B[0]) * 0.45, ay + (ay - raw.B[1]) * 0.45];
    raw.E = [ax + (ax - raw.C[0]) * 0.45, ay + (ay - raw.C[1]) * 0.45];
    const points = placed(raw, [A, B, C, d, e], random);
    const vertical = mark(A, d, e, a, { label: `${a}°` });
    const asked = askedMark(corner(names, C, c));
    return make(ctx, 'crossLines', {
      promptKey: Q('crossLines'),
      promptValues: { name: polygonName(random, names), lineB: `${d}${B}`, lineC: `${e}${C}`, vert: `∠${d}${A}${e}`, av: `${a}°`, bAngle: ang(random, ...neighbours(names, 1)), bv: `${b}°`, target: ang(random, ...neighbours(names, 2)) },
      poly: figure(points, {
        outline: names,
        segments: [{ a: A, b: d, dashed: true }, { a: A, b: e, dashed: true }],
        angles: [vertical, corner(names, B, b, { label: `${b}°` }), asked.shown],
        reveal: [asked.revealed],
        ask: { at: C, from: asked.shown.from, to: asked.shown.to },
        summary: 'crossing',
      }),
      response: degreesAnswer(c),
      explanationKey: X('crossLines'),
      explanationValues: { a: `${a}°`, b: `${b}°`, c: `${c}°`, vert: `∠${d}${A}${e}`, inner: `∠${B}${A}${C}` },
      steps: [display(`∠${B}${A}${C} = ${a}°`), display(`180° − ${a}° − ${b}° = ${c}°`)],
      traps: degreeTraps(c, [[180 - a, T('forgotSecond')], [a, T('gaveVertical')], [180 - b, T('forgotSecond')], [360 - a - b, T('used360')]]),
      answerText: `${c}°`,
    });
  });
}

function bisector(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C, D] = names;
    let a = 0;
    let c = 0;
    let b = 0;
    for (let tries = 0; tries < 200; tries += 1) {
      [a, b, c] = triple(random, false, 30, 100);
      if (b % 2 === 0) break;
    }
    if (b % 2 !== 0) throw new Error('no even apex');
    const half = b / 2;
    const raw: Raw = triFromAngles(a, b, c);
    const dist = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const ab = dist(raw.A, raw.B);
    const bc = dist(raw.B, raw.C);
    raw.D = [(bc * raw.A[0] + ab * raw.C[0]) / (ab + bc), (bc * raw.A[1] + ab * raw.C[1]) / (ab + bc)];
    const points = placed(raw, [A, B, C, D], random);
    const askHalf = chance(random);
    const outline = [A, B, C];
    const lower = mark(B, A, D, half, { ticks: 1 });
    const upper = mark(B, D, C, half, { ticks: 1 });
    const bdc = mark(D, B, C, a + half);
    const tag = askHalf ? askedMark(lower) : askedMark(bdc);
    const marks: AngleMark[] = [corner(outline, A, a, { label: `${a}°` }), corner(outline, C, c, { label: `${c}°` }), askHalf ? { ...tag.shown, ticks: 1 } : lower, upper];
    if (!askHalf) marks.push(tag.shown);
    return make(ctx, 'bisector', {
      promptKey: Q(askHalf ? 'bisectorHalf' : 'bisectorBDC'),
      promptValues: { name: polygonName(random, outline), ray: `${B}${D}`, vertex: `∠${A}${B}${C}`, a: ang(random, ...neighbours(outline, 0)), av: `${a}°`, c: ang(random, ...neighbours(outline, 2)), cv: `${c}°`, target: askHalf ? `∠${A}${B}${D}` : `∠${B}${D}${C}` },
      poly: figure(points, {
        outline,
        segments: [{ a: B, b: D }],
        angles: marks,
        reveal: [askHalf ? { ...tag.revealed, ticks: 1 } : tag.revealed],
        ask: askHalf ? { at: B, from: A, to: D } : { at: D, from: B, to: C },
        summary: 'bisector',
      }),
      response: degreesAnswer(askHalf ? half : a + half),
      explanationKey: X(askHalf ? 'bisectorHalf' : 'bisectorBDC'),
      explanationValues: { a: `${a}°`, c: `${c}°`, b: `${b}°`, half: `${half}°`, answer: `${askHalf ? half : a + half}°` },
      steps: [display(`180° − ${a}° − ${c}° = ${b}°`), display(`${b}° ÷ 2 = ${half}°`), ...(askHalf ? [] : [display(`${a}° + ${half}° = ${a + half}°`)])],
      traps: degreeTraps(askHalf ? half : a + half, askHalf ? [[b, T('forgotHalve')], [180 - a - half, T('wrongTriangle')]] : [[180 - a - half, T('gaveOtherAngle')], [half, T('stoppedAtHalf')], [180 - c - half, T('wrongTriangle')]]),
      answerText: `${askHalf ? half : a + half}°`,
    });
  });
}

const RATIOS: [number, number, number][] = [[1, 2, 3], [2, 3, 4], [1, 1, 2], [2, 2, 5], [3, 4, 5], [1, 2, 6], [4, 5, 9], [3, 3, 4], [1, 3, 5], [2, 3, 7]];

function ratio(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const parts = pick(random, RATIOS.filter((r) => 180 % (r[0] + r[1] + r[2]) === 0));
    const k = 180 / (parts[0] + parts[1] + parts[2]);
    const names = vertexNames(random, 3);
    const angles = parts.map((p) => p * k);
    const askX = chance(random);
    const largest = Math.max(...angles);
    const marks = angles.map((value, i) => corner(names, names[i], value, { label: `${parts[i] === 1 ? '' : parts[i]}x°` }));
    return make(ctx, 'ratio', {
      promptKey: Q(askX ? 'ratioX' : 'ratioLargest'),
      promptValues: { name: polygonName(random, names), ratio: parts.join(' : ') },
      poly: figure(triangle(random, names, angles), { outline: names, angles: marks, summary: 'triangle' }),
      response: unitsAnswer(askX ? k : largest),
      explanationKey: X(askX ? 'ratioX' : 'ratioLargest'),
      explanationValues: { ratio: parts.join(' : '), total: parts.reduce((s, n) => s + n, 0), x: `${k}°`, largest: `${largest}°` },
      steps: [display(`${parts.join('x + ')}x = 180°`), display(`x = ${k}°`)],
      traps: dedupeTraps(askX ? [{ answer: String(largest), messageKey: T('gaveLargestNotX') }] : [{ answer: String(k), messageKey: T('gaveXNotAngle') }, { answer: String(Math.max(...parts)), messageKey: T('gavePartNotAngle') }], [String(askX ? k : largest)]),
      answerText: askX ? `${k}°` : `${largest}°`,
    });
  });
}

function algebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const x = ri(random, 10, 35);
    const ms = shuffle([1, 2, 3, 1, 2], random).slice(0, 3);
    const total = ms.reduce((s, m) => s + m, 0) * x;
    const k1 = ri(random, -15, 15);
    const k2 = ri(random, -15, 15);
    const k3 = 180 - total - k1 - k2;
    const ks = [k1, k2, k3];
    if (Math.abs(k3) > 25) throw new Error('constants too large: draw again');
    const angles = ms.map((m, i) => m * x + ks[i]);
    if (angles.some((value) => value < 25 || value > 130)) throw new Error('angle out of range');
    const askX = chance(random, 0.6);
    const which = ri(random, 0, 2);
    const marks = angles.map((value, i) => corner(names, names[i], value, { label: `${linear(ms[i], ks[i])}°` }));
    return make(ctx, 'algebra', {
      promptKey: Q(askX ? 'algebraX' : 'algebraAngle'),
      promptValues: { name: polygonName(random, names), target: ang(random, ...neighbours(names, which)) },
      poly: figure(triangle(random, names, angles), { outline: names, angles: marks, summary: 'triangle' }),
      response: unitsAnswer(askX ? x : angles[which]),
      explanationKey: X(askX ? 'algebraX' : 'algebraAngle'),
      explanationValues: { x, answer: askX ? `${x}` : `${angles[which]}°` },
      steps: [display(`${ms.map((m, i) => `(${linear(m, ks[i])})`).join(' + ')} = 180`), display(`x = ${x}`)],
      traps: dedupeTraps(askX ? [{ answer: String(angles[0]), messageKey: T('gaveAngleNotX') }] : [{ answer: String(x), messageKey: T('gaveXNotAngle') }], [String(askX ? x : angles[which])]),
      answerText: askX ? String(x) : `${angles[which]}°`,
    });
  });
}

function twoObtuse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const x = 5 * ri(random, 19, 30);
    let y = 5 * ri(random, 19, 30);
    if (x + y <= 180) y = 185 - x + 5;
    const sum = x + y;
    const picked = choiceOf(
      [
        { id: 'sum', labelKey: O('twoObtuseSum'), labelValues: { x, y, sum }, right: true },
        { id: 'oneRight', labelKey: O('twoObtuseOneRight'), right: false, why: T('notTheReason') },
        { id: 'adjacent', labelKey: O('twoObtuseAdjacent'), right: false, why: T('notTheReason') },
        { id: 'canThird', labelKey: O('twoObtuseCan'), labelValues: { x, y }, right: false, why: T('thirdNegative') },
      ],
      random,
    );
    return make(ctx, 'twoObtuse', {
      promptKey: Q('twoObtuse'),
      promptValues: { x: `${x}°`, y: `${y}°` },
      ...picked,
      explanationKey: X('twoObtuse'),
      explanationValues: { x: `${x}°`, y: `${y}°`, sum: `${sum}°` },
    });
  });
}

// --- advanced --------------------------------------------------------------------------------------------------------------------

function nested(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C, D] = names;
    const b = ri(random, 30, 75);
    const c = ri(random, 30, 75);
    const whole = 180 - b - c;
    if (whole < 40) throw new Error('apex too small');
    const p = ri(random, 15, whole - 15);
    const raw: Raw = triFromAngles(whole, b, c);
    const ab = Math.hypot(raw.A[0] - raw.B[0], raw.A[1] - raw.B[1]);
    const bd = (ab * sin(p)) / sin(b + p);
    const bc = Math.hypot(raw.C[0] - raw.B[0], raw.C[1] - raw.B[1]);
    raw.D = [raw.B[0] + ((raw.C[0] - raw.B[0]) / bc) * bd, raw.B[1] + ((raw.C[1] - raw.B[1]) / bc) * bd];
    const points = placed(raw, [A, B, C, D], random);
    const outline = [A, B, C];
    const askAdc = chance(random);
    const adc = mark(D, A, C, b + p);
    const dac = mark(A, D, C, whole - p);
    const tag = askedMark(askAdc ? adc : dac);
    const marks: AngleMark[] = [corner(outline, B, b, { label: `${b}°` }), corner(outline, C, c, { label: `${c}°` }), mark(A, B, D, p, { label: `${p}°` }), tag.shown];
    const answer = askAdc ? b + p : whole - p;
    return make(ctx, 'nested', {
      promptKey: Q(askAdc ? 'nestedADC' : 'nestedDAC'),
      promptValues: { name: polygonName(random, outline), d: D, b: ang(random, ...neighbours(outline, 1)), bv: `${b}°`, c: ang(random, ...neighbours(outline, 2)), cv: `${c}°`, p: `∠${B}${A}${D}`, pv: `${p}°`, target: askAdc ? `∠${A}${D}${C}` : `∠${D}${A}${C}` },
      poly: figure(points, { outline, segments: [{ a: A, b: D }], angles: marks, reveal: [tag.revealed], ask: askAdc ? { at: D, from: A, to: C } : { at: A, from: D, to: C }, summary: 'nested' }),
      response: degreesAnswer(answer),
      explanationKey: X(askAdc ? 'nestedADC' : 'nestedDAC'),
      explanationValues: { b: `${b}°`, c: `${c}°`, p: `${p}°`, whole: `${whole}°`, answer: `${answer}°` },
      steps: askAdc ? [display(`∠${A}${D}${B} = 180° − ${b}° − ${p}° = ${180 - b - p}°`), display(`∠${A}${D}${C} = 180° − ${180 - b - p}° = ${b + p}°`)] : [display(`∠${B}${A}${C} = 180° − ${b}° − ${c}° = ${whole}°`), display(`${whole}° − ${p}° = ${whole - p}°`)],
      traps: degreeTraps(answer, askAdc ? [[180 - b - p, T('gaveOtherSide')], [180 - c - p, T('mixedTriangles')], [b, T('gaveB')]] : [[whole, T('gaveWhole')], [180 - c - p, T('mixedTriangles')], [p, T('gaveGiven')]]),
      answerText: `${answer}°`,
    });
  });
}

function exteriorDerive(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const used = freeLetter(names);
    const [a, b, c] = triple(random, false, 30, 100);
    const raw: Raw = triFromAngles(a, b, c);
    raw.D = [raw.B[0] + (raw.B[0] - raw.A[0]) * 0.5, raw.B[1] + (raw.B[1] - raw.A[1]) * 0.5];
    const points = placed(raw, [A, B, C, used], random);
    const ext = mark(B, C, used, 180 - b, { label: `${180 - b}°` });
    const picked = choiceOf(
      [
        { id: 'derive', labelKey: O('deriveRight'), labelValues: { a: `∠${A}`, b: `∠${B}`, c: `∠${C}`, ext: `∠${C}${B}${used}` }, right: true },
        { id: 'measure', labelKey: O('deriveMeasure'), labelValues: { a: `∠${A}`, c: `∠${C}` }, right: false, why: T('measuredNotProved') },
        { id: 'always', labelKey: O('deriveAlways'), right: false, why: T('notAlways') },
        { id: 'swap', labelKey: O('deriveSwap'), labelValues: { a: `∠${A}`, b: `∠${B}`, c: `∠${C}` }, right: false, why: T('wrongAngles') },
      ],
      random,
    );
    return make(ctx, 'exteriorDerive', {
      promptKey: Q('exteriorDerive'),
      promptValues: { name: polygonName(random, names), ext: `∠${C}${B}${used}`, a: `∠${A}`, c: `∠${C}` },
      poly: figure(points, { outline: names, segments: [{ a: B, b: used, dashed: true }], angles: [ext], summary: 'exterior' }),
      ...picked,
      explanationKey: X('exteriorDerive'),
      explanationValues: { a: `∠${A}`, b: `∠${B}`, c: `∠${C}`, ext: `∠${C}${B}${used}` },
    });
  });
}

function isoCases(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const x = chance(random, 0.6) ? 5 * ri(random, 4, 17) : 5 * ri(random, 19, 33);
    if (x === 60) throw new Error('same case twice');
    const accepted = x < 90 ? [x, 180 - 2 * x] : [x];
    const bothPossible = accepted.length === 2;
    return make(ctx, 'isoCases', {
      promptKey: Q('isoCases'),
      promptValues: { x: `${x}°` },
      response: { type: 'numeric', accept: { kind: 'equals', values: accepted.map((n) => rat(n)) }, style: 'decimal', example: rat(accepted[0]) },
      explanationKey: X(bothPossible ? 'isoCasesTwo' : 'isoCasesOne'),
      explanationValues: { x: `${x}°`, other: `${180 - 2 * x}°` },
      steps: bothPossible ? [display(`${x}°`), display(`180° − 2 × ${x}° = ${180 - 2 * x}°`)] : [display(`${x}° > 90°`)],
      traps: dedupeTraps([{ answer: String(180 - x), messageKey: T('gaveSupplement') }, { answer: String((180 - x) / 2 === Math.floor((180 - x) / 2) ? (180 - x) / 2 : 1), messageKey: T('gaveBaseNotApex') }, { answer: String(2 * x), messageKey: T('doubled') }], accepted.map(String)),
      answerText: accepted.map((n) => `${n}°`).join(' / '),
    });
  });
}

function openTriple(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pick(random, ['obtuse', 'right', 'acute', 'isoNotEq'] as const);
  const a = vr('a');
  const b = vr('b');
  const c = vr('c');
  const positive = { kind: 'sign' as const, sign: 'positive' as const };
  const sumIs180 = cond(bin('+', bin('+', a, b), c), '=', num(180));
  const conditions = {
    obtuse: [sumIs180, cond(c, '>', num(90))],
    right: [sumIs180, cond(c, '=', num(90))],
    acute: [sumIs180, cond(a, '<', num(90)), cond(b, '<', num(90)), cond(c, '<', num(90))],
    isoNotEq: [sumIs180, cond(a, '=', b), cond(c, '!=', a)],
  }[kind];
  const example = { obtuse: [30, 40, 110], right: [30, 60, 90], acute: [50, 60, 70], isoNotEq: [50, 50, 80] }[kind];
  return make(ctx, 'openTriple', {
    promptKey: Q(`openTriple_${kind}`),
    response: { type: 'open', vars: ['a', 'b', 'c'], domains: [positive, positive, positive], holds: true, conditions, style: 'auto', example: example.map((n) => rat(n)) },
    explanationKey: X(`openTriple_${kind}`),
    explanationValues: { example: display(example.map((n) => `${n}°`).join(', ')) },
    answerText: display(`a = ${example[0]}, b = ${example[1]}, c = ${example[2]}`),
  });
}

function verdict(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['determined', 'insufficient', 'contradiction'] as Verdict[]);
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const used = freeLetter(names);
    const [a, b, c] = triple(random, true, 30, 100);
    const raw: Raw = triFromAngles(a, b, c);
    raw.D = [raw.C[0] + (raw.C[0] - raw.B[0]) * 0.5, raw.C[1] + (raw.C[1] - raw.B[1]) * 0.5];
    const wrongExterior = a + b + 10 * pick(random, [1, 2, -1, -2]);
    const exteriorMark = mark(C, B, used, wrongExterior, { label: `${wrongExterior}°` });
    const marks: AngleMark[] = [corner(names, A, a, { label: `${a}°` })];
    if (kind !== 'insufficient') marks.push(corner(names, B, b, { label: `${b}°` }));
    marks.push({ ...corner(names, C, c), label: '?', tone: 'warn' });
    if (kind === 'contradiction') marks.push({ ...exteriorMark, sweep: 'short' });
    const withExtension = kind === 'contradiction';
    const points = placed(withExtension ? raw : { A: raw.A, B: raw.B, C: raw.C }, withExtension ? [A, B, C, used] : names, random);
    return make(ctx, 'verdict', {
      promptKey: Q('verdict'),
      promptValues: { name: polygonName(random, names), target: `∠${C}` },
      poly: figure(points, { outline: names, segments: withExtension ? [{ a: C, b: used, dashed: true }] : [], angles: marks, notToScale: true, summary: 'triangle' }),
      ...verdictResponse(kind),
      explanationKey: X(`verdict_${kind}`),
      explanationValues: { a: `${a}°`, b: `${b}°`, sum: `${a + b}°`, ext: `${wrongExterior}°`, c: `${c}°` },
    });
  });
}

function errorFind(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [a, b] = [5 * ri(random, 6, 18), 5 * ri(random, 6, 18)];
    if (a + b > 150) throw new Error('third angle too small');
    const mistake = pick(random, ['stoppedAtSum', 'used360', 'forgotOne'] as const);
    const wrong = mistake === 'stoppedAtSum' ? a + b : mistake === 'used360' ? 360 - a - b : 180 - a;
    const names = vertexNames(random, 3);
    const options = (['stoppedAtSum', 'used360', 'forgotOne'] as const).map((id) => ({ id, labelKey: O(`error_${id}`), labelValues: { a: `${a}°`, b: `${b}°` }, right: id === mistake, why: T(`error_${id}_why`) }));
    const picked = choiceOf(options, random);
    return make(ctx, 'errorFind', {
      promptKey: Q('errorFind'),
      promptValues: { name: polygonName(random, names), a: `${a}°`, b: `${b}°`, wrong: `${wrong}°` },
      ...picked,
      explanationKey: X('errorFind'),
      explanationValues: { a: `${a}°`, b: `${b}°`, right: `${180 - a - b}°`, wrong: `${wrong}°` },
    });
  });
}

export const triSumUnit = defineAlgUnit({
  id: 'triAngleSum',
  prefix: 'triUnit.sum',
  unit: 'triAngleSum',
  families: SUM_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { missingAngle, classify, possible, isoAngles, rightAcute, exterior, crossLines, bisector, ratio, algebra, twoObtuse, nested, exteriorDerive, isoCases, openTriple, verdict, errorFind },
});

export const triSumActivity = triSumUnit.activity;
