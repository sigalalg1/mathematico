/**
 * G7A-09, T4: the angle sum of a quadrilateral. A quadrilateral ABCD is built
 * from the two triangles ABD and CBD on its diagonal BD, so the four angles
 * are exactly the ones asked for, convex or concave (a reflex angle is drawn
 * and marked the long way round). Nothing is assumed about parallel sides:
 * a rectangle appears only when all four angles are given equal. Shapes that
 * cross themselves are drawn on purpose as non-examples.
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { quadFromSplit, type Raw } from '../polygons/polyBuild';
import { angleBetween, insidePolygon, isConvex, outlineCrosses, pointOf, type AngleMark, type PolyFigure } from '../polygons/polyModel';
import { defineAlgUnit, choiceOf } from './algKit';
import { verdictResponse, type Verdict } from './angleKit';
import {
  K,
  T,
  askedMark,
  chance,
  corner,
  dedupeTraps,
  degreeTraps,
  degreesAnswer,
  figure,
  makeFor,
  mark,
  pick,
  placed,
  ri,
  shuffle,
  side,
  sound,
  unitsAnswer,
  vertexNames,
  yesNo,
  type Ctx,
} from './triKit';

const make = makeFor('quadAngleSum');
const Q = (name: string): string => K(`quad.q.${name}`);
const X = (name: string): string => K(`quad.x.${name}`);
const O = (name: string): string => K(`quad.opt.${name}`);

export const QUAD_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['missingAngle', 'splitDiagonal', 'kindOf', 'equalUnknown', 'allEqual', 'possibleSet'],
  intermediate: ['reflex', 'exteriorAdjacent', 'diagonalSub', 'algebra', 'ratio', 'twoEqual'],
  advanced: ['doubleCount', 'concaveDiagonal', 'multiStep', 'verdict', 'errorFind', 'possibleReflex'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const QUAD_SKILLS: Record<string, string> = {
  missingAngle: 'Find the fourth angle of a quadrilateral from the other three',
  splitDiagonal: 'A diagonal splits a quadrilateral into two triangles: 2 times 180 is 360',
  kindOf: 'Convex, concave, or not a quadrilateral at all (it crosses itself)',
  equalUnknown: 'Three equal unknown angles and one known angle',
  allEqual: 'All four angles equal: each is 90 degrees',
  possibleSet: 'Can four angles belong to a quadrilateral',
  reflex: 'A concave quadrilateral: the reflex angle counts in the 360',
  exteriorAdjacent: 'An exterior angle at a corner, then the remaining interior angle',
  diagonalSub: 'The angles a diagonal makes with the sides, added up at a corner',
  algebra: 'Angles written as expressions in x',
  ratio: 'Angles in a ratio',
  twoEqual: 'Two equal unknown angles',
  doubleCount: 'Both diagonals make four triangles (720): the angles at the centre are not corners',
  concaveDiagonal: 'Which diagonal lies inside the quadrilateral',
  multiStep: 'An isosceles triangle and a second triangle inside one quadrilateral',
  verdict: 'Enough information, not enough, or contradictory facts',
  errorFind: 'Find the mistake in a wrong angle-sum calculation',
  possibleReflex: 'Which sets of four numbers can be the angles of a quadrilateral',
};

const linear = (m: number, k: number): string => `${m === 1 ? '' : m}x${k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${-k}`}`;
const FREE = ['E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T'];
const freeLetter = (used: string[]): string => FREE.find((letter) => !used.includes(letter))!;

interface Split {
  raw: Raw;
  p: number;
  q: number;
  d1: number;
  d2: number;
}

/** Corners [a, b, c, d] of ABCD, built on the diagonal BD (a reflex angle must be at B or D). */
function quadRaw(random: () => number, angles: number[], fixed: Partial<Split> = {}): Split {
  const [a, b, c, d] = angles;
  for (let tries = 0; tries < 400; tries += 1) {
    const p = fixed.p ?? ri(random, 15, b - 15);
    const q = b - p;
    const d1 = fixed.d1 ?? 180 - a - p;
    const d2 = 180 - c - q;
    if (p < 15 || q < 15 || d1 < 15 || d2 < 15 || p > 165 || q > 165 || d1 + d2 !== d) {
      if (fixed.p !== undefined) break;
      continue;
    }
    return { raw: quadFromSplit(a, p, d1, c, q, d2), p, q, d1, d2 };
  }
  throw new Error('no diagonal split: draw again');
}

/** Four convex angles summing to 360. */
function convexAngles(random: () => number, five: boolean, min = 50, max = 140): number[] {
  const step = five ? 5 : 1;
  for (let tries = 0; tries < 500; tries += 1) {
    const [a, b, c] = [0, 1, 2].map(() => step * ri(random, Math.ceil(min / step), Math.floor(max / step)));
    const d = 360 - a - b - c;
    if (d >= min && d <= max && d % step === 0) return [a, b, c, d];
  }
  throw new Error('no angles');
}

