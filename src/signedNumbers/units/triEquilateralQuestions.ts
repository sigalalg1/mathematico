/**
 * G7A-09, T1: the equilateral triangle. Every figure is built from its
 * constraints (equal sides first, coordinates second), so tick marks, stated
 * lengths and angle arcs are exactly what is drawn. Fans of triangles around a
 * point, a house (a square under an equilateral roof), a rhombus made of two
 * triangles and a six-pointed star reuse the same one fact: three equal sides
 * make three 60 degree angles, and six triangles fill the 360 degrees round a
 * point. The 180 degree angle sum is not used here: it belongs to T3.
 */
import { display, bin, num, vr } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { rat } from '../rational';
import { triFromAngles, triFromSides, sin, cos, type Raw } from '../polygons/polyBuild';
import type { AngleMark, SideMark } from '../polygons/polyModel';
import { defineAlgUnit } from './algKit';
import { cond } from './mulDivKit';
import {
  K,
  T,
  ang,
  askedMark,
  chance,
  claimChoice,
  corner,
  cycle,
  degreeTraps,
  degreesAnswer,
  figure,
  lengthSide,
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
  dedupeTraps,
  type Claim,
  type Ctx,
} from './triKit';

const make = makeFor('triEquilateral');
const Q = (name: string): string => K(`eq.q.${name}`);
const X = (name: string): string => K(`eq.x.${name}`);

export const EQ_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['isEq', 'eachAngle', 'perim', 'sideFromPerim', 'claims', 'isEq'],
  intermediate: ['fanGap', 'roofAngle', 'rhombusAngle', 'eqAlgebra', 'sideFromPerim', 'fanGap'],
  advanced: ['starPerimeter', 'starAngle', 'counterTri', 'eqAlgebra', 'roofAngle', 'claims'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const EQ_SKILLS: Record<string, string> = {
  isEq: 'Decide whether a triangle is equilateral from its side lengths or marks, whatever its orientation',
  eachAngle: 'Every angle of an equilateral triangle is 60 degrees, whatever its size',
  perim: 'Perimeter of an equilateral triangle from one side',
  sideFromPerim: 'Side of an equilateral triangle from its perimeter',
  claims: 'Judge statements about equilateral triangles, including size and angle',
  fanGap: 'Equilateral triangles fan round a point: what is left of the 360 degrees',
  roofAngle: 'A composite angle: right angle plus 60 degrees where a roof meets a wall',
  rhombusAngle: 'Two equilateral triangles side by side make 120 degrees at the shared ends',
  eqAlgebra: 'Equal sides written as expressions in x: solve for x, find the perimeter',
  starPerimeter: 'Perimeter of a star of equilateral triangles round a hexagon',
  starAngle: 'Angles at the tips and notches of the six-pointed star',
  counterTri: 'Construct a counterexample: perimeter 3s and a side s do not force an equilateral triangle',
};

const equalSides = (ids: string[]): SideMark[] => cycle(ids).map(([a, b]) => side(a, b, { ticks: 1 }));

// --- basic -----------------------------------------------------------------------------------------------------------

function isEq(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const [A, B, C] = names;
    const equilateral = chance(random);
    const base = ri(random, 3, 9);
    const useMarks = chance(random);
    let lengths: number[];
    if (equilateral) lengths = [base, base, base];
    else if (chance(random)) lengths = shuffle([base, base, base + (chance(random) ? 1 : -1) * ri(random, 1, 2)], random);
    else lengths = shuffle([base, base + 1, base + 2], random);
    const [ab, bc, ca] = lengths;
    const raw: Raw = triFromSides(bc, ca, ab);
    const points = placed(raw, names, random);
    const pairs = cycle(names);
    const equalPair = (i: number, j: number) => lengths[i] === lengths[j];
    let sides: SideMark[];
    let yes: boolean;
    if (useMarks) {
      // Ticks only on sides known to be equal: the picture is drawn from the lengths, so an unmarked side may be longer.
      const ticked = equilateral ? [0, 1, 2] : [0, 1, 2].filter((i) => [0, 1, 2].some((j) => j !== i && equalPair(i, j)));
      sides = ticked.map((i) => side(pairs[i][0], pairs[i][1], { ticks: 1 }));
      yes = ticked.length === 3;
    } else {
      sides = pairs.map(([a, b], i) => lengthSide(a, b, lengths[i]));
      yes = lengths[0] === lengths[1] && lengths[1] === lengths[2];
    }
    const twoEqual = !yes && [0, 1, 2].some((i) => [0, 1, 2].some((j) => j !== i && equalPair(i, j)));
    const answer = yesNo(yes, {
      yes: useMarks ? T('markedTwoOnly') : twoEqual ? T('twoEqualNotEnough') : T('allThreeMustMatch'),
      no: T('allEqualYes'),
    });
    const polygon = polygonName(random, names);
    return make(ctx, 'isEq', {
      promptKey: Q(useMarks ? 'isEqMarks' : 'isEqLengths'),
      promptValues: { name: polygon },
      poly: figure(points, { outline: names, sides, angles: [], summary: 'triangle' }),
      ...answer,
      explanationKey: X(useMarks ? (yes ? 'isEqMarksYes' : 'isEqMarksNo') : yes ? 'isEqLengthsYes' : 'isEqLengthsNo'),
      explanationValues: { name: polygon, a: `${A}${B} = ${ab}`, b: `${B}${C} = ${bc}`, c: `${C}${A} = ${ca}` },
      steps: useMarks ? undefined : [display(`${A}${B} = ${ab}, ${B}${C} = ${bc}, ${C}${A} = ${ca}`)],
    });
  });
}

function eachAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const points = placed(triFromAngles(60, 60, 60), names, random);
    const at = pick(random, names);
    const label = ctx.difficulty === 'basic' ? undefined : ri(random, 3, 14);
    const sides = equalSides(names).map((s, i) => (i === 0 && label ? { ...s, label: String(label), value: label, ticks: 1 } : s));
    const m = corner(names, at, 60);
    const { shown, revealed } = askedMark(m);
    const polygon = polygonName(random, names);
    return make(ctx, 'eachAngle', {
      promptKey: Q('eachAngle'),
      promptValues: { name: polygon, target: ang(random, m.from, at, m.to) },
      poly: figure(points, { outline: names, sides, angles: [shown], reveal: [revealed], ask: { at, from: m.from, to: m.to }, summary: 'triangle' }),
      response: degreesAnswer(60),
      explanationKey: X('eachAngle'),
      explanationValues: { name: polygon },
      steps: [display('360° ÷ 6 = 60°')],
      traps: degreeTraps(60, [[90, T('squareCorner')], [180, T('gaveStraight')], [30, T('halfOfSixty')], [45, T('guessedAngle')]]),
      answerText: '60°',
    });
  });
}

function perim(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const s = ri(random, 3, ctx.difficulty === 'basic' ? 12 : 25);
    const points = placed(triFromAngles(60, 60, 60), names, random);
    const pairs = cycle(names);
    const sides = pairs.map(([a, b], i) => (i === 0 ? lengthSide(a, b, s, { ticks: 1 }) : side(a, b, { ticks: 1 })));
    const polygon = polygonName(random, names);
    return make(ctx, 'perim', {
      promptKey: Q('perim'),
      promptValues: { name: polygon, s },
      poly: figure(points, { outline: names, sides, angles: [], askSide: 'perimeter', summary: 'triangle' }),
      response: unitsAnswer(3 * s),
      explanationKey: X('perim'),
      explanationValues: { s, p: 3 * s },
      steps: [display(`${s} + ${s} + ${s} = ${3 * s}`)],
      traps: dedupeTraps(
        [
          { answer: String(2 * s), messageKey: T('twoSidesOnly') },
          { answer: String(s * s), messageKey: T('squaredSide') },
          { answer: String(s + 3), messageKey: T('addedThree') },
        ],
        [String(3 * s)],
      ),
      answerText: String(3 * s),
    });
  });
}

function sideFromPerim(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const s = ri(random, 2, ctx.difficulty === 'basic' ? 12 : 30);
    const p = 3 * s;
    const points = placed(triFromAngles(60, 60, 60), names, random);
    const polygon = polygonName(random, names);
    const [A, B] = names;
    return make(ctx, 'sideFromPerim', {
      promptKey: Q('sideFromPerim'),
      promptValues: { name: polygon, p, side: `${A}${B}` },
      poly: figure(points, { outline: names, sides: equalSides(names), angles: [], askSide: { a: A, b: B }, summary: 'triangle' }),
      response: unitsAnswer(s),
      explanationKey: X('sideFromPerim'),
      explanationValues: { p, s },
      steps: [display(`${p} ÷ 3 = ${s}`)],
      traps: dedupeTraps(
        [
          { answer: String(p), messageKey: T('gavePerimeter') },
          { answer: String(Math.floor(p / 2)), messageKey: T('dividedByTwo') },
          { answer: String(p - 3), messageKey: T('tookThree') },
        ],
        [String(s)],
      ),
      answerText: String(s),
    });
  });
}

