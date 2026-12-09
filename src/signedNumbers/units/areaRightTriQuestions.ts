/**
 * G7A-11, the area of a right triangle: the two perpendicular legs are the
 * base and the height, whatever way the triangle is turned; the triangle is
 * half of the rectangle on its legs. Hypotenuse and legs are told apart
 * (the hypotenuse is not the height), areas are compared and found backwards,
 * and triangles sit in coordinates and inside composite figures. There is no
 * Pythagorean theorem: a hypotenuse is only ever given, never worked out.
 */
import { add, eq, mul, rat, sub, type Rational } from '../rational';
import { display, bin, num as lit, vr } from '../exprTree';
import type { AlgExprResponse, OpenCondition, SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptText } from '../plane/planeModel';
import type { Raw } from '../polygons/polyBuild';
import { defineAlgUnit, shown } from './algKit';
import { dot, planeFor } from './planeKit';
import { TRIANGLE_COST_SKILL, triangleCostBuilder } from './areaCostQuestions';
import {
  K,
  answer,
  area,
  asked,
  chance,
  choiceOf,
  claimChoice,
  figureOf,
  given,
  length,
  makeFor,
  named,
  num,
  pick,
  renamed,
  ri,
  rightAt,
  sound,
  traps,
  vertexNames,
  SUMMARY,
  UNIT_PAIRS,
  U,
  type Ctx,
  type Option,
} from './areaKit';

const make = makeFor('paRightTri');
const Q = (name: string): string => K(`rt.q.${name}`);
const X = (name: string): string => K(`rt.x.${name}`);

export const RT_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['areaLegs', 'identifyLegs', 'halfRect', 'coordTri', 'decimalLegs', 'whyHalf'],
  intermediate: ['missingLeg', 'compareAreas', 'hypTrap', 'scaleLeg', 'cutCorner', 'compositeRect', 'priceTriangle'],
  advanced: ['constructLegs', 'insufficient', 'algebraArea', 'coordConstruct', 'diagnose', 'cutCorner'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const RT_SKILLS: Record<string, string> = {
  areaLegs: 'Area of a right triangle from its two legs, in any turned position',
  identifyLegs: 'Find the legs (the sides at the right angle) and the hypotenuse',
  halfRect: 'A right triangle is half the rectangle on its legs',
  coordTri: 'Area of a right triangle on a coordinate grid with horizontal and vertical legs',
  decimalLegs: 'Area with legs that are decimals',
  whyHalf: 'The formula S = a b / 2 against look-alike formulas',
  missingLeg: 'A missing leg from the area and the other leg',
  compareAreas: 'Compare the areas of two right triangles',
  hypTrap: 'The hypotenuse is a side but not the height: three sides given',
  scaleLeg: 'What happens to the area when a leg is multiplied',
  cutCorner: 'A right triangle cut from a corner of a rectangle',
  compositeRect: 'A rectangle with a right triangle on it',
  constructLegs: 'Legs for a given area (every valid answer accepted)',
  insufficient: 'What can be found from the lengths shown: area, perimeter, both or neither',
  algebraArea: 'Area of a right triangle with legs written with x',
  coordConstruct: 'The third vertex of a right triangle with a given area, on a grid',
  diagnose: 'Find the mistake in a right-triangle area',
  priceTriangle: TRIANGLE_COST_SKILL,
};

/** Pythagorean triples used only as given numbers (a hypotenuse that is told, never computed). */
const TRIPLES: [number, number, number][] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [15, 20, 25], [7, 24, 25]];

const unitsOf = (random: () => number): { u: string; u2: string } => {
  const u = pick(random, UNIT_PAIRS);
  return { u, u2: U.sq(u) };
};

/** Raw coordinates of a right triangle with the right angle at one of the named vertices. */
function rtRaw(names: string[], rightIndex: number, p: number, q: number): Raw {
  const others = names.filter((_, i) => i !== rightIndex);
  const raw: Raw = {};
  names.forEach((name, i) => {
    raw[name] = i === rightIndex ? [0, 0] : name === others[0] ? [p, 0] : [0, q];
  });
  return raw;
}