// --- basic ---------------------------------------------------------------------------------------------------------------------

function missingAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const angles = convexAngles(random, ctx.difficulty === 'basic');
    const { raw } = quadRaw(random, angles);
    const at = ri(random, 0, 3);
    const m = corner(names, names[at], angles[at]);
    const tag = askedMark(m);
    const marks = angles.map((value, i) => (i === at ? tag.shown : corner(names, names[i], value, { label: `${value}°` })));
    const given = angles.filter((_, i) => i !== at);
    const sum = given.reduce((s, n) => s + n, 0);
    return make(ctx, 'missingAngle', {
      promptKey: Q('missingAngle'),
      promptValues: { name: names.join(''), given: given.map((n) => `${n}°`).join(', '), target: `∠${m.from}${names[at]}${m.to}` },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, reveal: [tag.revealed], ask: { at: names[at], from: m.from, to: m.to }, summary: 'quad' }),
      response: degreesAnswer(angles[at]),
      explanationKey: X('missingAngle'),
      explanationValues: { sum: `${sum}°`, answer: `${angles[at]}°` },
      steps: [display(`${given.join('° + ')}° = ${sum}°`), display(`360° − ${sum}° = ${angles[at]}°`)],
      traps: degreeTraps(angles[at], [[180 - sum > 0 ? 180 - sum : 0, T('used180')], [sum, T('gaveSum')], [540 - sum, T('used540')]]),
      answerText: `${angles[at]}°`,
    });
  });
}

function splitDiagonal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const angles = convexAngles(random, true);
    const { raw } = quadRaw(random, angles);
    const diag = `${names[1]}${names[3]}`;
    const ask = pick(random, ['count', 'sum', 'sum'] as const);
    const answer = ask === 'count' ? 2 : 360;
    return make(ctx, 'splitDiagonal', {
      promptKey: Q(ask === 'count' ? 'splitCount' : 'splitSum'),
      promptValues: { name: names.join(''), diag, t1: `${names[0]}${names[1]}${names[3]}`, t2: `${names[2]}${names[1]}${names[3]}` },
      poly: figure(placed(raw, names, random), { outline: names, segments: [{ a: names[1], b: names[3], dashed: true }], angles: [], summary: 'quadDiagonal' }),
      response: unitsAnswer(answer),
      explanationKey: X(ask === 'count' ? 'splitCount' : 'splitSum'),
      explanationValues: { diag },
      steps: ask === 'sum' ? [display('180° + 180° = 360°')] : undefined,
      traps: dedupeTraps(ask === 'count' ? [{ answer: '3', messageKey: T('threeTriangles') }, { answer: '4', messageKey: T('fourTriangles') }] : [{ answer: '180', messageKey: T('oneTriangleOnly') }, { answer: '540', messageKey: T('threeTrianglesSum') }, { answer: '720', messageKey: T('fourTrianglesSum') }], [String(answer)]),
      answerText: String(answer),
    });
  });
}

type Kind = 'convex' | 'concave' | 'crossing';

function kindOf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const kind = pick(random, ['convex', 'concave', 'crossing'] as Kind[]);
    let angles: number[];
    if (kind === 'concave') {
      const r = ri(random, 195, 260);
      const rest = 360 - r;
      const a = ri(random, 25, rest - 50);
      const c = ri(random, 25, rest - a - 25);
      angles = chance(random) ? [a, r, c, rest - a - c] : [a, rest - a - c, c, r];
    } else angles = convexAngles(random, false, 45, 135);
    const { raw } = quadRaw(random, angles);
    const points = placed(raw, names, random);
    const order = kind === 'crossing' ? [names[0], names[2], names[1], names[3]] : names;
    const draft: PolyFigure = { points, outline: order, angles: [], crossing: kind === 'crossing' };
    // The answer comes from measuring the drawing, not from the kind that was requested.
    const actual: Kind = outlineCrosses(draft) ? 'crossing' : isConvex(draft) ? 'convex' : 'concave';
    if (actual !== kind) throw new Error('drawing is not the requested kind');
    const picked = choiceOf(
      (['convex', 'concave', 'crossing'] as Kind[]).map((id) => ({ id, labelKey: K(`common.quadKind.${id}`), right: id === actual, why: T(`kind_${id}_wrong`) })),
      random,
    );
    return make(ctx, 'kindOf', {
      promptKey: Q('kindOf'),
      poly: { ...draft, summary: kind === 'crossing' ? 'bowtie' : 'quad' },
      ...picked,
      explanationKey: X(`kind_${actual}`),
    });
  });
}

