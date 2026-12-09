/**
 * G7A-12 (V3), surface area of a cuboid and a cube: the area of each face,
 * 2(ab + ac + bc) and 6a², open boxes, paint and wrapping, a missing edge from
 * the surface area, expressions with x, comparing boxes of the same volume,
 * scaling, and solids glued or cut (where the surface is counted face by face
 * from unit cubes, not from a formula). Units are cm, cm² and cm³ throughout.
 */
import { add, mul, rat, type Rational } from '../rational';
import { display } from '../exprTree';
import type { AlgExprResponse, SignedDifficulty, SignedQuestion } from '../question';
import { FACES, exposedFaces, faceAreasOf, faceVisible, surfaceOf, volumeOf, voxelsOfBox, type Vec, type Voxel } from '../solids/solidModel';
import { defineAlgUnit, shown } from './algKit';
import {
  K,
  T,
  SUMMARY,
  answer,
  askedLabel,
  boxFigure,
  chance,
  choiceOf,
  distinctDims,
  givenLabel,
  makeFor,
  n,
  num,
  oneEdgePerAxis,
  pick,
  R,
  randomView,
  ri,
  shuffle,
  sound,
  traps,
  unitsOf,
  type Ctx,
  type Option,
} from './solidKit';

const make = makeFor('cbSurface');
const Q = (name: string): string => K(`surface.q.${name}`);
const X = (name: string): string => K(`surface.x.${name}`);

export const SURFACE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['faceAreas', 'surfaceBasic', 'cubeSurface'],
  intermediate: ['openTop', 'paintAmount', 'missingDimS', 'cubeFromSurface', 'surfaceBasic'],
  advanced: ['algebraicSurface', 'compareSurface', 'scaleSurface', 'cornerCut', 'joined', 'missingDimS'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const SURFACE_SKILLS: Record<string, string> = {
  faceAreas: 'The area of one face from its two edges, and which edges those are',
  surfaceBasic: 'Surface area of a cuboid, 2(ab + ac + bc), from three edges',
  cubeSurface: 'Surface area of a cube, 6a², and the area of one face',
  openTop: 'Surface area of a box with no lid: one face fewer',
  paintAmount: 'Paint or wrapping needed for a surface: area times the amount per unit',
  missingDimS: 'A missing edge from the surface area and two edges',
  cubeFromSurface: 'The edge of a cube from its surface area',
  algebraicSurface: 'Surface area of a box with edges written with x',
  compareSurface: 'Boxes of the same volume can have different surface areas',
  scaleSurface: 'All edges multiplied by k: the surface area is multiplied by k²',
  cornerCut: 'Cutting a cube from a corner leaves the surface area unchanged (counted face by face)',
  joined: 'Two boxes glued face to face: the touching faces are no longer on the surface',
};

const rationals = (dims: Vec): [Rational, Rational, Rational] => dims.map((d) => R(d)) as [Rational, Rational, Rational];
const halves = (random: () => number, min: number, max: number, allow: boolean): number => ri(random, min, max) + (allow && chance(random, 0.3) ? 0.5 : 0);

// --- basic -----------------------------------------------------------------------------------------------------------------

function faceAreas(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 9);
    const view = randomView(random);
    const face = pick(random, FACES.filter((f) => faceVisible(f, view)));
    const [a, b, c] = rationals(dims);
    const value = faceAreasOf(a, b, c)[face.axis];
    const others = [0, 1, 2].filter((k) => k !== face.axis);
    const { u, u2 } = unitsOf(random);
    const [p, q] = others.map((k) => dims[k]);
    return make(ctx, 'faceAreas', {
      promptKey: Q('faceArea'),
      promptValues: { u, u2 },
      solid: boxFigure(random, dims, { view, shade: [face.name], labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('faceArea'),
      explanationValues: { p, q, value: num(value), u2 },
      steps: [display(`${p} × ${q} = ${num(value)}`)],
      traps: traps(value, [[p + q, T('addedForArea')], [2 * (p + q), T('perimeterForArea')], [dims[0] * dims[1] * dims[2], T('volumeForSurface')], [dims[face.axis] * p, T('wrongPair')]]),
      answerText: num(value),
    });
  });
}