function claims(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const trueOne = pick(random, ['angle', 'perim'] as const);
    const s = ri(random, 3, 9);
    const big = s + ri(random, 2, 6);
    const wrongAngle = pick(random, [30, 45, 90, 120]);
    const wrongPerim = pick(random, [2 * s, s * s, s + 3]);
    const angleTheta = trueOne === 'angle' ? 60 : wrongAngle;
    const perimeter = trueOne === 'perim' ? 3 * s : wrongPerim;
    const list: Claim[] = [
      { id: 'angle', labelKey: K('eq.opt.angle'), labelValues: { s, theta: angleTheta }, holds: angleTheta === 60, why: T('allSixty') },
      { id: 'perim', labelKey: K('eq.opt.perim'), labelValues: { s, p: perimeter }, holds: perimeter === 3 * s, why: T('perimThree') },
      { id: 'bigger', labelKey: K('eq.opt.bigger'), labelValues: { big, small: s }, holds: false, why: T('sizeNotAngle') },
      { id: 'right', labelKey: K('eq.opt.right'), holds: false, why: T('allSixty') },
    ];
    const picked = claimChoice(list, random);
    return make(ctx, 'claims', {
      promptKey: Q('claims'),
      ...picked,
      explanationKey: X(trueOne === 'angle' ? 'claimsAngle' : 'claimsPerim'),
      explanationValues: { s, p: 3 * s },
    });
  });
}

// --- intermediate ------------------------------------------------------------------------------------------------------

function fanGap(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const k = pick(random, [1, 2, 4, 5]);
    const names = vertexNames(random, k + 2);
    const [O, ...rim] = names;
    const raw: Raw = { A: [0, 0] };
    rim.forEach((_, i) => (raw[`R${i}`] = [cos(60 * i), sin(60 * i)]));
    const renamed: Raw = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key === 'A' ? O : rim[Number(key.slice(1))], value]));
    const points = placed(renamed, [], random);
    const gap = 360 - 60 * k;
    const segments = [...rim.map((id) => ({ a: O, b: id })), ...rim.slice(0, -1).map((id, i) => ({ a: id, b: rim[i + 1] }))];
    const sides = segments.map((s) => side(s.a, s.b, { ticks: 1 }));
    const wedges: AngleMark[] = rim.slice(0, -1).map((id, i) => mark(O, id, rim[i + 1], 60, { ticks: 1 }));
    const gapMark = mark(O, rim[k], rim[0], gap, { sweep: gap > 180 ? 'long' : 'short' });
    const { shown, revealed } = askedMark(gapMark);
    return make(ctx, 'fanGap', {
      promptKey: Q('fanGap'),
      promptValues: { k, point: O, target: ang(random, rim[k], O, rim[0]) },
      poly: figure(points, { segments, sides, angles: [...wedges, shown], reveal: [revealed], ask: { at: O, from: rim[k], to: rim[0], sweep: gapMark.sweep }, summary: 'fan' }),
      response: degreesAnswer(gap),
      explanationKey: X('fanGap'),
      explanationValues: { k, used: 60 * k, gap },
      steps: [display(`${k} × 60° = ${60 * k}°`), display(`360° − ${60 * k}° = ${gap}°`)],
      traps: degreeTraps(gap, [[60 * k, T('gaveUsed')], [180 - 60 * k, T('fromStraight')], [360 - 60 * (k + 1), T('offByOne')]]),
      answerText: `${gap}°`,
    });
  });
}

function roofAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 5);
    const [P, Q_, R, S, Tn] = names;
    const ratio = pick(random, [0.6, 0.8, 1, 1.3]);
    const raw: Raw = { A: [0, 0], B: [1, 0], C: [1, ratio], D: [0, ratio], E: [0.5, ratio + Math.sqrt(3) / 2] };
    const points = placed(raw, names, random, { turn: pick(random, [0, 0, 90, 180, 270]) });
    const outline = [P, Q_, R, Tn, S];
    const atRight = chance(random);
    const at = atRight ? R : S;
    const wall = atRight ? Q_ : P;
    const m = corner(outline, at, 150);
    const { shown, revealed } = askedMark(m);
    const sides = [side(S, R, { ticks: 1 }), side(R, Tn, { ticks: 1 }), side(Tn, S, { ticks: 1 })];
    const target = ang(random, wall, at, Tn);
    return make(ctx, 'roofAngle', {
      promptKey: Q('roofAngle'),
      promptValues: { square: `${P}${Q_}${R}${S}`, roof: polygonName(random, [S, R, Tn]), target },
      poly: figure(points, {
        outline,
        segments: [{ a: S, b: R }],
        sides,
        angles: [corner(outline, P, 90, { right: true }), corner(outline, Q_, 90, { right: true }), shown],
        reveal: [revealed],
        ask: { at, from: m.from, to: m.to, sweep: 'short' },
        summary: 'house',
      }),
      response: degreesAnswer(150),
      explanationKey: X('roofAngle'),
      explanationValues: { target },
      steps: [display('90° + 60° = 150°')],
      traps: degreeTraps(150, [[60, T('roofOnly')], [90, T('wallOnly')], [120, T('guessed120')], [210, T('wrongAround')]]),
      answerText: '150°',
    });
  });
}

function rhombusAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C, D] = names;
    const h = Math.sqrt(3) / 2;
    const raw: Raw = { A: [0, 0], B: [1, 0], C: [0.5, h], D: [0.5, -h] };
    const points = placed(raw, names, random);
    const outline = [A, D, B, C];
    const atA = chance(random);
    const at = atA ? A : B;
    const m = corner(outline, at, 120);
    const { shown, revealed } = askedMark(m);
    return make(ctx, 'rhombusAngle', {
      promptKey: Q('rhombusAngle'),
      promptValues: { t1: polygonName(random, [A, B, C]), t2: polygonName(random, [A, B, D]), shared: `${A}${B}`, target: ang(random, m.from, at, m.to) },
      poly: figure(points, {
        outline,
        segments: [{ a: A, b: B, dashed: true }],
        sides: [...cycle(outline).map(([a, b]) => side(a, b, { ticks: 1 })), side(A, B, { ticks: 1 })],
        angles: [shown],
        reveal: [revealed],
        ask: { at, from: m.from, to: m.to },
        summary: 'rhombus',
      }),
      response: degreesAnswer(120),
      explanationKey: X('rhombusAngle'),
      explanationValues: { shared: `${A}${B}` },
      steps: [display('60° + 60° = 120°')],
      traps: degreeTraps(120, [[60, T('oneTriangleOnly')], [180, T('gaveStraight')], [90, T('squareCorner')], [240, T('doubledAgain')]]),
      answerText: '120°',
    });
  });
}