function equalUnknown(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const d = pick(random, [60, 90, 105, 120, 135, 150]);
    const x = (360 - d) / 3;
    const names = vertexNames(random, 4);
    const at = ri(random, 0, 3);
    const angles = [0, 1, 2, 3].map((i) => (i === at ? d : x));
    const { raw } = quadRaw(random, angles);
    const marks = angles.map((value, i) => (i === at ? corner(names, names[i], value, { label: `${d}°` }) : corner(names, names[i], value, { label: 'x°', ticks: 1 })));
    return make(ctx, 'equalUnknown', {
      promptKey: Q('equalUnknown'),
      promptValues: { name: names.join(''), d: `${d}°` },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, summary: 'quad' }),
      response: unitsAnswer(x),
      explanationKey: X('equalUnknown'),
      explanationValues: { d: `${d}°`, rest: `${360 - d}°`, x: `${x}°` },
      steps: [display(`3x + ${d}° = 360°`), display(`3x = ${360 - d}°`), display(`x = ${x}°`)],
      traps: dedupeTraps([{ answer: String(360 - d), messageKey: T('forgotDivideThree') }, { answer: String((180 - d) / 3 > 0 && Number.isInteger((180 - d) / 3) ? (180 - d) / 3 : 1), messageKey: T('used180') }, { answer: String(Math.floor((360 - d) / 4)), messageKey: T('dividedByFour') }], [String(x)]),
      answerText: `${x}°`,
    });
  });
}

function allEqual(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const { raw } = quadRaw(random, [90, 90, 90, 90]);
    const at = ri(random, 0, 3);
    const m = corner(names, names[at], 90, { ticks: 1 });
    const tag = askedMark({ ...m, right: false });
    const marks = [0, 1, 2, 3].map((i) => (i === at ? { ...tag.shown, ticks: 1 } : corner(names, names[i], 90, { ticks: 1 })));
    return make(ctx, 'allEqual', {
      promptKey: Q('allEqual'),
      promptValues: { name: names.join('') },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, reveal: [{ ...tag.revealed, ticks: 1 }], ask: { at: names[at], from: m.from, to: m.to }, summary: 'quad' }),
      response: degreesAnswer(90),
      explanationKey: X('allEqual'),
      steps: [display('4x = 360°'), display('x = 90°')],
      traps: degreeTraps(90, [[45, T('used180')], [120, T('guessed120')], [180, T('gaveStraight')], [60, T('guessed60')]]),
      answerText: '90°',
    });
  });
}

function possibleSet(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['ok', 'ok', 'off', 'is180'] as const);
    let angles: number[];
    if (kind === 'ok') angles = convexAngles(random, true, 40, 150);
    else if (kind === 'off') {
      angles = convexAngles(random, true, 40, 150);
      angles[ri(random, 0, 3)] += pick(random, [-20, -10, 10, 20]);
    } else {
      // Four angles that add up to 180, the number a student might wrongly expect.
      const three = [0, 1, 2].map(() => 5 * ri(random, 4, 11));
      angles = shuffle([...three, 180 - three.reduce((s, n) => s + n, 0)], random);
      if (angles[3] < 5 || angles.some((n) => n <= 0)) throw new Error('bad set');
    }
    const sum = angles.reduce((s, n) => s + n, 0);
    const yes = sum === 360 && angles.every((n) => n > 0);
    const answer = yesNo(yes, { yes: kind === 'is180' ? T('used180') : T('sumNot360'), no: T('sumIs360') });
    return make(ctx, 'possibleSet', {
      promptKey: Q('possibleSet'),
      promptValues: { angles: angles.map((n) => `${n}°`).join(', ') },
      ...answer,
      explanationKey: X(yes ? 'possibleYes' : 'possibleNo'),
      explanationValues: { sum: `${sum}°` },
      steps: [display(`${angles.join('° + ')}° = ${sum}°`)],
    });
  });
}

// --- intermediate -------------------------------------------------------------------------------------------------------------

