/**
 * G7A-09, T2: the isosceles triangle. "Isosceles" means at least two equal
 * sides, so an equilateral triangle is a special case. Figures come from the
 * constraints (legs and base, or apex and base angles) and are turned at
 * random, so the apex is not always on top. Truth about a statement is decided
 * by measuring the drawing, never by a hand-written flag. The 180 degree angle
 * sum is not used here: it belongs to T3 and the mixed review.
 */
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { rat } from '../rational';
import { triFromAngles, triFromSides, type Raw } from '../polygons/polyBuild';
import { interiorAngles, lengthOf, type PolyFigure } from '../polygons/polyModel';
import { defineAlgUnit, choiceOf } from './algKit';
import { verdictResponse, type Verdict } from './angleKit';
import {
  K,
  T,
  ang,
  askedMark,
  chance,
  claimChoice,
  corner,
  dedupeTraps,
  degreeTraps,
  degreesAnswer,
  figure,
  lengthSide,
  makeFor,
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
  type Claim,
  type Ctx,
} from './triKit';

const make = makeFor('triIsosceles');
const Q = (name: string): string => K(`iso.q.${name}`);
const X = (name: string): string => K(`iso.x.${name}`);
const O = (name: string): string => K(`iso.opt.${name}`);

export const ISO_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['identify', 'nameParts', 'baseAngleEqual', 'legSide', 'inclusive', 'equalSidesFromAngles'],
  intermediate: ['perimeter', 'fold', 'statements', 'perimFromTotal', 'eqBase', 'baseAngleAlgebra'],
  advanced: ['isoAlgebra', 'twoCases', 'counterChoice', 'verdict', 'reasonFold', 'isoAlgebra'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const ISO_SKILLS: Record<string, string> = {
  identify: 'Is the triangle isosceles: at least two equal sides, equilateral included',
  nameParts: 'Name the base and the apex (also when the triangle is turned or upside down)',
  baseAngleEqual: 'Base angles of an isosceles triangle are equal',
  legSide: 'The two legs of an isosceles triangle are equal',
  inclusive: 'Statements about isosceles and equilateral triangles',
  equalSidesFromAngles: 'Equal angles tell which sides are equal',
  perimeter: 'Perimeter from the legs and the base',
  fold: 'Fold along the axis of symmetry: which parts land on each other',
  statements: 'Which statement about sides or angles is true (decided from the drawing)',
  perimFromTotal: 'Find the leg from the perimeter and the base',
  eqBase: 'An equilateral triangle with a chosen base: the apex follows the choice',
  baseAngleAlgebra: 'Equal base angles written as expressions in x',
  isoAlgebra: 'Equal legs written as expressions in x',
  twoCases: 'Perimeter and one side: the base can be one of two lengths',
  counterChoice: 'Choose the triangle that is a counterexample to a claim',
  verdict: 'Can the angle be found: enough, not enough, or the facts contradict each other',
  reasonFold: 'Why the base angles are equal (symmetry, by folding) and not another reason',
};

interface Iso {
  apex: string;
  b1: string;
  b2: string;
  outline: string[];
  points: ReturnType<typeof placed>;
}

/** An isosceles triangle with its apex at a random letter, from its apex angle or from legs and base. */
function iso(random: () => number, shape: { apex: number } | { legs: number; base: number }, turn?: number): Iso {
  const names = vertexNames(random, 3);
  const at = ri(random, 0, 2);
  const apex = names[at];
  const rest = names.filter((_, i) => i !== at);
  const [b1, b2] = chance(random) ? rest : [rest[1], rest[0]];
  const raw: Raw = 'apex' in shape ? triFromAngles(shape.apex, (180 - shape.apex) / 2, (180 - shape.apex) / 2) : triFromSides(shape.base, shape.legs, shape.legs);
  return { apex, b1, b2, outline: [apex, b1, b2], points: placed(raw, [apex, b1, b2], random, turn === undefined ? {} : { turn }) };
}

/** The axis of symmetry: the midpoint of the base gets a letter that no vertex uses. */
function withAxis(t: Iso) {
  const used = new Set(t.outline);
  const m = ['M', 'N', 'P', 'Q', 'R', 'S'].find((letter) => !used.has(letter))!;
  const [bx, by] = [t.points.find((p) => p.id === t.b1)!, t.points.find((p) => p.id === t.b2)!];
  return { m, points: [...t.points, { id: m, x: (bx.x + by.x) / 2, y: (bx.y + by.y) / 2 }] };
}

const legMarks = (t: Iso) =>[side(t.apex, t.b1, { ticks: 1 }), side(t.apex, t.b2, { ticks: 1 })];
const sideName = (a: string, b: string) => `${a}${b}`;

// --- basic ---------------------------------------------------------------------------------------------------------------------

function identify(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const base = ri(random, 3, 9);
    const kind = pick(random, ['equilateral', 'isosceles', 'isosceles', 'scalene'] as const);
    const other = base + (chance(random) ? 1 : -1) * ri(random, 1, 2);
    let lengths: number[];
    if (kind === 'equilateral') lengths = [base, base, base];
    else if (kind === 'isosceles') lengths = shuffle([base, base, other], random);
    else lengths = shuffle([base, base + 1, base + 2], random);
    const [ab, bc, ca] = lengths;
    const points = placed(triFromSides(bc, ca, ab), names, random);
    const pairs: [string, string][] = [[names[0], names[1]], [names[1], names[2]], [names[2], names[0]]];
    const sides = pairs.map(([a, b], i) => lengthSide(a, b, lengths[i]));
    const equalCount = [ab === bc, bc === ca, ca === ab].filter(Boolean).length;
    const isIsosceles = equalCount > 0;
    const answer = yesNo(isIsosceles, {
      yes: T('needTwoEqual'),
      no: kind === 'equilateral' ? T('equilateralIsIsosceles') : T('twoEqualEnough'),
    });
    const polygon = polygonName(random, names);
    return make(ctx, 'identify', {
      promptKey: Q('identify'),
      promptValues: { name: polygon },
      poly: figure(points, { outline: names, sides, angles: [], summary: 'triangle' }),
      ...answer,
      explanationKey: X(kind === 'equilateral' ? 'identifyEquilateral' : isIsosceles ? 'identifyYes' : 'identifyNo'),
      explanationValues: { name: polygon, sides: `${ab}, ${bc}, ${ca}` },
      steps: [display(`${ab}, ${bc}, ${ca}`)],
    });
  });
}