function surfaceBasic(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const half = ctx.difficulty !== 'basic';
    const dims: Vec = [halves(random, 2, 9, half), halves(random, 2, 9, half), ri(random, 2, 9)];
    const [a, b, c] = rationals(dims);
    const value = surfaceOf(a, b, c);
    const { u, u2 } = unitsOf(random);
    const [x, y, z] = faceAreasOf(a, b, c);
    return make(ctx, 'surfaceBasic', {
      promptKey: Q('surface'),
      promptValues: { u2 },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('surface'),
      explanationValues: { a: num(a), b: num(b), c: num(c), value: num(value), u, u2 },
      steps: [display(`2 × (${num(a)} × ${num(b)} + ${num(a)} × ${num(c)} + ${num(b)} × ${num(c)}) = ${num(value)}`)],
      traps: traps(value, [
        [add(add(x, y), z), T('halfSurface')],
        [volumeOf(a, b, c), T('volumeForSurface')],
        [mul(rat(4), add(add(a, b), c)), T('edgesForSurface')],
        [mul(rat(2), add(x, y)), T('missedPair')],
      ]),
      answerText: num(value),
    });
  });
}

function cubeSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 12);
    const askFace = chance(random, 0.35);
    const { u, u2 } = unitsOf(random);
    const value = askFace ? a * a : 6 * a * a;
    return make(ctx, 'cubeSurface', {
      promptKey: Q(askFace ? 'cubeFace' : 'cubeSurface'),
      promptValues: { a, u, u2 },
      solid: boxFigure(random, [a, a, a], { labels: [givenLabel(pick(random, ['AB', 'AD', 'AE']), [a, a, a])] }),
      response: answer(value),
      explanationKey: X(askFace ? 'cubeFace' : 'cubeSurface'),
      explanationValues: { a, value, u2 },
      steps: [display(askFace ? `${a} × ${a} = ${a * a}` : `6 × ${a} × ${a} = ${6 * a * a}`)],
      traps: traps(value, askFace ? [[6 * a * a, T('surfaceForFace')], [4 * a, T('perimeterForArea')], [2 * a, T('doubledEdge')]] : [[a * a, T('oneFaceOnly')], [a * a * a, T('volumeForSurface')], [6 * a, T('sixTimesEdge')], [4 * a * a, T('fourFacesOnly')]]),
      answerText: num(value),
    });
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

function openTop(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 9), ri(random, 2, 9), ri(random, 2, 9)];
    const [a, b, c] = rationals(dims);
    const full = surfaceOf(a, b, c);
    const lid = mul(a, b);
    const value = n(full) - n(lid);
    const { u, u2 } = unitsOf(random);
    return make(ctx, 'openTop', {
      promptKey: Q('openTop'),
      promptValues: { u2 },
      solid: boxFigure(random, dims, { open: true, view: { yaw: 30, pitch: 25 }, labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)), summary: SUMMARY('openBox') }),
      response: answer(value),
      explanationKey: X('openTop'),
      explanationValues: { full: num(full), lid: num(lid), value, u, u2 },
      steps: [display(`2 × (${dims[0]} × ${dims[1]} + ${dims[0]} × ${dims[2]} + ${dims[1]} × ${dims[2]}) = ${num(full)}`), display(`${num(full)} − ${dims[0]} × ${dims[1]} = ${value}`)],
      traps: traps(value, [[full, T('closedForOpen')], [n(full) - 2 * n(lid), T('tookTwoFaces')], [n(full) + n(lid), T('addedLid')], [n(lid), T('onlyLid')]]),
      answerText: num(value),
    });
  });
}

function paintAmount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 7), ri(random, 2, 7), ri(random, 2, 7)];
    const [a, b, c] = rationals(dims);
    const S = surfaceOf(a, b, c);
    const rate = ri(random, 2, 6);
    const value = n(S) * rate;
    const { u, u2 } = unitsOf(random, 0);
    return make(ctx, 'paintAmount', {
      promptKey: Q('paint'),
      promptValues: { rate, u, u2, a: dims[0], b: dims[1], c: dims[2] },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('paint'),
      explanationValues: { S: num(S), rate, value, u2 },
      steps: [display(`${num(S)} × ${rate} = ${value}`)],
      traps: traps(value, [[n(S), T('forgotRate')], [dims[0] * dims[1] * dims[2] * rate, T('volumeForSurface')], [value / 2, T('halfSurface')]]),
      answerText: num(value),
    });
  });
}