interface RtParts {
  names: string[];
  /** The right-angle vertex, then the end of the first and of the second leg. */
  R: string;
  P: string;
  Q: string;
  raw: Raw;
}

function rtParts(random: () => number, p: number, q: number): RtParts {
  const names = vertexNames(random, 3);
  const rightIndex = ri(random, 0, 2);
  const [first, second] = names.filter((_, i) => i !== rightIndex);
  return { names, R: names[rightIndex], P: first, Q: second, raw: rtRaw(names, rightIndex, p, q) };
}

const turnAny = (random: () => number): number => Math.floor(random() * 360);

// --- basic -----------------------------------------------------------------------------------------------------------------

function areaLegs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const p = ri(random, 3, 12);
    const q = ri(random, 2, 9);
    const t = rtParts(random, p, q);
    const { u, u2 } = unitsOf(random);
    const value = rat(p * q, 2);
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, p), given(t.R, t.Q, q)], angles: [rightAt(t.R, t.P, t.Q)], measures: [area('ask', value, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'areaLegs', {
      promptKey: Q('areaLegs'),
      promptValues: { name: t.names.join(''), u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('areaLegs'),
      explanationValues: { p, q, product: p * q, value: num(value), u2 },
      steps: [display(`${p} × ${q} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[p * q, K('trap.forgotHalf')], [p + q, K('trap.addedLegs')], [(p + q) / 2, K('trap.averagedLegs')]]),
      answerText: num(value),
    });
  });
}

function identifyLegs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const p = ri(random, 4, 9);
    const q = ri(random, 4, 9);
    const t = rtParts(random, p, q);
    const pairs = [`${t.R}${t.P}`, `${t.R}${t.Q}`, `${t.P}${t.Q}`];
    const legs = `${t.R}${t.P} ${t.R}${t.Q}`;
    const options: Option[] = [
      { id: `${t.R}${t.P} + ${t.R}${t.Q}`, right: true },
      { id: `${t.R}${t.P} + ${t.P}${t.Q}`, right: false, why: K('trap.usedHypotenuse') },
      { id: `${t.R}${t.Q} + ${t.P}${t.Q}`, right: false, why: K('trap.usedHypotenuse') },
    ];
    const picked = choiceOf(options, random);
    const figure = figureOf(random, t.raw, { outline: t.names, angles: [rightAt(t.R, t.P, t.Q)], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'identifyLegs', {
      promptKey: Q('identifyLegs'),
      promptValues: { name: t.names.join('') },
      poly: figure,
      response: picked.response,
      explanationKey: X('identifyLegs'),
      explanationValues: { R: t.R, hyp: pairs[2], legs },
      traps: picked.traps,
      answerText: options[0].id,
    });
  });
}

function halfRect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const w = ri(random, 3, 11);
    const h = ri(random, 2, 8);
    const { u, u2 } = unitsOf(random);
    const value = rat(w * h, 2);
    const raw = renamed({ A: [0, 0], B: [w, 0], C: [w, h], D: [0, h] }, names);
    const figure = figureOf(random, raw, { outline: names, segments: [{ a: A, b: C, dashed: true }], sides: [given(A, B, w), given(B, C, h)], angles: [rightAt(B, A, C)], measures: [area('ask', value, [[A, B, C]])], summary: SUMMARY('rectangleDiagonal') }, { turn: false, mirror: false });
    return make(ctx, 'halfRect', {
      promptKey: Q('halfRect'),
      promptValues: { tri: `${A}${B}${C}`, rect: names.join(''), diagonal: `${A}${C}`, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('halfRect'),
      explanationValues: { w, h, whole: w * h, value: num(value), u2 },
      steps: [display(`${w} × ${h} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[w * h, K('trap.wholeRectangle')], [w + h, K('trap.addedLegs')]]),
      answerText: num(value),
    });
  });
}