function nameParts(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const apexAngle = 2 * ri(random, 12, 55);
    const t = iso(random, { apex: apexAngle });
    const ask = pick(random, ['base', 'apex', 'leg'] as const);
    const sides = legMarks(t);
    const sideIds = [sideName(t.apex, t.b1), sideName(t.b1, t.b2), sideName(t.b2, t.apex)];
    const base = sideName(t.b1, t.b2);
    const legs = [sideIds[0], sideIds[2]];
    // "Leg" asks for the leg that meets the base at one named end, so that exactly one side is right.
    const options =
      ask === 'apex'
        ? t.outline.map((id) => ({ id, right: id === t.apex, why: T('notApex') }))
        : sideIds.map((id) => ({ id, right: ask === 'base' ? id === base : id === legs[0], why: ask === 'base' ? T('notBase') : T('notLeg') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'nameParts', {
      promptKey: Q(ask === 'base' ? 'nameBase' : ask === 'apex' ? 'nameApex' : 'nameLeg'),
      promptValues: { name: polygonName(random, t.outline), vertex: t.b1 },
      poly: figure(t.points, { outline: t.outline, sides, angles: [], summary: 'triangle' }),
      ...picked,
      explanationKey: X(ask === 'base' ? 'nameBase' : ask === 'apex' ? 'nameApex' : 'nameLeg'),
      explanationValues: { apex: t.apex, base, leg1: legs[0], leg2: legs[1] },
    });
  });
}

function baseAngleEqual(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const base = 5 * ri(random, 7, 16);
    const t = iso(random, { apex: 180 - 2 * base });
    const given = chance(random) ? t.b1 : t.b2;
    const asked = given === t.b1 ? t.b2 : t.b1;
    const gm = corner(t.outline, given, base, { label: `${base}°`, ticks: 1 });
    const am = corner(t.outline, asked, base, { ticks: 1 });
    const { shown, revealed } = askedMark(am);
    const polygon = `${t.apex}${t.b1}${t.b2}`;
    return make(ctx, 'baseAngleEqual', {
      promptKey: Q('baseAngleEqual'),
      promptValues: { name: polygon, legs: `${t.apex}${t.b1} = ${t.apex}${t.b2}`, given: ang(random, gm.from, given, gm.to), g: `${base}°`, target: ang(random, am.from, asked, am.to) },
      poly: figure(t.points, { outline: t.outline, sides: legMarks(t), angles: [gm, { ...shown, ticks: 1 }], reveal: [{ ...revealed, ticks: 1 }], ask: { at: asked, from: am.from, to: am.to }, summary: 'triangle' }),
      response: degreesAnswer(base),
      explanationKey: X('baseAngleEqual'),
      explanationValues: { base: `${base}°` },
      traps: degreeTraps(base, [[180 - base, T('gaveSupplement')], [90 - base, T('gaveComplement')], [2 * base, T('doubled')]]),
      answerText: `${base}°`,
    });
  });
}