function reflex(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const r = ri(random, 190, 280);
    const rest = 360 - r;
    const a = ri(random, 25, rest - 50);
    const c = ri(random, 25, rest - a - 25);
    const s = rest - a - c;
    const at = chance(random) ? 1 : 3;
    const angles = at === 1 ? [a, r, c, s] : [a, s, c, r];
    const { raw } = quadRaw(random, angles);
    const askReflex = chance(random);
    const askIndex = askReflex ? at : (at + 2) % 4 === 0 ? 0 : 2;
    const m = corner(names, names[askIndex], angles[askIndex]);
    const tag = askedMark(m);
    const marks = angles.map((value, i) => (i === askIndex ? tag.shown : corner(names, names[i], value, { label: `${value}°` })));
    const given = angles.filter((_, i) => i !== askIndex);
    const sum = given.reduce((x, y) => x + y, 0);
    return make(ctx, 'reflex', {
      promptKey: Q(askReflex ? 'reflexFind' : 'reflexGiven'),
      promptValues: { name: names.join(''), reflexAt: names[at], r: `${r}°`, target: `∠${m.from}${names[askIndex]}${m.to}` },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, reveal: [tag.revealed], ask: { at: names[askIndex], from: m.from, to: m.to, sweep: m.sweep }, summary: 'concave' }),
      response: degreesAnswer(angles[askIndex]),
      explanationKey: X(askReflex ? 'reflexFind' : 'reflexGiven'),
      explanationValues: { sum: `${sum}°`, answer: `${angles[askIndex]}°`, reflexAt: names[at] },
      steps: [display(`${given.join('° + ')}° = ${sum}°`), display(`360° − ${sum}° = ${angles[askIndex]}°`)],
      traps: dedupeTraps(
        askReflex ? [{ answer: String(360 - angles[askIndex]), messageKey: T('gaveOutsideAngle') }, { answer: String(180 - sum > 0 ? 180 - sum : 1), messageKey: T('used180') }] : [{ answer: String(sum), messageKey: T('gaveSum') }, { answer: String(180 - (sum - r) > 0 ? 180 - (sum - r) : 1), messageKey: T('used180') }],
        [String(angles[askIndex])],
      ),
      answerText: `${angles[askIndex]}°`,
    });
  });
}

function exteriorAdjacent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const e = freeLetter(names);
    const angles = convexAngles(random, false, 55, 130);
    const [a, b, c, d] = angles;
    const { raw } = quadRaw(random, angles);
    raw.E = [raw.C[0] + (raw.C[0] - raw.B[0]) * 0.45, raw.C[1] + (raw.C[1] - raw.B[1]) * 0.45];
    const ext = 180 - c;
    const extMark = mark(names[2], names[3], e, ext);
    const askD = chance(random);
    const asked = askD ? askedMark(corner(names, names[3], d)) : askedMark(corner(names, names[2], c));
    const marks: AngleMark[] = askD
      ? [corner(names, names[0], a, { label: `${a}°` }), corner(names, names[1], b, { label: `${b}°` }), { ...extMark, label: `${ext}°` }, asked.shown]
      : [{ ...extMark, label: `${ext}°` }, asked.shown];
    const answer = askD ? d : c;
    return make(ctx, 'exteriorAdjacent', {
      promptKey: Q(askD ? 'exteriorD' : 'exteriorC'),
      promptValues: { name: names.join(''), e, ext: `∠${names[3]}${names[2]}${e}`, ev: `${ext}°`, a: `${a}°`, b: `${b}°`, target: askD ? `∠${names[3]}` : `∠${names[2]}` },
      poly: figure(placed(raw, [...names, e], random), { outline: names, segments: [{ a: names[2], b: e, dashed: true }], angles: marks, reveal: [asked.revealed], ask: { at: askD ? names[3] : names[2], from: asked.shown.from, to: asked.shown.to }, summary: 'quadExterior' }),
      response: degreesAnswer(answer),
      explanationKey: X(askD ? 'exteriorD' : 'exteriorC'),
      explanationValues: { ev: `${ext}°`, c: `${c}°`, a: `${a}°`, b: `${b}°`, d: `${d}°`, sum: `${a + b + c}°` },
      steps: askD ? [display(`180° − ${ext}° = ${c}°`), display(`${a}° + ${b}° + ${c}° = ${a + b + c}°`), display(`360° − ${a + b + c}° = ${d}°`)] : [display(`180° − ${ext}° = ${c}°`)],
      traps: dedupeTraps(askD ? [{ answer: String(360 - a - b - ext), messageKey: T('usedExteriorAsInterior') }, { answer: String(c), messageKey: T('stoppedAtC') }] : [{ answer: String(ext), messageKey: T('gaveExterior') }, { answer: String(90 - ext > 0 ? 90 - ext : 1), messageKey: T('usedComplement') }], [String(answer)]),
      answerText: `${answer}°`,
    });
  });
}

function diagonalSub(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const angles = convexAngles(random, false, 55, 135);
    const [a, b, c, d] = angles;
    const { raw, p, q } = quadRaw(random, angles);
    const dm = corner(names, names[3], d);
    const tag = askedMark(dm);
    const marks: AngleMark[] = [corner(names, names[0], a, { label: `${a}°` }), corner(names, names[2], c, { label: `${c}°` }), mark(names[1], names[0], names[3], p, { label: `${p}°` }), mark(names[1], names[3], names[2], q, { label: `${q}°` }), tag.shown];
    return make(ctx, 'diagonalSub', {
      promptKey: Q('diagonalSub'),
      promptValues: { name: names.join(''), diag: `${names[1]}${names[3]}`, a: `${a}°`, c: `${c}°`, p: `${p}°`, q: `${q}°`, target: `∠${dm.from}${names[3]}${dm.to}` },
      poly: figure(placed(raw, names, random), { outline: names, segments: [{ a: names[1], b: names[3] }], angles: marks, reveal: [tag.revealed], ask: { at: names[3], from: dm.from, to: dm.to }, summary: 'quadDiagonal' }),
      response: degreesAnswer(d),
      explanationKey: X('diagonalSub'),
      explanationValues: { a: `${a}°`, c: `${c}°`, p: `${p}°`, q: `${q}°`, b: `${b}°`, d: `${d}°` },
      steps: [display(`${p}° + ${q}° = ${b}°`), display(`${a}° + ${b}° + ${c}° = ${a + b + c}°`), display(`360° − ${a + b + c}° = ${d}°`)],
      traps: degreeTraps(d, [[180 - a - p, T('oneTriangleAngle')], [180 - c - q, T('oneTriangleAngle')], [360 - a - c, T('forgotSubAngles')], [a + b + c, T('gaveSum')]]),
      answerText: `${d}°`,
    });
  });
}

function algebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const ms = shuffle([1, 2, 3, 1, 2, 1], random).slice(0, 4);
    const S = ms.reduce((s, m) => s + m, 0);
    // The constants must add up to 360 - S x: pick a small leftover R for which x comes out a whole number.
    const leftovers = shuffle([-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, -21, -9, 9, 21], random).filter((r) => (360 - r) % S === 0);
    if (leftovers.length === 0) throw new Error('no whole x: draw again');
    const x = (360 - leftovers[0]) / S;
    const k1 = ri(random, -12, 12);
    const k2 = ri(random, -12, 12);
    const ks = [k1, k2, ri(random, -12, 12), 0];
    ks[3] = leftovers[0] - k1 - k2 - ks[2];
    if (Math.abs(ks[3]) > 30) throw new Error('constants too large: draw again');
    const angles = ms.map((m, i) => m * x + ks[i]);
    if (angles.some((value) => value < 40 || value > 150)) throw new Error('angle out of range');
    const askX = ctx.difficulty === 'intermediate' && chance(random, 0.7);
    const which = ri(random, 0, 3);
    const { raw } = quadRaw(random, angles);
    const marks = angles.map((value, i) => corner(names, names[i], value, { label: `${linear(ms[i], ks[i])}°` }));
    return make(ctx, 'algebra', {
      promptKey: Q(askX ? 'algebraX' : 'algebraAngle'),
      promptValues: { name: names.join(''), target: `∠${names[which]}` },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, summary: 'quad' }),
      response: unitsAnswer(askX ? x : angles[which]),
      explanationKey: X(askX ? 'algebraX' : 'algebraAngle'),
      explanationValues: { x, answer: askX ? `${x}` : `${angles[which]}°` },
      steps: [display(`${ms.map((m, i) => `(${linear(m, ks[i])})`).join(' + ')} = 360`), display(`x = ${x}`)],
      traps: dedupeTraps(askX ? [{ answer: String(angles[0]), messageKey: T('gaveAngleNotX') }] : [{ answer: String(x), messageKey: T('gaveXNotAngle') }], [String(askX ? x : angles[which])]),
      answerText: askX ? String(x) : `${angles[which]}°`,
    });
  });
}

const RATIOS: number[][] = [[1, 2, 3, 4], [2, 3, 3, 4], [1, 1, 2, 2], [2, 3, 4, 6], [3, 4, 5, 6], [1, 2, 3, 3], [1, 2, 4, 5], [2, 2, 3, 5]];

function ratio(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const parts = pick(random, RATIOS);
    const total = parts.reduce((s, n) => s + n, 0);
    const k = 360 / total;
    const angles = parts.map((n) => n * k);
    const names = vertexNames(random, 4);
    const askX = chance(random);
    const largest = Math.max(...angles);
    const { raw } = quadRaw(random, angles);
    const marks = angles.map((value, i) => corner(names, names[i], value, { label: `${parts[i] === 1 ? '' : parts[i]}x°` }));
    return make(ctx, 'ratio', {
      promptKey: Q(askX ? 'ratioX' : 'ratioLargest'),
      promptValues: { name: names.join(''), ratio: parts.join(' : ') },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, summary: 'quad' }),
      response: unitsAnswer(askX ? k : largest),
      explanationKey: X(askX ? 'ratioX' : 'ratioLargest'),
      explanationValues: { ratio: parts.join(' : '), total, x: `${k}°`, largest: `${largest}°` },
      steps: [display(`${total}x = 360°`), display(`x = ${k}°`)],
      traps: dedupeTraps(askX ? [{ answer: String(largest), messageKey: T('gaveLargestNotX') }] : [{ answer: String(k), messageKey: T('gaveXNotAngle') }, { answer: String(Math.max(...parts)), messageKey: T('gavePartNotAngle') }], [String(askX ? k : largest)]),
      answerText: askX ? `${k}°` : `${largest}°`,
    });
  });
}