function coordTri(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const p = ri(random, 2, 7);
  const q = ri(random, 2, 7);
  const sx = chance(random) ? 1 : -1;
  const sy = chance(random) ? 1 : -1;
  const x0 = ri(random, -3, 3);
  const y0 = ri(random, -3, 3);
  const names = vertexNames(random, 3);
  const corner = pt(x0, y0);
  const along = pt(x0 + sx * p, y0);
  const up = pt(x0, y0 + sy * q);
  const verts = [corner, along, up];
  const value = rat(p * q, 2);
  const plane = planeFor({ polygons: [{ vertices: verts, fill: true }], points: verts.map((v, i) => dot(names[i], v)) }, undefined, { grid: 'full', summary: 'shapes' });
  return make(ctx, 'coordTri', {
    promptKey: Q('coordTri'),
    promptValues: { list: verts.map((v, i) => `${names[i]}${ptText(v)}`).join(', ') },
    plane,
    response: answer(value),
    explanationKey: X('coordTri'),
    explanationValues: { p, q, value: num(value) },
    steps: [display(`${p} × ${q} ÷ 2 = ${num(value)}`)],
    traps: traps(value, [[p * q, K('trap.forgotHalf')], [p + q, K('trap.addedLegs')]]),
    answerText: num(value),
  });
}