function legSide(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const legs = ri(random, 4, 12);
    const base = ri(random, 3, 2 * legs - 3);
    const t = iso(random, { legs, base });
    const asked = chance(random) ? t.b1 : t.b2;
    const given = asked === t.b1 ? t.b2 : t.b1;
    const sides = [lengthSide(t.apex, given, legs, { ticks: 1 }), side(t.apex, asked, { ticks: 1 }), lengthSide(t.b1, t.b2, base)];
    return make(ctx, 'legSide', {
      promptKey: Q('legSide'),
      promptValues: { name: polygonName(random, t.outline), legs: `${t.apex}${t.b1} = ${t.apex}${t.b2}`, asked: `${t.apex}${asked}` },
      poly: figure(t.points, { outline: t.outline, sides, angles: [], askSide: { a: t.apex, b: asked }, summary: 'triangle' }),
      response: unitsAnswer(legs),
      explanationKey: X('legSide'),
      explanationValues: { legs, base },
      traps: dedupeTraps([{ answer: String(base), messageKey: T('gaveBase') }, { answer: String(legs + base), messageKey: T('addedSides') }], [String(legs)]),
      answerText: String(legs),
    });
  });
}

function inclusive(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 3, 9);
    let b = ri(random, 3, 9);
    while (b === a) b = ri(random, 3, 9);
    let c = ri(random, 3, 9);
    while (c === a || c === b) c = ri(random, 3, 9);
    const trueKind = pick(random, ['eqIsIso', 'twoEqual'] as const);
    const list: Claim[] = [
      { id: 'eqIsIso', labelKey: O(trueKind === 'eqIsIso' ? 'eqIsIso' : 'eqNotIso'), labelValues: { a }, holds: trueKind === 'eqIsIso', why: T('equilateralIsIsosceles') },
      { id: 'twoEqual', labelKey: O('twoEqualIso'), labelValues: { a, b }, holds: trueKind === 'twoEqual', why: T('twoEqualEnough') },
      { id: 'isoNotEq', labelKey: O('isoIsEq'), labelValues: { a, b }, holds: false, why: T('twoEqualNotEnough') },
      { id: 'noEqual', labelKey: O('distinctIso'), labelValues: { a, b, c }, holds: false, why: T('needTwoEqual') },
    ];
    const picked = claimChoice(list, random);
    return make(ctx, 'inclusive', {
      promptKey: Q('inclusive'),
      ...picked,
      explanationKey: X(trueKind === 'eqIsIso' ? 'inclusiveEq' : 'inclusiveTwo'),
      explanationValues: { a, b },
    });
  });
}