function twoEqual(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const c = ri(random, 60, 120);
    const d = ri(random, 60, 120);
    if ((360 - c - d) % 2 !== 0) throw new Error('odd');
    const x = (360 - c - d) / 2;
    if (x < 50 || x > 135) throw new Error('x out of range');
    const equalIdx = pick(random, [[0, 1], [0, 2]]);
    const others = [0, 1, 2, 3].filter((i) => !equalIdx.includes(i));
    const angles = [0, 0, 0, 0];
    equalIdx.forEach((i) => (angles[i] = x));
    angles[others[0]] = c;
    angles[others[1]] = d;
    const { raw } = quadRaw(random, angles);
    const marks = angles.map((value, i) => (equalIdx.includes(i) ? corner(names, names[i], value, { label: 'x°', ticks: 1 }) : corner(names, names[i], value, { label: `${value}°` })));
    return make(ctx, 'twoEqual', {
      promptKey: Q('twoEqual'),
      promptValues: { name: names.join(''), equal: equalIdx.map((i) => `∠${names[i]}`).join(' = '), c: `${c}°`, d: `${d}°` },
      poly: figure(placed(raw, names, random), { outline: names, angles: marks, summary: 'quad' }),
      response: unitsAnswer(x),
      explanationKey: X('twoEqual'),
      explanationValues: { c: `${c}°`, d: `${d}°`, rest: `${360 - c - d}°`, x: `${x}°` },
      steps: [display(`2x + ${c}° + ${d}° = 360°`), display(`2x = ${360 - c - d}°`), display(`x = ${x}°`)],
      traps: dedupeTraps([{ answer: String(360 - c - d), messageKey: T('forgotDivideTwo') }, { answer: String((180 - c - d) / 2 > 0 && Number.isInteger((180 - c - d) / 2) ? (180 - c - d) / 2 : 1), messageKey: T('used180') }], [String(x)]),
      answerText: `${x}°`,
    });
  });
}

// --- advanced -----------------------------------------------------------------------------------------------------------------------

function doubleCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const o = freeLetter(names);
    const [A, B, C, D] = names;
    const angles = convexAngles(random, false, 55, 125);
    const { raw } = quadRaw(random, angles);
    const points = placed(raw, names, random);
    const P = (id: string) => points.find((point) => point.id === id)!;
    // The diagonals AC and BD cross at O.
    const [a, c, b, d] = [P(A), P(C), P(B), P(D)];
    const den = (a.x - c.x) * (b.y - d.y) - (a.y - c.y) * (b.x - d.x);
    const t = ((a.x - b.x) * (b.y - d.y) - (a.y - b.y) * (b.x - d.x)) / den;
    const centre = { id: o, x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t };
    const all = [...points, centre];
    const draft: PolyFigure = { points: all, angles: [] };
    const around = [angleBetween(draft, o, A, B), angleBetween(draft, o, B, C), angleBetween(draft, o, C, D), angleBetween(draft, o, D, A)];
    const marks: AngleMark[] = [
      mark(o, A, B, around[0], { ticks: 1 }),
      mark(o, B, C, around[1], { ticks: 2 }),
      mark(o, C, D, around[2], { ticks: 1 }),
      mark(o, D, A, around[3], { ticks: 2 }),
    ];
    const ask = pick(random, ['total', 'corners', 'why'] as const);
    const baseFig = { outline: names, segments: [{ a: A, b: C, dashed: true }, { a: B, b: D, dashed: true }], angles: marks, unnamed: [o], summary: 'quadBoth' };
    const common = { promptValues: { name: names.join(''), centre: o }, poly: figure(all, baseFig) };
    if (ask === 'why') {
      const picked = choiceOf(
        [
          { id: 'centre', labelKey: O('whyCentre'), right: true },
          { id: 'fourTimes', labelKey: O('whyFour'), right: false, why: T('fourTrianglesWhy') },
          { id: 'overlap', labelKey: O('whyOverlap'), right: false, why: T('notOverlap') },
          { id: 'always', labelKey: O('whyAlways'), right: false, why: T('notAlways') },
        ],
        random,
      );
      return make(ctx, 'doubleCount', { promptKey: Q('doubleWhy'), ...common, ...picked, explanationKey: X('doubleWhy') });
    }
    const answer = ask === 'total' ? 720 : 360;
    return make(ctx, 'doubleCount', {
      promptKey: Q(ask === 'total' ? 'doubleTotal' : 'doubleCorners'),
      ...common,
      response: unitsAnswer(answer),
      explanationKey: X(ask === 'total' ? 'doubleTotal' : 'doubleCorners'),
      steps: [display(ask === 'total' ? '4 × 180° = 720°' : '720° − 360° = 360°')],
      traps: dedupeTraps(ask === 'total' ? [{ answer: '360', messageKey: T('twoTrianglesOnly') }, { answer: '540', messageKey: T('threeTrianglesSum') }] : [{ answer: '720', messageKey: T('gaveAll') }, { answer: '180', messageKey: T('oneTriangleOnly') }], [String(answer)]),
      answerText: String(answer),
    });
  });
}