const linear = (m: number, k: number): string => `${m === 1 ? '' : m}x${k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${-k}`}`;

function eqAlgebra(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 3);
    const x = ri(random, 2, 9);
    const coefficients = shuffle([1, 2, 3, 4, 5], random).slice(0, 3);
    const v = ri(random, 8, 30);
    const terms = coefficients.map((m) => ({ m, k: v - m * x }));
    if (terms.some((term) => Math.abs(term.k) > 14)) throw new Error('constants too large: draw again');
    const points = placed(triFromAngles(60, 60, 60), names, random);
    const sides = cycle(names).map(([a, b], i) => side(a, b, { ticks: 1, label: linear(terms[i].m, terms[i].k) }));
    const askPerimeter = ctx.difficulty === 'advanced' && chance(random);
    const polygon = polygonName(random, names);
    return make(ctx, 'eqAlgebra', {
      promptKey: Q(askPerimeter ? 'eqAlgebraPerim' : 'eqAlgebraX'),
      promptValues: { name: polygon },
      poly: figure(points, { outline: names, sides, angles: [], summary: 'triangle' }),
      response: unitsAnswer(askPerimeter ? 3 * v : x),
      explanationKey: X(askPerimeter ? 'eqAlgebraPerim' : 'eqAlgebraX'),
      explanationValues: { e1: display(linear(terms[0].m, terms[0].k)), e2: display(linear(terms[1].m, terms[1].k)), x, side: v, p: 3 * v },
      steps: [display(`${linear(terms[0].m, terms[0].k)} = ${linear(terms[1].m, terms[1].k)}`), display(`x = ${x}`), ...(askPerimeter ? [display(`3 × ${v} = ${3 * v}`)] : [])],
      traps: dedupeTraps(
        askPerimeter ? [{ answer: String(x), messageKey: T('gaveX') }, { answer: String(v), messageKey: T('gaveSide') }] : [{ answer: String(v), messageKey: T('gaveSideNotX') }, { answer: String(3 * v), messageKey: T('gavePerimeterNotX') }],
        [String(askPerimeter ? 3 * v : x)],
      ),
      answerText: String(askPerimeter ? 3 * v : x),
    });
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------

/** The six-pointed star: tips at 0, 60, ... degrees (radius root 3), notches between them (radius 1). */
function starGeometry(random: () => number) {
  const raw: Raw = {};
  const ids: string[] = [];
  for (let k = 0; k < 12; k += 1) {
    const id = k % 2 === 0 ? `t${k / 2}` : `n${(k - 1) / 2}`;
    const radius = k % 2 === 0 ? Math.sqrt(3) : 1;
    raw[id] = [radius * cos(30 * k), radius * sin(30 * k)];
    ids.push(id);
  }
  return { ids, points: placed(raw, [], random, { turn: pick(random, [0, 30, 90, 180]), mirror: false }) };
}

function starPerimeter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { ids, points } = starGeometry(random);
    const s = ri(random, 2, 9);
    const sides = cycle(ids).map(([a, b], i) => (i === 0 ? lengthSide(a, b, s, { ticks: 1 }) : side(a, b, { ticks: 1 })));
    return make(ctx, 'starPerimeter', {
      promptKey: Q('starPerimeter'),
      promptValues: { s },
      poly: figure(points, { outline: ids, sides, angles: [], askSide: 'perimeter', unnamed: ids, summary: 'star' }),
      response: unitsAnswer(12 * s),
      explanationKey: X('starPerimeter'),
      explanationValues: { s, p: 12 * s },
      steps: [display(`12 × ${s} = ${12 * s}`)],
      traps: dedupeTraps(
        [
          { answer: String(6 * s), messageKey: T('hexagonOnly') },
          { answer: String(18 * s), messageKey: T('allTriangleSides') },
          { answer: String(3 * s), messageKey: T('oneTriangle') },
        ],
        [String(12 * s)],
      ),
      answerText: String(12 * s),
    });
  });
}

function starAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const { ids, points } = starGeometry(random);
    const inside = chance(random);
    const k = ri(random, 0, 5);
    const at = `n${k}`;
    const m: AngleMark = inside
      ? corner(ids, at, 240)
      : mark(at, `t${k}`, `t${(k + 1) % 6}`, 120);
    const { shown, revealed } = askedMark(m);
    const sides = cycle(ids).map(([a, b]) => side(a, b, { ticks: 1 }));
    return make(ctx, 'starAngle', {
      promptKey: Q(inside ? 'starInside' : 'starOutside'),
      poly: figure(points, { outline: ids, sides, angles: [shown], reveal: [revealed], ask: { at, from: m.from, to: m.to, sweep: m.sweep }, unnamed: ids, summary: 'star' }),
      response: degreesAnswer(inside ? 240 : 120),
      explanationKey: X(inside ? 'starInside' : 'starOutside'),
      steps: [display(inside ? '120° + 60° + 60° = 240°' : '360° − 240° = 120°')],
      traps: degreeTraps(inside ? 240 : 120, inside ? [[120, T('gaveNotch')], [60, T('oneTriangleOnly')], [300, T('wrongAround')]] : [[240, T('gaveInside')], [60, T('oneTriangleOnly')], [180, T('gaveStraight')]]),
      answerText: `${inside ? 240 : 120}°`,
    });
  });
}

function counterTri(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = ri(random, 3, 8);
  const p = 3 * s;
  const a = vr('a');
  const b = vr('b');
  const c = vr('c');
  const positive = { kind: 'sign' as const, sign: 'positive' as const };
  const example = [s, s - 1, s + 1];
  return make(ctx, 'counterTri', {
    promptKey: Q('counterTri'),
    promptValues: { p, s },
    response: {
      type: 'open',
      vars: ['a', 'b', 'c'],
      domains: [positive, positive, positive],
      holds: true,
      conditions: [
        cond(bin('+', bin('+', a, b), c), '=', num(p)),
        cond(a, '=', num(s)),
        cond(b, '!=', num(s)),
        cond(bin('+', a, b), '>', c),
        cond(bin('+', a, c), '>', b),
      ],
      style: 'auto',
      example: example.map((value) => rat(value)),
    },
    explanationKey: X('counterTri'),
    explanationValues: { p, s, example: display(`${example.join(', ')}`) },
    answerText: display(`a = ${example[0]}, b = ${example[1]}, c = ${example[2]}`),
  });
}

export const eqUnit = defineAlgUnit({
  id: 'triEquilateral',
  prefix: 'triUnit.eq',
  unit: 'triEquilateral',
  families: EQ_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: { isEq, eachAngle, perim, sideFromPerim, claims, fanGap, roofAngle, rhombusAngle, eqAlgebra, starPerimeter, starAngle, counterTri },
});

export const eqActivity = eqUnit.activity;