function equalSidesFromAngles(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const base = 5 * ri(random, 7, 16);
    const t = iso(random, { apex: 180 - 2 * base });
    const marks = [corner(t.outline, t.b1, base, { ticks: 1 }), corner(t.outline, t.b2, base, { ticks: 1 })];
    const right = `${t.apex}${t.b1} = ${t.apex}${t.b2}`;
    const wrong1 = `${t.b1}${t.b2} = ${t.apex}${t.b1}`;
    const wrong2 = `${t.b1}${t.b2} = ${t.apex}${t.b2}`;
    const picked = choiceOf(
      [
        { id: right, right: true },
        { id: wrong1, why: T('adjacentSides') },
        { id: wrong2, why: T('adjacentSides') },
      ],
      random,
    );
    return make(ctx, 'equalSidesFromAngles', {
      promptKey: Q('equalSidesFromAngles'),
      promptValues: { name: polygonName(random, t.outline), b1: t.b1, b2: t.b2 },
      poly: figure(t.points, { outline: t.outline, angles: marks, summary: 'triangle' }),
      ...picked,
      explanationKey: X('equalSidesFromAngles'),
      explanationValues: { b1: t.b1, b2: t.b2, apex: t.apex, right },
    });
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------------

function perimeter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const legs = ri(random, 4, 14);
    const base = ri(random, 3, 2 * legs - 3);
    const t = iso(random, { legs, base });
    const bothLegs = chance(random);
    const sides = [lengthSide(t.apex, t.b1, legs, { ticks: 1 }), bothLegs ? lengthSide(t.apex, t.b2, legs, { ticks: 1 }) : side(t.apex, t.b2, { ticks: 1 }), lengthSide(t.b1, t.b2, base)];
    const total = 2 * legs + base;
    return make(ctx, 'perimeter', {
      promptKey: Q(bothLegs ? 'perimeterBoth' : 'perimeterMarked'),
      promptValues: { name: polygonName(random, t.outline), legs, base },
      poly: figure(t.points, { outline: t.outline, sides, angles: [], askSide: 'perimeter', summary: 'triangle' }),
      response: unitsAnswer(total),
      explanationKey: X('perimeter'),
      explanationValues: { legs, base, total },
      steps: [display(`${legs} + ${legs} + ${base} = ${total}`)],
      traps: dedupeTraps([{ answer: String(legs + base), messageKey: T('oneLegOnly') }, { answer: String(3 * legs), messageKey: T('threeLegs') }, { answer: String(2 * base + legs), messageKey: T('twoBases') }], [String(total)]),
      answerText: String(total),
    });
  });
}

function fold(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const t = iso(random, { apex: 2 * ri(random, 14, 50) });
    const { m, points } = withAxis(t);
    const ask = pick(random, ['point', 'side', 'segment'] as const);
    const asked = chance(random) ? t.b1 : t.b2;
    const partner = asked === t.b1 ? t.b2 : t.b1;
    const rightId = ask === 'point' ? partner : ask === 'side' ? sideName(t.apex, partner) : sideName(m, partner);
    const ids =
      ask === 'point' ? [partner, t.apex, m] : ask === 'side' ? [sideName(t.apex, partner), sideName(t.b1, t.b2), sideName(t.apex, m)] : [sideName(m, partner), sideName(t.apex, m), sideName(t.apex, asked)];
    const picked = choiceOf(ids.map((id) => ({ id, right: id === rightId, why: T(ask === 'point' ? 'foldPoint' : ask === 'side' ? 'foldSide' : 'foldSegment') })), random);
    return make(ctx, 'fold', {
      promptKey: Q(ask === 'point' ? 'foldPoint' : ask === 'side' ? 'foldSide' : 'foldSegment'),
      promptValues: { name: polygonName(random, t.outline), axis: sideName(t.apex, m), asked, side: sideName(t.apex, asked), seg: sideName(m, asked) },
      poly: figure(points, { outline: t.outline, segments: [{ a: t.apex, b: m, dashed: true }], sides: legMarks(t), angles: [], summary: 'fold' }),
      ...picked,
      explanationKey: X(ask === 'point' ? 'foldPoint' : ask === 'side' ? 'foldSide' : 'foldSegment'),
      explanationValues: { axis: sideName(t.apex, m), asked, partner, side: sideName(t.apex, partner), seg: sideName(m, partner) },
    });
  });
}