/** Is the straight segment between two corners inside the polygon? (its midpoint is inside, decided on the drawing) */
function diagonalInside(fig: PolyFigure, a: string, b: string): boolean {
  const pa = pointOf(fig, a);
  const pb = pointOf(fig, b);
  return insidePolygon({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }, (fig.outline ?? []).map((id) => pointOf(fig, id)));
}

function concaveDiagonal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const concave = chance(random, 0.65);
    let angles: number[];
    if (concave) {
      const r = ri(random, 195, 265);
      const rest = 360 - r;
      const a = ri(random, 25, rest - 50);
      const c = ri(random, 25, rest - a - 25);
      angles = chance(random) ? [a, r, c, rest - a - c] : [a, rest - a - c, c, r];
    } else angles = convexAngles(random, false, 55, 125);
    const { raw } = quadRaw(random, angles);
    const fig: PolyFigure = { points: placed(raw, names, random), outline: names, angles: [], summary: concave ? 'concave' : 'quad' };
    const ac = diagonalInside(fig, names[0], names[2]);
    const bd = diagonalInside(fig, names[1], names[3]);
    const answer = ac && bd ? 'both' : ac ? `${names[0]}${names[2]}` : bd ? `${names[1]}${names[3]}` : 'none';
    if (answer === 'none') throw new Error('no diagonal inside');
    const picked = choiceOf(
      [
        { id: `${names[0]}${names[2]}`, right: answer === `${names[0]}${names[2]}`, why: T('diagonalOutside') },
        { id: `${names[1]}${names[3]}`, right: answer === `${names[1]}${names[3]}`, why: T('diagonalOutside') },
        { id: 'both', labelKey: O('bothDiagonals'), right: answer === 'both', why: T('notBothInside') },
      ],
      random,
    );
    return make(ctx, 'concaveDiagonal', {
      promptKey: Q('concaveDiagonal'),
      promptValues: { name: names.join('') },
      poly: fig,
      ...picked,
      explanationKey: X(answer === 'both' ? 'diagonalBoth' : 'diagonalOne'),
      explanationValues: { diag: answer, name: names.join('') },
    });
  });
}

function multiStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const a = 2 * ri(random, 20, 50);
    const base = (180 - a) / 2;
    const c = ri(random, 40, 105);
    const q = ri(random, 20, 180 - c - 20);
    const d2 = 180 - c - q;
    const b = base + q;
    const d = base + d2;
    if (d > 175 || b > 175 || d < 40) throw new Error('not convex enough');
    const { raw } = quadRaw(random, [a, b, c, d], { p: base, d1: base });
    const tag = askedMark(corner(names, names[3], d));
    const marks: AngleMark[] = [corner(names, names[0], a, { label: `${a}°` }), corner(names, names[2], c, { label: `${c}°` }), mark(names[1], names[3], names[2], q, { label: `${q}°` }), tag.shown];
    return make(ctx, 'multiStep', {
      promptKey: Q('multiStep'),
      promptValues: { name: names.join(''), legs: `${names[0]}${names[1]} = ${names[0]}${names[3]}`, diag: `${names[1]}${names[3]}`, aName: `∠${names[0]}`, cName: `∠${names[2]}`, a: `${a}°`, c: `${c}°`, q: `${q}°`, target: `∠${names[3]}` },
      poly: figure(placed(raw, names, random), {
        outline: names,
        segments: [{ a: names[1], b: names[3], dashed: true }],
        sides: [side(names[0], names[1], { ticks: 1 }), side(names[0], names[3], { ticks: 1 })],
        angles: marks,
        reveal: [tag.revealed],
        ask: { at: names[3], from: names[2], to: names[0] },
        summary: 'quadDiagonal',
      }),
      response: degreesAnswer(d),
      explanationKey: X('multiStep'),
      explanationValues: { base: `${base}°`, d2: `${d2}°`, d: `${d}°`, a: `${a}°` },
      steps: [display(`(180° − ${a}°) ÷ 2 = ${base}°`), display(`180° − ${c}° − ${q}° = ${d2}°`), display(`${base}° + ${d2}° = ${d}°`)],
      traps: degreeTraps(d, [[base, T('stoppedAtBase')], [d2, T('stoppedAtSecond')], [180 - a, T('forgotHalf')], [360 - a - c - q, T('forgotIsoBase')]]),
      answerText: `${d}°`,
    });
  });
}