function decimalLegs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const p = rat(ri(random, 5, 19), 2);
    const q = rat(ri(random, 3, 15), 2);
    if (p.d === 1 && q.d === 1) throw new Error('want a decimal leg');
    const t = rtParts(random, p.n / p.d, q.n / q.d);
    const { u, u2 } = unitsOf(random);
    const value = mul(mul(p, q), rat(1, 2));
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, p), given(t.R, t.Q, q)], angles: [rightAt(t.R, t.P, t.Q)], measures: [area('ask', value, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'decimalLegs', {
      promptKey: Q('decimalLegs'),
      promptValues: { name: t.names.join(''), u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('decimalLegs'),
      explanationValues: { p: num(p), q: num(q), product: num(mul(p, q)), value: num(value), u2 },
      steps: [display(`${num(p)} × ${num(q)} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[mul(p, q), K('trap.forgotHalf')], [add(p, q), K('trap.addedLegs')]]),
      answerText: num(value),
    });
  });
}

function whyHalf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const w = ri(random, 3, 10);
    const h = ri(random, 2, 7);
    const raw = renamed({ A: [0, 0], B: [w, 0], C: [w, h], D: [0, h] }, names);
    const figure = figureOf(random, raw, { outline: names, segments: [{ a: A, b: C, dashed: true }], sides: [named(A, B, 'a'), named(B, C, 'b')], angles: [rightAt(B, A, C)], measures: [area('given', w * h, [names])], summary: SUMMARY('rectangleDiagonal') }, { turn: false, mirror: false });
    const options: Option[] = [
      { id: 'a × b ÷ 2', right: true },
      { id: 'a × b', right: false, why: K('trap.formulaNoHalf') },
      { id: 'a + b', right: false, why: K('trap.formulaSum') },
      { id: '(a + b) ÷ 2', right: false, why: K('trap.formulaAverage') },
    ];
    const picked = choiceOf(options, random);
    return make(ctx, 'whyHalf', {
      promptKey: Q('whyHalf'),
      promptValues: { tri: `${A}${B}${C}`, rect: names.join('') },
      poly: figure,
      response: picked.response,
      explanationKey: X('whyHalf'),
      explanationValues: {},
      traps: picked.traps,
      answerText: 'a × b ÷ 2',
    });
  });
}

// --- intermediate -----------------------------------------------------------------------------------------------------------

function missingLeg(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const p = ri(random, 2, 9);
    const q = ri(random, 2, 9);
    const t = rtParts(random, p, q);
    const { u, u2 } = unitsOf(random);
    const S = rat(p * q, 2);
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, p), asked(t.R, t.Q)], angles: [rightAt(t.R, t.P, t.Q)], measures: [length('ask', t.R, t.Q, q), area('given', S, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'missingLeg', {
      promptKey: Q('missingLeg'),
      promptValues: { name: t.names.join(''), S: num(S), p, u, u2 },
      poly: figure,
      response: answer(q),
      explanationKey: X('missingLeg'),
      explanationValues: { S: num(S), p, q, double: p * q },
      steps: [display(`${num(S)} × 2 = ${p * q}`), display(`${p * q} ÷ ${p} = ${q}`)],
      traps: traps(q, [[mul(S, rat(1, p)), K('trap.forgotDouble')], [sub(S, rat(p)), K('trap.subtractedSide')], [mul(S, rat(2)), K('trap.gaveProduct')]]),
      answerText: num(q),
    });
  });
}

function compareAreas(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const first: [number, number] = [ri(random, 2, 12), ri(random, 2, 9)];
    let second: [number, number] = [ri(random, 2, 12), ri(random, 2, 9)];
    if (chance(random, 0.35)) {
      // Two different triangles with the same area: another way to write the same product.
      const product = first[0] * first[1];
      const same: [number, number][] = [];
      for (let x = 1; x <= 12; x += 1) for (let y = 1; y <= 12; y += 1) if (x * y === product && !(x === first[0] && y === first[1])) same.push([x, y]);
      if (same.length > 0) second = pick(random, same);
    }
    if (first[0] === second[0] && first[1] === second[1]) continue;
    const a1 = first[0] * first[1];
    const a2 = second[0] * second[1];
    const verdict = a1 > a2 ? 'first' : a1 < a2 ? 'second' : 'equal';
    const { u } = unitsOf(random);
    const options: Option[] = (['first', 'second', 'equal'] as const).map((id) => ({ id, labelKey: K(`common.${id}`), right: id === verdict, why: id === verdict ? undefined : K('trap.compareProducts') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'compareAreas', {
      promptKey: Q('compareAreas'),
      promptValues: { a1: first[0], b1: first[1], a2: second[0], b2: second[1], u },
      response: picked.response,
      explanationKey: X('compareAreas'),
      explanationValues: { s1: num(rat(a1, 2)), s2: num(rat(a2, 2)), p1: a1, p2: a2 },
      steps: [display(`${first[0]} × ${first[1]} ÷ 2 = ${num(rat(a1, 2))}`), display(`${second[0]} × ${second[1]} ÷ 2 = ${num(rat(a2, 2))}`)],
      traps: picked.traps,
      answerText: verdict,
    });
  }
  throw new Error('no comparison found');
}

function hypTrap(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [a, b, c] = pick(random, TRIPLES);
    const [p, q] = chance(random) ? [a, b] : [b, a];
    const t = rtParts(random, p, q);
    const { u, u2 } = unitsOf(random);
    const value = rat(p * q, 2);
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, p), given(t.R, t.Q, q), given(t.P, t.Q, c)], angles: [rightAt(t.R, t.P, t.Q)], measures: [area('ask', value, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'hypTrap', {
      promptKey: Q('hypTrap'),
      promptValues: { name: t.names.join(''), u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('hypTrap'),
      explanationValues: { p, q, c, value: num(value), hyp: `${t.P}${t.Q}`, u2 },
      steps: [display(`${p} × ${q} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[rat(p * c, 2), K('trap.usedHypotenuse')], [rat(q * c, 2), K('trap.usedHypotenuse')], [p * q, K('trap.forgotHalf')], [p + q + c, K('trap.perimForArea')]]),
      answerText: num(value),
    });
  });
}