function statements(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const t = iso(random, { apex: 2 * ri(random, 10, 44) });
    const [A, B, C] = t.outline;
    const fig: PolyFigure = figure(t.points, { outline: t.outline, sides: legMarks(t), angles: [], summary: 'triangle' });
    const near = (x: number, y: number) => Math.abs(x - y) < 1e-6;
    const angles = interiorAngles(fig);
    const ask = chance(random) ? 'sides' : 'angles';
    const list: Claim[] =
      ask === 'sides'
        ? [
            { id: `${A}${B} = ${A}${C}`, labelKey: '', holds: near(lengthOf(fig, A, B), lengthOf(fig, A, C)), why: T('wrongSidesStatement') },
            { id: `${B}${C} = ${A}${B}`, labelKey: '', holds: near(lengthOf(fig, B, C), lengthOf(fig, A, B)), why: T('baseNotLeg') },
            { id: `${B}${C} = ${A}${C}`, labelKey: '', holds: near(lengthOf(fig, B, C), lengthOf(fig, A, C)), why: T('baseNotLeg') },
          ]
        : [
            { id: `∠${B} = ∠${C}`, labelKey: '', holds: near(angles[B], angles[C]), why: T('wrongAnglesStatement') },
            { id: `∠${A} = ∠${B}`, labelKey: '', holds: near(angles[A], angles[B]), why: T('apexNotBase') },
            { id: `∠${A} = ∠${C}`, labelKey: '', holds: near(angles[A], angles[C]), why: T('apexNotBase') },
          ];
    const right = list.filter((c) => c.holds);
    if (right.length !== 1) throw new Error('not exactly one');
    const picked = choiceOf(list.map((c) => ({ id: c.id, right: c.holds, why: c.why })), random);
    return make(ctx, 'statements', {
      promptKey: Q(ask === 'sides' ? 'statementsSides' : 'statementsAngles'),
      promptValues: { name: polygonName(random, t.outline) },
      poly: fig,
      ...picked,
      explanationKey: X(ask === 'sides' ? 'statementsSides' : 'statementsAngles'),
      explanationValues: { right: right[0].id },
    });
  });
}

function perimFromTotal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const legs = ri(random, 4, 14);
    const base = ri(random, 3, 2 * legs - 3);
    const total = 2 * legs + base;
    const t = iso(random, { legs, base });
    const sides = [side(t.apex, t.b1, { ticks: 1 }), side(t.apex, t.b2, { ticks: 1 }), lengthSide(t.b1, t.b2, base)];
    return make(ctx, 'perimFromTotal', {
      promptKey: Q('perimFromTotal'),
      promptValues: { name: polygonName(random, t.outline), total, base, leg: `${t.apex}${t.b1}` },
      poly: figure(t.points, { outline: t.outline, sides, angles: [], askSide: { a: t.apex, b: t.b1 }, summary: 'triangle' }),
      response: unitsAnswer(legs),
      explanationKey: X('perimFromTotal'),
      explanationValues: { total, base, rest: total - base, legs },
      steps: [display(`${total} − ${base} = ${total - base}`), display(`${total - base} ÷ 2 = ${legs}`)],
      traps: dedupeTraps([{ answer: String(total - base), messageKey: T('forgotHalve') }, { answer: String(Math.floor(total / 2)), messageKey: T('halvedTotal') }, { answer: String(Math.floor((total - base) / 3)), messageKey: T('dividedByThree') }], [String(legs)]),
      answerText: String(legs),
    });
  });
}

function eqBase(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const points = placed(triFromAngles(60, 60, 60), names, random);
    const baseIds = [names[1], names[2]].sort();
    const apex = names[0];
    const sides = [side(names[0], names[1], { ticks: 1 }), side(names[1], names[2], { ticks: 1, tone: 'warn' }), side(names[2], names[0], { ticks: 1 })];
    const picked = choiceOf(names.map((id) => ({ id, right: id === apex, why: T('apexNotOnBase') })), random);
    return make(ctx, 'eqBase', {
      promptKey: Q('eqBase'),
      promptValues: { name: polygonName(random, names), base: baseIds.join('') },
      poly: figure(points, { outline: names, sides, angles: [], summary: 'triangle' }),
      ...picked,
      explanationKey: X('eqBase'),
      explanationValues: { apex, base: baseIds.join('') },
    });
  });
}