function missingDimS(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 8), ri(random, 2, 8), ri(random, 2, 9)];
    const [a, b, c] = dims;
    const S = 2 * (a * b + a * c + b * c);
    const edges = oneEdgePerAxis(random);
    const { u, u2 } = unitsOf(random);
    return make(ctx, 'missingDimS', {
      promptKey: Q('missingDim'),
      promptValues: { S, u, u2, edge: edges[2] },
      solid: boxFigure(random, dims, { letters: true, labels: [givenLabel(edges[0], dims), givenLabel(edges[1], dims), askedLabel(edges[2], dims)] }),
      response: answer(c),
      explanationKey: X('missingDim'),
      explanationValues: { S, half: S / 2, ab: a * b, rest: S / 2 - a * b, sum: a + b, c, u },
      steps: [display(`${S} ÷ 2 = ${S / 2}`), display(`${S / 2} − ${a} × ${b} = ${S / 2 - a * b}`), display(`${S / 2 - a * b} ÷ (${a} + ${b}) = ${c}`)],
      traps: traps(c, [[S / 2 - a * b, T('forgotDivideSum')], [2 * c, T('forgotHalf')], [S / (a * b), T('divideByBase')], [(S - a * b) / (a + b), T('subtractedOnce')]]),
      answerText: num(c),
    });
  });
}

function cubeFromSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 12);
    const S = 6 * a * a;
    const { u, u2 } = unitsOf(random);
    return make(ctx, 'cubeFromSurface', {
      promptKey: Q('cubeFromSurface'),
      promptValues: { S, u, u2 },
      solid: boxFigure(random, [a, a, a], { labels: [askedLabel('AB', [a, a, a])] }),
      response: answer(a),
      explanationKey: X('cubeFromSurface'),
      explanationValues: { S, face: a * a, a, u, u2 },
      steps: [display(`${S} ÷ 6 = ${a * a}`), display(`${a} × ${a} = ${a * a}`)],
      traps: traps(a, [[a * a, T('faceNotEdge')], [S / 12, T('dividedByTwelve')], [S / 4, T('dividedByFour')]]),
      answerText: num(a),
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function algebraicSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const cube = chance(random, 0.35);
    const p = ri(random, 2, 5);
    const q = ri(random, 2, 6);
    const x0 = 4;
    const target = cube ? '6x^2' : `${2 * (p + q)}x + ${2 * p * q}`;
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: target }, example: target };
    const wrong: [string, string][] = cube ? [['6x', T('sixTimesEdge')], ['x^3', T('volumeExpr')], ['4x^2', T('fourFacesOnly')]] : [[`${p * q}x`, T('volumeExpr')], [`${p + q}x + ${p * q}`, T('halfSurface')], [`${2 * (p + q)}x`, T('missedBase')]];
    const dims: Vec = cube ? [x0, x0, x0] : [x0, p, q];
    const labels = cube
      ? [{ edge: 'AB', text: 'x', value: x0, symbolic: true }]
      : [{ edge: 'AB', text: 'x', value: x0, symbolic: true }, givenLabel('AD', dims), givenLabel('AE', dims)];
    const { u2 } = unitsOf(random, 0);
    return make(ctx, 'algebraicSurface', {
      promptKey: Q(cube ? 'algCube' : 'algBox'),
      promptValues: { u2 },
      solid: boxFigure(random, dims, { labels, notToScale: true, drawDims: cube ? [1, 1, 1] : undefined }),
      response,
      explanationKey: X(cube ? 'algCube' : 'algBox'),
      explanationValues: { target: shown(target), p, q },
      traps: wrong.map(([text, messageKey]) => ({ answer: text, messageKey, values: { expr: shown(text) } })).filter((trap) => trap.answer !== target),
      answerText: shown(target),
    });
  });
}

function triples(volume: number): Vec[] {
  const out: Vec[] = [];
  for (let a = 1; a <= 12; a += 1) for (let b = a; b <= 12; b += 1) if (volume % (a * b) === 0 && volume / (a * b) >= b && volume / (a * b) <= 12) out.push([a, b, volume / (a * b)]);
  return out;
}

function compareSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const volume = pick(random, [24, 36, 48, 60, 72, 80, 90, 96, 120]);
    const found = shuffle(triples(volume).filter((t) => t[0] >= 1), random);
    if (found.length < 2) throw new Error('not enough boxes');
    const [first, second] = found;
    const area = (d: Vec) => n(surfaceOf(...rationals(d)));
    const [s1, s2] = [area(first), area(second)];
    const right = s1 === s2 ? 'equal' : s1 > s2 ? 'first' : 'second';
    const options: Option[] = ['first', 'second', 'equal'].map((id) => ({ id, labelKey: K(`common.${id}`), right: id === right, why: id === right ? undefined : T(id === 'equal' ? 'sameVolumeNotSameSurface' : 'compareLonger') }));
    const picked = choiceOf(options, random);
    const { u2, u3 } = unitsOf(random, 0);
    return make(ctx, 'compareSurface', {
      promptKey: Q('compare'),
      promptValues: { volume, a1: first[0], b1: first[1], c1: first[2], a2: second[0], b2: second[1], c2: second[2], u3 },
      response: picked.response,
      explanationKey: X('compare'),
      explanationValues: { s1, s2, u2 },
      traps: picked.traps,
      answerText: right,
    });
  });
}

function scaleSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 5), ri(random, 2, 5), ri(random, 2, 5)];
    const k = pick(random, [2, 3]);
    const S = n(surfaceOf(...rationals(dims)));
    const scaled: Vec = dims.map((d) => d * k) as Vec;
    const value = n(surfaceOf(...rationals(scaled)));
    if (value !== S * k * k) throw new Error('scaling law violated');
    const { u2 } = unitsOf(random, 0);
    return make(ctx, 'scaleSurface', {
      promptKey: Q('scale'),
      promptValues: { k, S, u2 },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('scale'),
      explanationValues: { k, k2: k * k, S, value, u2 },
      steps: [display(`${k} × ${k} = ${k * k}`), display(`${S} × ${k * k} = ${value}`)],
      traps: traps(value, [[S * k, T('linearFactor')], [S * k * k * k, T('cubeFactor')], [S + k * k, T('addedFactor')]]),
      answerText: num(value),
    });
  });
}

const without = (cells: Voxel[], corner: Voxel[]): Voxel[] => {
  const gone = new Set(corner.map((v) => v.join()));
  return cells.filter((v) => !gone.has(v.join()));
};

function cornerCut(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 3, 5), ri(random, 3, 5), ri(random, 3, 5)];
    const p = ri(random, 1, 2);
    const whole = voxelsOfBox(dims);
    const cut = voxelsOfBox([p, p, p]).map(([x, y, z]) => [x + dims[0] - p, y, z + dims[2] - p] as Voxel);
    const cells = without(whole, cut);
    const S = n(surfaceOf(...rationals(dims)));
    const counted = exposedFaces(cells);
    if (counted !== S) throw new Error('a corner cut must keep the surface');
    const { u, u2 } = unitsOf(random, 0);
    return make(ctx, 'cornerCut', {
      promptKey: Q('corner'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2], p, u, u2 },
      solid: { kind: 'voxels', cells, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('cornerCut') },
      response: answer(counted),
      explanationKey: X('corner'),
      explanationValues: { S, p, u2 },
      traps: traps(counted, [[S - 3 * p * p, T('minusThreeFaces')], [S + 3 * p * p, T('plusThreeFaces')], [S - 6 * p * p, T('minusSixFaces')], [n(volumeOf(...rationals(dims))) - p * p * p, T('volumeForSurface')]]),
      answerText: num(counted),
    });
  });
}

function joined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 4);
    const b = ri(random, 2, 4);
    const c1 = ri(random, 1, 3);
    const c2 = ri(random, 1, 3);
    const lower = voxelsOfBox([a, b, c1]);
    const upper = voxelsOfBox([a, b, c2]).map(([x, y, z]) => [x, y, z + c1] as Voxel);
    const cells = [...lower, ...upper];
    const s1 = n(surfaceOf(...rationals([a, b, c1])));
    const s2 = n(surfaceOf(...rationals([a, b, c2])));
    const value = exposedFaces(cells);
    if (value !== s1 + s2 - 2 * a * b) throw new Error('glued surface disagrees with the counting');
    const { u, u2 } = unitsOf(random, 0);
    return make(ctx, 'joined', {
      promptKey: Q('joined'),
      promptValues: { a, b, c1, c2, u, u2 },
      solid: { kind: 'voxels', cells, accent: upper, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('stacked') },
      response: answer(value),
      explanationKey: X('joined'),
      explanationValues: { s1, s2, base: a * b, value, u2 },
      steps: [display(`${s1} + ${s2} − 2 × ${a * b} = ${value}`)],
      traps: traps(value, [[s1 + s2, T('addedBoth')], [s1 + s2 - a * b, T('minusOnce')]]),
      answerText: num(value),
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { faceAreas, surfaceBasic, cubeSurface, openTop, paintAmount, missingDimS, cubeFromSurface, algebraicSurface, compareSurface, scaleSurface, cornerCut, joined };

export const surfaceUnit = defineAlgUnit({
  id: 'cbSurface',
  prefix: 'cuboidUnit.surface',
  unit: 'cbSurface',
  families: SURFACE_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const surfaceActivity = surfaceUnit.activity;