function scaleLeg(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const p = ri(random, 2, 9);
    const q = ri(random, 2, 9);
    const f = pick(random, [2, 3, 4]);
    const t = rtParts(random, p, q);
    const { u, u2 } = unitsOf(random);
    const old = rat(p * q, 2);
    const value = rat(f * p * q, 2);
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, p), given(t.R, t.Q, q)], angles: [rightAt(t.R, t.P, t.Q)], measures: [area('given', old, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'scaleLeg', {
      promptKey: Q('scaleLeg'),
      promptValues: { name: t.names.join(''), leg: `${t.R}${t.P}`, f, newLeg: f * p, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('scaleLeg'),
      explanationValues: { f, old: num(old), value: num(value), newLeg: f * p, q },
      steps: [display(`${f * p} × ${q} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[old, K('trap.unchangedMeasure')], [mul(old, rat(f * f)), K('trap.scaledSquare')], [add(old, rat(f)), K('trap.addedToMeasure')]]),
      answerText: num(value),
    });
  });
}

function cutCorner(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const W = ri(random, 7, 11);
    const H = ri(random, 6, 9);
    const p = ri(random, 2, 4);
    const q = ri(random, 2, 4);
    const { u, u2 } = unitsOf(random);
    const value = rat(2 * W * H - p * q, 2);
    // The rectangle ABFE-style: A, B at the bottom, the cut at the top right corner F (not part of the outline).
    const raw: Raw = { A: [0, 0], B: [W, 0], C: [W, H - q], D: [W - p, H], E: [0, H], F: [W, H] };
    const figure = figureOf(random, raw, {
      outline: ['A', 'B', 'C', 'D', 'E'],
      segments: [{ a: 'C', b: 'F', dashed: true }, { a: 'D', b: 'F', dashed: true }],
      unnamed: ['A', 'B', 'C', 'D', 'E', 'F'],
      sides: [given('A', 'B', W), given('A', 'E', H), given('C', 'F', q), given('D', 'F', p)],
      angles: [rightAt('F', 'C', 'D')],
      measures: [area('ask', value, [['A', 'B', 'C', 'D', 'E']])],
      summary: SUMMARY('cutCorner'),
    }, { turn: false, mirror: false });
    return make(ctx, 'cutCorner', {
      promptKey: Q('cutCorner'),
      promptValues: { W, H, p, q, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('cutCorner'),
      explanationValues: { W, H, p, q, whole: W * H, cut: num(rat(p * q, 2)), value: num(value), u2 },
      steps: [display(`${W} × ${H} − ${p} × ${q} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[W * H, K('trap.ignoredCut')], [W * H - p * q, K('trap.cutNoHalf')], [rat(p * q, 2), K('trap.cutOnly')]]),
      answerText: num(value),
    });
  });
}