const linear = (m: number, k: number): string => `${m === 1 ? '' : m}x${k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${-k}`}`;

function baseAngleAlgebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const x = ri(random, 5, 20);
    const m1 = ri(random, 1, 4);
    let m2 = ri(random, 1, 4);
    while (m2 === m1) m2 = ri(random, 1, 4);
    const value = ri(random, 30, 80);
    // Two expressions with the same value at x: m1 x + k1 = m2 x + k2 = value.
    const k1v = value - m1 * x;
    const k2v = value - m2 * x;
    if (Math.abs(k1v) > 30 || Math.abs(k2v) > 30) throw new Error('constants too large: draw again');
    const t = iso(random, { apex: 180 - 2 * value });
    const e1 = linear(m1, k1v);
    const e2 = linear(m2, k2v);
    const askX = ctx.difficulty !== 'advanced' && chance(random);
    const marks = [corner(t.outline, t.b1, value, { label: `${e1}°`, ticks: 1 }), corner(t.outline, t.b2, value, { label: `${e2}°`, ticks: 1 })];
    return make(ctx, 'baseAngleAlgebra', {
      promptKey: Q(askX ? 'baseAngleAlgebraX' : 'baseAngleAlgebraAngle'),
      promptValues: { name: polygonName(random, t.outline), legs: `${t.apex}${t.b1} = ${t.apex}${t.b2}` },
      poly: figure(t.points, { outline: t.outline, sides: legMarks(t), angles: marks, summary: 'triangle' }),
      response: unitsAnswer(askX ? x : value),
      explanationKey: X(askX ? 'baseAngleAlgebraX' : 'baseAngleAlgebraAngle'),
      explanationValues: { e1: display(`${e1}°`), e2: display(`${e2}°`), x, value: `${value}°` },
      steps: [display(`${e1} = ${e2}`), display(`x = ${x}`)],
      traps: dedupeTraps(askX ? [{ answer: String(value), messageKey: T('gaveAngleNotX') }] : [{ answer: String(x), messageKey: T('gaveXNotAngle') }], [String(askX ? x : value)]),
      answerText: askX ? String(x) : `${value}°`,
    });
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------------------

function isoAlgebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const x = ri(random, 3, 12);
    const m1 = ri(random, 2, 5);
    const m2 = ri(random, 1, m1 - 1);
    const legs = ri(random, 8, 28);
    const k1 = legs - m1 * x;
    const k2 = legs - m2 * x;
    if (Math.abs(k1) > 15 || Math.abs(k2) > 15 || k1 === k2) throw new Error('constants: draw again');
    const base = ri(random, 4, 2 * legs - 4);
    const t = iso(random, { legs, base });
    const e1 = linear(m1, k1);
    const e2 = linear(m2, k2);
    const ask = pick(random, ['x', 'leg', 'perimeter'] as const);
    const sides = [side(t.apex, t.b1, { ticks: 1, label: e1 }), side(t.apex, t.b2, { ticks: 1, label: e2 }), lengthSide(t.b1, t.b2, base)];
    const answer = ask === 'x' ? x : ask === 'leg' ? legs : 2 * legs + base;
    return make(ctx, 'isoAlgebra', {
      promptKey: Q(ask === 'x' ? 'isoAlgebraX' : ask === 'leg' ? 'isoAlgebraLeg' : 'isoAlgebraPerimeter'),
      promptValues: { name: polygonName(random, t.outline) },
      poly: figure(t.points, { outline: t.outline, sides, angles: [], summary: 'triangle' }),
      response: unitsAnswer(answer),
      explanationKey: X(ask === 'x' ? 'isoAlgebraX' : ask === 'leg' ? 'isoAlgebraLeg' : 'isoAlgebraPerimeter'),
      explanationValues: { e1: display(e1), e2: display(e2), x, legs, base, total: 2 * legs + base },
      steps: [display(`${e1} = ${e2}`), display(`x = ${x}`)],
      traps: dedupeTraps(
        ask === 'x' ? [{ answer: String(legs), messageKey: T('gaveLegNotX') }] : ask === 'leg' ? [{ answer: String(x), messageKey: T('gaveXNotLeg') }] : [{ answer: String(2 * legs), messageKey: T('forgotBase') }, { answer: String(legs + base), messageKey: T('oneLegOnly') }],
        [String(answer)],
      ),
      answerText: String(answer),
    });
  });
}

function twoCases(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const s = ri(random, 4, 12);
    const leg = ri(random, Math.floor(s / 2) + 1, Math.floor((3 * s - 1) / 2));
    if (leg === s || 2 * leg <= s || 2 * leg >= 3 * s) throw new Error('constraints: draw again');
    const total = s + 2 * leg;
    const options = [s, 2 * leg - s];
    return make(ctx, 'twoCases', {
      promptKey: Q('twoCases'),
      promptValues: { total, s },
      response: { type: 'numeric', accept: { kind: 'equals', values: options.map((n) => rat(n)) }, style: 'decimal', example: rat(options[0]) },
      explanationKey: X('twoCases'),
      explanationValues: { total, s, leg, other: 2 * leg - s },
      steps: [display(`${s}, ${leg}, ${leg}`), display(`${s}, ${s}, ${2 * leg - s}`)],
      traps: dedupeTraps([{ answer: String(leg), messageKey: T('gaveLegNotBase') }, { answer: String(total - s), messageKey: T('gaveRest') }], options.map(String)),
      answerText: `${options[0]} / ${options[1]}`,
    });
  });
}

function counterChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const claim = pick(random, ['exactlyTwo', 'baseShortest'] as const);
    const a = ri(random, 4, 9);
    const small = a - ri(random, 1, 2);
    const big = a + ri(random, 1, 2);
    const c = a + ri(random, 3, 4);
    const fmt = (x: number, y: number, z: number) => `${x}, ${y}, ${z}`;
    const options =
      claim === 'exactlyTwo'
        ? [
            { id: fmt(a, a, a), right: true },
            { id: fmt(a, a, big), right: false, why: T('exactlyTwoHolds') },
            { id: fmt(a, small, c), right: false, why: T('notIsosceles') },
          ]
        : [
            { id: fmt(a, a, big), right: true },
            { id: fmt(a, a, small), right: false, why: T('baseShortHolds') },
            { id: fmt(small, a, c), right: false, why: T('notIsosceles') },
          ];
    if (claim === 'baseShortest' && !(big > a && c > a && small < a)) throw new Error('unreachable');
    const picked = choiceOf(options, random);
    return make(ctx, 'counterChoice', {
      promptKey: Q(claim === 'exactlyTwo' ? 'counterExactlyTwo' : 'counterBaseShortest'),
      ...picked,
      explanationKey: X(claim === 'exactlyTwo' ? 'counterExactlyTwo' : 'counterBaseShortest'),
      explanationValues: { a, big },
    });
  });
}

function verdict(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['determined', 'insufficient', 'contradiction'] as Verdict[]);
    const value = 5 * ri(random, 8, 16);
    const t = iso(random, { apex: 180 - 2 * value });
    const other = value + 5 * ri(random, 1, 3);
    const marks = [
      corner(t.outline, t.b1, value, { label: `${value}°` }),
      kind === 'contradiction' ? corner(t.outline, t.b2, other, { label: `${other}°` }) : corner(t.outline, t.b2, value, { label: '?', tone: 'warn' }),
    ];
    const sides = kind === 'insufficient' ? [] : legMarks(t);
    return make(ctx, 'verdict', {
      promptKey: Q(kind === 'contradiction' ? 'verdictBoth' : 'verdictOne'),
      promptValues: { name: polygonName(random, t.outline), b1: t.b1, b2: t.b2, legs: `${t.apex}${t.b1} = ${t.apex}${t.b2}` },
      poly: figure(t.points, { outline: t.outline, sides, angles: marks, notToScale: true, summary: 'triangle' }),
      ...verdictResponse(kind),
      explanationKey: X(`verdict_${kind}`),
      explanationValues: { value: `${value}°`, other: `${other}°` },
    });
  });
}

function reasonFold(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const t = iso(random, { apex: 2 * ri(random, 14, 50) });
    const { m, points } = withAxis(t);
    const picked = choiceOf(
      [
        { id: 'fold', labelKey: O('reasonFold'), right: true },
        { id: 'longest', labelKey: O('reasonLongest'), right: false, why: T('reasonLongestWhy') },
        { id: 'looks', labelKey: O('reasonLooks'), right: false, why: T('reasonLooksWhy') },
        { id: 'apexBig', labelKey: O('reasonApex'), right: false, why: T('reasonApexWhy') },
      ],
      random,
    );
    return make(ctx, 'reasonFold', {
      promptKey: Q('reasonFold'),
      promptValues: { name: polygonName(random, t.outline), b1: t.b1, b2: t.b2, axis: `${t.apex}${m}` },
      poly: figure(points, { outline: t.outline, segments: [{ a: t.apex, b: m, dashed: true }], sides: legMarks(t), angles: [], summary: 'fold' }),
      ...picked,
      explanationKey: X('reasonFold'),
      explanationValues: { axis: `${t.apex}${m}`, b1: t.b1, b2: t.b2 },
    });
  });
}

export const isoUnit = defineAlgUnit({
  id: 'triIsosceles',
  prefix: 'triUnit.iso',
  unit: 'triIsosceles',
  families: ISO_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { identify, nameParts, baseAngleEqual, legSide, inclusive, equalSidesFromAngles, perimeter, fold, statements, perimFromTotal, eqBase, baseAngleAlgebra, isoAlgebra, twoCases, counterChoice, verdict, reasonFold },
});

export const isoActivity = isoUnit.activity;