function verdict(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['determined', 'insufficient', 'contradiction'] as Verdict[]);
    const names = vertexNames(random, 4);
    const e = freeLetter(names);
    const angles = convexAngles(random, true, 60, 120);
    const [a, b, c, d] = angles;
    const { raw } = quadRaw(random, angles);
    raw.E = [raw.D[0] + (raw.D[0] - raw.C[0]) * 0.45, raw.D[1] + (raw.D[1] - raw.C[1]) * 0.45];
    const wrong = 180 - d + 10 * pick(random, [1, 2, -1, -2]);
    const marks: AngleMark[] = [corner(names, names[0], a, { label: `${a}°` })];
    if (kind !== 'insufficient') marks.push(corner(names, names[1], b, { label: `${b}°` }), corner(names, names[2], c, { label: `${c}°` }));
    marks.push({ ...corner(names, names[3], d), label: '?', tone: 'warn' });
    if (kind === 'contradiction') marks.push(mark(names[3], names[0], e, wrong, { label: `${wrong}°` }));
    const withExtension = kind === 'contradiction';
    const points = placed(withExtension ? raw : { A: raw.A, B: raw.B, C: raw.C, D: raw.D }, withExtension ? [...names, e] : names, random);
    return make(ctx, 'verdict', {
      promptKey: Q('verdict'),
      promptValues: { name: names.join(''), target: `∠${names[3]}` },
      poly: figure(points, { outline: names, segments: withExtension ? [{ a: names[3], b: e, dashed: true }] : [], angles: marks, notToScale: true, summary: 'quad' }),
      ...verdictResponse(kind),
      explanationKey: X(`verdict_${kind}`),
      explanationValues: { a: `${a}°`, b: `${b}°`, c: `${c}°`, d: `${d}°`, ext: `${wrong}°`, fromExt: `${180 - wrong}°` },
    });
  });
}

function errorFind(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [a, b, c] = [0, 1, 2].map(() => 5 * ri(random, 10, 24));
    if (a + b + c > 300 || a + b + c < 190) throw new Error('fourth angle out of range');
    const mistake = pick(random, ['used180', 'stoppedAtSum', 'forgotOne'] as const);
    const wrong = mistake === 'used180' ? 180 - a - b - c : mistake === 'stoppedAtSum' ? a + b + c : 360 - a - b;
    if (wrong <= 0) throw new Error('wrong value not positive');
    const names = vertexNames(random, 4);
    const picked = choiceOf((['used180', 'stoppedAtSum', 'forgotOne'] as const).map((id) => ({ id, labelKey: O(`error_${id}`), labelValues: { a: `${a}°`, b: `${b}°`, c: `${c}°` }, right: id === mistake, why: T(`error_${id}_why`) })), random);
    return make(ctx, 'errorFind', {
      promptKey: Q('errorFind'),
      promptValues: { name: names.join(''), a: `${a}°`, b: `${b}°`, c: `${c}°`, wrong: `${wrong}°` },
      ...picked,
      explanationKey: X('errorFind'),
      explanationValues: { right: `${360 - a - b - c}°`, wrong: `${wrong}°`, a: `${a}°`, b: `${b}°`, c: `${c}°` },
    });
  });
}

function possibleReflex(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const valid = [0, 1, 2].map(() => 5 * ri(random, 8, 24));
    const sum = valid.reduce((s, n) => s + n, 0);
    const fourth = 360 - sum;
    if (fourth <= 0 || fourth > 330) throw new Error('fourth out of range');
    const good = shuffle([...valid, fourth], random);
    const off = shuffle([valid[0], valid[1], valid[2], fourth + pick(random, [-10, 10])], random);
    const zero = shuffle([valid[0], valid[1], 360 - valid[0] - valid[1], 0], random);
    const negative = shuffle([valid[0], valid[1], 360 - valid[0] - valid[1] + 20, -20], random);
    if (zero.some((n) => n > 340)) throw new Error('too large');
    const fmt = (list: number[]) => list.map((n) => `${n}°`).join(', ');
    const sets = [
      { id: fmt(good), right: true, why: undefined },
      { id: fmt(off), right: false, why: T('sumNot360') },
      { id: fmt(zero), right: false, why: T('zeroNotAngle') },
      { id: fmt(negative), right: false, why: T('negativeNotAngle') },
    ];
    if (new Set(sets.map((s) => s.id)).size !== 4) throw new Error('duplicate set');
    const picked = choiceOf(sets, random);
    return make(ctx, 'possibleReflex', {
      promptKey: Q('possibleReflex'),
      ...picked,
      explanationKey: X('possibleReflex'),
      explanationValues: { good: fmt(good) },
    });
  });
}

export const quadUnit = defineAlgUnit({
  id: 'quadAngleSum',
  prefix: 'triUnit.quad',
  unit: 'quadAngleSum',
  families: QUAD_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { missingAngle, splitDiagonal, kindOf, equalUnknown, allEqual, possibleSet, reflex, exteriorAdjacent, diagonalSub, algebra, ratio, twoEqual, doubleCount, concaveDiagonal, multiStep, verdict, errorFind, possibleReflex },
});

export const quadActivity = quadUnit.activity;