function compositeRect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const W = ri(random, 4, 9);
    const H = ri(random, 3, 6);
    const t = ri(random, 2, 5);
    const { u, u2 } = unitsOf(random);
    const value = rat(2 * W * H + W * t, 2);
    const raw: Raw = { A: [0, 0], B: [W, 0], C: [W, H], D: [0, H + t], E: [0, H] };
    const figure = figureOf(random, raw, {
      outline: ['A', 'B', 'C', 'D'],
      segments: [{ a: 'E', b: 'C', dashed: true }],
      unnamed: ['A', 'B', 'C', 'D', 'E'],
      sides: [given('A', 'B', W), given('B', 'C', H), given('D', 'E', t)],
      angles: [rightAt('E', 'C', 'D')],
      measures: [area('ask', value, [['A', 'B', 'C', 'E'], ['E', 'C', 'D']])],
      summary: SUMMARY('roof'),
    }, { turn: false, mirror: false });
    return make(ctx, 'compositeRect', {
      promptKey: Q('compositeRect'),
      promptValues: { W, H, t, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('compositeRect'),
      explanationValues: { W, H, t, rect: W * H, tri: num(rat(W * t, 2)), value: num(value), u2 },
      steps: [display(`${W} × ${H} + ${W} × ${t} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[W * H, K('trap.rectOnly')], [W * (H + t), K('trap.triAsRect')], [rat(W * t, 2), K('trap.triOnly')]]),
      answerText: num(value),
    });
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------------

const POSITIVE_WHOLE = { kind: 'all' as const, of: [{ kind: 'integer' as const }, { kind: 'sign' as const, sign: 'positive' as const }] };

function constructLegs(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['buildAny', 'buildDiff', 'buildEqual'] as const);
    const a = vr('a');
    const b = vr('b');
    const halfProduct = bin('÷', bin('×', a, b), lit(2));
    const { u, u2 } = unitsOf(random);
    let p: number;
    let q: number;
    let conditions: OpenCondition[];
    let promptValues: Record<string, string | number>;
    if (variant === 'buildAny') {
      const S = ri(random, 4, 18);
      p = 2;
      q = S;
      conditions = [{ left: halfProduct, cmp: '=', right: lit(S) }];
      promptValues = { S, u, u2 };
    } else if (variant === 'buildDiff') {
      p = ri(random, 2, 8);
      const d = ri(random, 1, 4);
      q = p + d;
      if ((p * q) % 2 !== 0) throw new Error('need a whole area');
      conditions = [{ left: halfProduct, cmp: '=', right: lit((p * q) / 2) }, { left: bin('-', b, a), cmp: '=', right: lit(d) }];
      promptValues = { S: (p * q) / 2, d, u, u2 };
    } else {
      p = 2 * ri(random, 1, 5);
      q = p;
      conditions = [{ left: halfProduct, cmp: '=', right: lit((p * p) / 2) }, { left: a, cmp: '=', right: b }];
      promptValues = { S: (p * p) / 2, u, u2 };
    }
    return make(ctx, 'constructLegs', {
      promptKey: Q(variant),
      promptValues,
      response: { type: 'open', vars: ['a', 'b'], domains: [POSITIVE_WHOLE, POSITIVE_WHOLE], holds: true, conditions, style: 'auto', example: [rat(p), rat(q)] },
      explanationKey: X(variant),
      explanationValues: { a: p, b: q, ...promptValues },
      traps: [],
      answerText: `a = ${p}, b = ${q}`,
    });
  });
}

function insufficient(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [a, b, c] = pick(random, TRIPLES);
    const kind = pick(random, ['legs', 'legHyp', 'all'] as const);
    const t = rtParts(random, a, b);
    const sides =
      kind === 'legs'
        ? [given(t.R, t.P, a), given(t.R, t.Q, b)]
        : kind === 'legHyp'
          ? [given(t.R, t.P, a), given(t.P, t.Q, c)]
          : [given(t.R, t.P, a), given(t.R, t.Q, b), given(t.P, t.Q, c)];
    const verdict = kind === 'legs' ? 'areaOnly' : kind === 'legHyp' ? 'neither' : 'both';
    const options: Option[] = (['areaOnly', 'perimeterOnly', 'both', 'neither'] as const).map((id) => ({ id, labelKey: K(`rt.opt.${id}`), right: id === verdict, why: K(`trap.insufficient.${kind}.${id}`) }));
    const picked = choiceOf(options, random);
    const figure = figureOf(random, t.raw, { outline: t.names, sides, angles: [rightAt(t.R, t.P, t.Q)], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'insufficient', {
      promptKey: Q('insufficient'),
      promptValues: { name: t.names.join('') },
      poly: figure,
      response: picked.response,
      explanationKey: X(`insufficient.${kind}`),
      explanationValues: { a, b, c, value: num(rat(a * b, 2)) },
      traps: picked.traps,
      answerText: verdict,
    });
  });
}

function algebraArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['twoX', 'constant', 'halfX'] as const);
    const a = ri(random, 2, 6);
    const c = ri(random, 2, 3);
    const spec =
      kind === 'twoX'
        ? { l1: '2x', l2: `x + ${a}`, target: `x^2 + ${a}x`, noHalf: `2x^2 + ${2 * a}x`, sum: `3x + ${a}` }
        : kind === 'constant'
          ? { l1: '4', l2: `x + ${a}`, target: `2x + ${2 * a}`, noHalf: `4x + ${4 * a}`, sum: `x + ${a + 4}` }
          : { l1: 'x', l2: `2x + ${2 * c}`, target: `x^2 + ${c}x`, noHalf: `2x^2 + ${2 * c}x`, sum: `3x + ${2 * c}` };
    const t = rtParts(random, 4, 3);
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: spec.target }, example: spec.target };
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [named(t.R, t.P, spec.l1), named(t.R, t.Q, spec.l2)], angles: [rightAt(t.R, t.P, t.Q)], notToScale: true, summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    const { u } = unitsOf(random);
    return make(ctx, 'algebraArea', {
      promptKey: Q('algebraArea'),
      promptValues: { name: t.names.join(''), u },
      poly: figure,
      response,
      explanationKey: X('algebraArea'),
      explanationValues: { l1: spec.l1, l2: spec.l2, value: shown(spec.target) },
      traps: [
        { answer: spec.noHalf, messageKey: K('trap.forgotHalfExpr'), values: { expr: shown(spec.noHalf) } },
        { answer: spec.sum, messageKey: K('trap.addedLegsExpr'), values: { expr: shown(spec.sum) } },
      ],
      answerText: shown(spec.target),
    });
  });
}

function coordConstruct(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const L = ri(random, 2, 6);
  const h = ri(random, 2, 6);
  const sx = chance(random) ? 1 : -1;
  const A = pt(ri(random, -4, 1), ri(random, -2, 2));
  const B = pt(A.x.n + sx * L, A.y.n);
  const up = pt(B.x.n, B.y.n + h);
  const down = pt(B.x.n, B.y.n - h);
  const S = rat(L * h, 2);
  const plane = planeFor({ points: [dot('A', A), dot('B', B)], segments: [{ from: A, to: B, tone: 'main' }] }, { points: [dot('C', up, { tone: 'accent' })] }, { alsoFit: [up, down], summary: 'shapes' });
  return make(ctx, 'coordConstruct', {
    promptKey: Q('coordConstruct'),
    promptValues: { A: `A${ptText(A)}`, B: `B${ptText(B)}`, S: num(S) },
    plane,
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [up, down] }, example: [up], tap: true },
    explanationKey: X('coordConstruct'),
    explanationValues: { L, h, S: num(S), C1: ptText(up), C2: ptText(down) },
    steps: [display(`${num(S)} × 2 ÷ ${L} = ${h}`)],
    traps: [],
    answerText: ptText(up),
  });
}

function diagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const [a, b, c] = pick(random, TRIPLES);
    const t = rtParts(random, a, b);
    const { u, u2 } = unitsOf(random);
    const methods = { right: rat(a * b, 2), noHalf: rat(a * b), usedHyp: rat(a * c, 2), sumLegs: rat(a + b) } as const;
    const kind = pick(random, ['right', 'noHalf', 'usedHyp', 'sumLegs'] as const);
    const claim: Rational = methods[kind];
    const matching = (Object.keys(methods) as (keyof typeof methods)[]).filter((name) => eq(methods[name], claim));
    if (matching.length !== 1) throw new Error('the claim fits more than one method');
    const claims = (['right', 'noHalf', 'usedHyp', 'sumLegs'] as const).map((id) => ({ id, labelKey: K(`rt.opt.diag.${id}`), holds: id === kind, why: id === kind ? undefined : K('trap.diagnoseOther'), whyValues: { claim: num(claim) } }));
    const picked = claimChoice(claims, random);
    const figure = figureOf(random, t.raw, { outline: t.names, sides: [given(t.R, t.P, a), given(t.R, t.Q, b), given(t.P, t.Q, c)], angles: [rightAt(t.R, t.P, t.Q)], measures: [area('given', methods.right, [t.names])], summary: SUMMARY('rightTriangle') }, { turn: turnAny(random) });
    return make(ctx, 'diagnose', {
      promptKey: Q('diagnose'),
      promptValues: { name: t.names.join(''), claim: num(claim), u, u2 },
      poly: figure,
      response: picked.response,
      explanationKey: X(`diag.${kind}`),
      explanationValues: { a, b, c, claim: num(claim), right: num(methods.right) },
      traps: picked.traps,
      answerText: kind,
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  areaLegs,
  identifyLegs,
  halfRect,
  coordTri,
  decimalLegs,
  whyHalf,
  missingLeg,
  compareAreas,
  hypTrap,
  scaleLeg,
  cutCorner,
  compositeRect,
  constructLegs,
  insufficient,
  algebraArea,
  coordConstruct,
  diagnose,
  priceTriangle: triangleCostBuilder(make),
};

export const rtUnit = defineAlgUnit({
  id: 'paRightTri',
  prefix: 'areaUnit.rt',
  unit: 'paRightTri',
  families: RT_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const rtActivity = rtUnit.activity;
