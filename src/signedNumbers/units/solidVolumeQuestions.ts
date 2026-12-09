/**
 * G7A-12 (V4), volume of a cuboid and a cube: unit cubes in layers, V = abc and
 * a³, a missing edge, cubes that cannot be seen (from a fully specified stack),
 * capacity, packing, composite solids built from non-overlapping cuboids,
 * cubic unit conversion, scaling, constructing boxes, and solids with a part cut
 * away. Counts of cubes are made by counting cubes, never from a formula alone.
 */
import { rat } from '../rational';
import { DIM_TIMES } from '../../i18n/mathOps';
import { display, bin, num as lit, vr } from '../exprTree';
import type { OpenCondition, SignedDifficulty, SignedQuestion } from '../question';
import { outsideFacesOf, surfaceOf, visibleVoxels, voxelsFromPlan, voxelsOfBox, type Vec, type Voxel } from '../solids/solidModel';
import { defineAlgUnit } from './algKit';
import { WATER_SKILLS, waterBuilders } from './solidWaterQuestions';
import {
  K,
  T,
  SUMMARY,
  answer,
  askedLabel,
  axisOfEdge,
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
  ri,
  shuffle,
  sound,
  traps,
  unitsOf,
  type Ctx,
  type Option,
} from './solidKit';

const make = makeFor('cbVolume');
const Q = (name: string): string => K(`volume.q.${name}`);
const X = (name: string): string => K(`volume.x.${name}`);

export const VOLUME_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['volumeBasic', 'layerCount', 'cubeVolume', 'missingDimV', 'levelFromVolume'],
  intermediate: ['hiddenCubes', 'capacity', 'packing', 'compositeVolume', 'unitConvert', 'levelLitres', 'dm3Convert'],
  advanced: ['scaleVolume', 'reverseBoxes', 'equalVolumeSurface', 'cubesPainted', 'cutout', 'compositeVolume', 'displacement', 'pourBetween', 'fillRate'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const VOLUME_SKILLS: Record<string, string> = {
  volumeBasic: 'Volume of a cuboid, V = abc, in cubic units',
  layerCount: 'Unit cubes in layers: cubes in one layer times the number of layers',
  cubeVolume: 'Volume of a cube, a³, and its edge from the volume',
  missingDimV: 'A missing edge from the volume and two edges',
  hiddenCubes: 'Cubes in a stack from the plan of heights, and which cannot be seen (fully specified structure)',
  capacity: 'Capacity: 1 cm³ = 1 mL and 1 L = 1000 cm³',
  packing: 'How many small boxes fit in a larger box when they fill it exactly',
  compositeVolume: 'A solid made of two non-overlapping cuboids: add the parts, no double counting',
  unitConvert: 'Cubic units: 1 m³ = 1 000 000 cm³ and 1 m³ = 1000 L (not 100 or 10 000)',
  scaleVolume: 'All edges multiplied by k: the volume is multiplied by k³',
  reverseBoxes: 'Build a box with a given volume (every valid answer accepted)',
  equalVolumeSurface: 'Boxes of the same volume: which has the smallest surface area',
  cubesPainted: 'A painted cube cut into unit cubes: how many have 0, 1, 2 or 3 painted faces',
  cutout: 'A cuboid cut out of a corner: the volume that is left',
  ...WATER_SKILLS,
};

// --- basic -----------------------------------------------------------------------------------------------------------------

function volumeBasic(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims = distinctDims(random, 2, 9);
    const value = dims[0] * dims[1] * dims[2];
    const { u, u3 } = unitsOf(random);
    const surface = n(surfaceOf(rat(dims[0]), rat(dims[1]), rat(dims[2])));
    return make(ctx, 'volumeBasic', {
      promptKey: Q('volume'),
      promptValues: { u3 },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X('volume'),
      explanationValues: { a: dims[0], b: dims[1], c: dims[2], value, u, u3 },
      steps: [display(`${dims[0]} × ${dims[1]} × ${dims[2]} = ${value}`)],
      traps: traps(value, [[surface, T('surfaceForVolume')], [dims[0] + dims[1] + dims[2], T('addedForVolume')], [4 * (dims[0] + dims[1] + dims[2]), T('edgesForVolume')], [dims[0] * dims[1], T('baseOnly')]]),
      answerText: num(value),
    });
  });
}

function layerCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 5), ri(random, 2, 4), ri(random, 2, 4)];
    const cells = voxelsOfBox(dims);
    const bottom = cells.filter((v) => v[2] === 0);
    const value = cells.length;
    const seen = visibleVoxels(cells, { yaw: 30, pitch: 25 }).length;
    return make(ctx, 'layerCount', {
      promptKey: Q('layers'),
      promptValues: { layers: dims[2], layer: bottom.length },
      solid: { kind: 'voxels', cells, accent: bottom, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('cubesBox') },
      response: answer(value),
      explanationKey: X('layers'),
      explanationValues: { layer: bottom.length, layers: dims[2], value },
      steps: [display(`${bottom.length} × ${dims[2]} = ${value}`)],
      traps: traps(value, [[bottom.length, T('oneLayerOnly')], [seen, T('countedVisibleCubes')], [bottom.length + dims[2], T('addedLayers')]]),
      answerText: num(value),
    });
  });
}

function cubeVolume(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 2, 9);
    const askEdge = chance(random, 0.4);
    const { u, u3 } = unitsOf(random);
    const value = askEdge ? a : a * a * a;
    return make(ctx, 'cubeVolume', {
      promptKey: Q(askEdge ? 'cubeEdge' : 'cubeVolume'),
      promptValues: { a, V: a * a * a, u, u3 },
      solid: boxFigure(random, [a, a, a], { labels: [askEdge ? askedLabel('AB', [a, a, a]) : givenLabel('AB', [a, a, a])] }),
      response: answer(value),
      explanationKey: X(askEdge ? 'cubeEdge' : 'cubeVolume'),
      explanationValues: { a, V: a * a * a, u, u3 },
      steps: [display(askEdge ? `${a} × ${a} × ${a} = ${a * a * a}` : `${a} × ${a} × ${a} = ${a * a * a}`)],
      traps: traps(value, askEdge ? [[(a * a * a) / 3, T('dividedByThree')], [a * a, T('squareNotEdge')], [(a * a * a) / 6, T('dividedBySix')]] : [[3 * a, T('tripled')], [a * a, T('squaredOnly')], [6 * a * a, T('surfaceForVolume')]]),
      answerText: num(value),
    });
  });
}

function missingDimV(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 9), ri(random, 2, 9), ri(random, 2, 9)];
    const edges = oneEdgePerAxis(random);
    const unknown = pick(random, [0, 1, 2] as const);
    const known = [0, 1, 2].filter((k) => k !== unknown);
    const V = dims[0] * dims[1] * dims[2];
    const value = dims[unknown];
    const { u, u3 } = unitsOf(random);
    const base = dims[known[0]] * dims[known[1]];
    return make(ctx, 'missingDimV', {
      promptKey: Q('missing'),
      promptValues: { V, u, u3, edge: edges[unknown] },
      solid: boxFigure(random, dims, { letters: true, labels: [...known.map((k) => givenLabel(edges[k], dims)), askedLabel(edges[unknown], dims)] }),
      response: answer(value),
      explanationKey: X('missing'),
      explanationValues: { V, base, value, u },
      steps: [display(`${dims[known[0]]} × ${dims[known[1]]} = ${base}`), display(`${V} ÷ ${base} = ${value}`)],
      traps: traps(value, [[V - dims[known[0]] - dims[known[1]], T('subtractedDims')], [V / dims[known[0]], T('dividedOnce')], [V / 3, T('dividedByThree')]]),
      answerText: num(value),
    });
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

function hiddenCubes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const cols = ri(random, 3, 4);
    const rows = 3;
    const plan = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ri(random, 1, 4)));
    const cells = voxelsFromPlan(plan);
    const view = { yaw: 30, pitch: 25 };
    const total = plan.flat().reduce((s, h) => s + h, 0);
    const seen = visibleVoxels(cells, view).length;
    const hidden = total - seen;
    if (hidden < 1) throw new Error('nothing hidden');
    const askHidden = chance(random);
    const value = askHidden ? hidden : total;
    return make(ctx, 'hiddenCubes', {
      promptKey: Q(askHidden ? 'hidden' : 'total'),
      solid: { kind: 'voxels', cells, view, plan, summary: SUMMARY('stack') },
      response: answer(value),
      explanationKey: X(askHidden ? 'hidden' : 'total'),
      explanationValues: { total, seen, hidden },
      traps: traps(value, askHidden ? [[total, T('totalForHidden')], [seen, T('visibleForHidden')]] : [[seen, T('visibleForTotal')], [Math.max(...plan.flat()) * rows * cols, T('tallestEverywhere')]]),
      answerText: num(value),
    });
  });
}

function capacity(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [10 * ri(random, 2, 5), 5 * ri(random, 2, 6), 10 * ri(random, 1, 4)];
    const V = dims[0] * dims[1] * dims[2];
    if (V % 100 !== 0) throw new Error('litres must be a short decimal');
    const toLitres = chance(random, 0.65);
    if (toLitres) {
      const value = rat(V, 1000);
      return make(ctx, 'capacity', {
        promptKey: Q('toLitres'),
        promptValues: { a: dims[0], b: dims[1], c: dims[2] },
        solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
        response: answer(value),
        explanationKey: X('toLitres'),
        explanationValues: { V, value: num(value) },
        steps: [display(`${dims[0]} × ${dims[1]} × ${dims[2]} = ${V}`), display(`${V} ÷ 1000 = ${num(value)}`)],
        traps: traps(value, [[V, T('forgotLitres')], [rat(V, 100), T('dividedByHundred')], [rat(V, 10000), T('dividedByTenThousand')]]),
        answerText: num(value),
      });
    }
    const litres = V / 1000;
    const ml = V;
    return make(ctx, 'capacity', {
      promptKey: Q('toMl'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2] },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(ml),
      explanationKey: X('toMl'),
      explanationValues: { V, litres: num(R(litres)) },
      traps: traps(ml, [[litres, T('litresForMl')], [V * 10, T('timesTen')]]),
      answerText: num(ml),
    });
  });
}

function packing(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const small: Vec = [ri(random, 1, 3), ri(random, 1, 3), ri(random, 1, 3)];
    const fit: Vec = [ri(random, 2, 4), ri(random, 2, 4), ri(random, 1, 3)];
    const big: Vec = [small[0] * fit[0], small[1] * fit[1], small[2] * fit[2]];
    const bigV = big[0] * big[1] * big[2];
    const smallV = small[0] * small[1] * small[2];
    const value = fit[0] * fit[1] * fit[2];
    if (bigV / smallV !== value) throw new Error('packing counts disagree');
    if (smallV === 1 && value > 60) throw new Error('too many to picture');
    const { u, u3 } = unitsOf(random, 0);
    return make(ctx, 'packing', {
      promptKey: Q('packing'),
      promptValues: { A: big[0], B: big[1], C: big[2], p: small[0], q: small[1], r: small[2], u, u3 },
      solid: boxFigure(random, big, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, big)) }),
      response: answer(value),
      explanationKey: X('packing'),
      explanationValues: { bigV, smallV, value },
      steps: [display(`${big[0]} × ${big[1]} × ${big[2]} = ${bigV}`), display(`${small[0]} × ${small[1]} × ${small[2]} = ${smallV}`), display(`${bigV} ÷ ${smallV} = ${value}`)],
      traps: traps(value, [[fit[0] + fit[1] + fit[2], T('addedRatios')], [bigV - smallV, T('subtractedVolumes')], [n(surfaceOf(rat(big[0]), rat(big[1]), rat(big[2]))) / n(surfaceOf(rat(small[0]), rat(small[1]), rat(small[2]))), T('surfaceRatio')]]),
      answerText: num(value),
    });
  });
}

function compositeVolume(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const tower = ctx.difficulty === 'advanced';
    const first: Vec = [ri(random, 2, 4), ri(random, 2, 4), ri(random, 1, 3)];
    let second: Vec;
    let offset: Voxel;
    if (tower) {
      second = [ri(random, 1, first[0]), ri(random, 1, first[1]), ri(random, 1, 3)];
      offset = [0, 0, first[2]];
    } else {
      second = [ri(random, 1, 3), ri(random, 1, first[1]), ri(random, 1, first[2])];
      offset = [first[0], 0, 0];
    }
    const lower = voxelsOfBox(first);
    const upper = voxelsOfBox(second).map(([x, y, z]) => [x + offset[0], y + offset[1], z + offset[2]] as Voxel);
    const cells = [...lower, ...upper];
    if (new Set(cells.map((v) => v.join())).size !== cells.length) throw new Error('the parts overlap');
    const value = cells.length;
    const sum = first[0] * first[1] * first[2] + second[0] * second[1] * second[2];
    if (value !== sum) throw new Error('count and sum disagree');
    const extent = (k: number) => Math.max(...cells.map((v) => v[k])) + 1;
    const bounding = extent(0) * extent(1) * extent(2);
    const { u, u3 } = unitsOf(random, 0);
    return make(ctx, 'compositeVolume', {
      promptKey: Q(tower ? 'compositeTower' : 'compositeSide'),
      promptValues: { a1: first[0], b1: first[1], c1: first[2], a2: second[0], b2: second[1], c2: second[2], u, u3 },
      solid: { kind: 'voxels', cells, accent: upper, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('composite') },
      response: answer(value),
      explanationKey: X(tower ? 'compositeTower' : 'compositeSide'),
      explanationValues: { v1: first[0] * first[1] * first[2], v2: second[0] * second[1] * second[2], value, u3 },
      steps: [display(`${first[0]} × ${first[1]} × ${first[2]} + ${second[0]} × ${second[1]} × ${second[2]} = ${value}`)],
      traps: traps(value, [[bounding, T('boundingBox')], [first[0] * first[1] * first[2], T('oneBoxOnly')], [n(surfaceOf(rat(first[0]), rat(first[1]), rat(first[2]))), T('surfaceForVolume')]]),
      answerText: num(value),
    });
  });
}

function unitConvert(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const toLitres = chance(random, 0.4);
    const dims: Vec = [ri(random, 1, 4), ri(random, 1, 3), ri(random, 1, 3)];
    const m3 = dims[0] * dims[1] * dims[2];
    const value = toLitres ? m3 * 1000 : m3 * 1_000_000;
    return make(ctx, 'unitConvert', {
      promptKey: Q(toLitres ? 'metresToLitres' : 'metresToCm3'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2] },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => ({ ...givenLabel(edge, dims), text: `${dims[axisOfEdge(edge)]} m`, symbolic: true })) }),
      response: answer(value),
      explanationKey: X(toLitres ? 'metresToLitres' : 'metresToCm3'),
      explanationValues: { m3, value },
      traps: traps(value, toLitres ? [[m3, T('forgotLitres')], [m3 * 100, T('convertLinear')], [m3 * 1_000_000, T('convertToCm3')]] : [[m3 * 100, T('convertLinear')], [m3 * 10_000, T('convertSquare')], [m3 * 1000, T('convertLitres')]]),
      answerText: num(value),
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function scaleVolume(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['all', 'one', 'newVolume'] as const);
    const k = pick(random, [2, 3]);
    const dims: Vec = [ri(random, 2, 4), ri(random, 2, 4), ri(random, 2, 4)];
    const V = dims[0] * dims[1] * dims[2];
    const factor = variant === 'one' ? k : k * k * k;
    const scaled: Vec = variant === 'one' ? [dims[0] * k, dims[1], dims[2]] : (dims.map((d) => d * k) as Vec);
    if (scaled[0] * scaled[1] * scaled[2] !== V * factor) throw new Error('scaling law violated');
    const value = variant === 'newVolume' ? V * factor : factor;
    const { u3 } = unitsOf(random, 0);
    return make(ctx, 'scaleVolume', {
      promptKey: Q(`scale.${variant}`),
      promptValues: { k, V, u3, a: dims[0], b: dims[1], c: dims[2] },
      solid: boxFigure(random, dims, { labels: oneEdgePerAxis(random).map((edge) => givenLabel(edge, dims)) }),
      response: answer(value),
      explanationKey: X(`scale.${variant}`),
      explanationValues: { k, k3: k * k * k, V, value, u3 },
      traps: traps(value, variant === 'one' ? [[k * k, T('oneEdgeSquare')], [k * k * k, T('cubeFactorOne')]] : variant === 'all' ? [[k, T('linearFactor')], [k * k, T('squareFactor')], [3 * k, T('tripledFactor')]] : [[V * k, T('linearFactor')], [V * k * k, T('squareFactor')]]),
      answerText: num(value),
    });
  });
}

const WHOLE_OVER_ONE = { kind: 'all' as const, of: [{ kind: 'integer' as const }, { kind: 'sign' as const, sign: 'positive' as const }, { kind: 'absGreater' as const, bound: rat(1) }] };

function reverseBoxes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 2, 6), ri(random, 2, 6), ri(random, 2, 6)];
    const V = dims[0] * dims[1] * dims[2];
    const distinct = chance(random, 0.4) && new Set(dims).size === 3;
    const a = vr('a');
    const b = vr('b');
    const c = vr('c');
    const conditions: OpenCondition[] = [{ left: bin('×', bin('×', a, b), c), cmp: '=', right: lit(V) }];
    const sorted = [...dims].sort((x, y) => x - y);
    const { u, u3 } = unitsOf(random, 0);
    return make(ctx, 'reverseBoxes', {
      promptKey: Q(distinct ? 'buildDistinct' : 'build'),
      promptValues: { V, u, u3 },
      response: { type: 'open', vars: ['a', 'b', 'c'], domains: [WHOLE_OVER_ONE, WHOLE_OVER_ONE, WHOLE_OVER_ONE], distinct, holds: true, conditions, style: 'auto', example: sorted.map((d) => rat(d)) },
      explanationKey: X('build'),
      explanationValues: { V, a: sorted[0], b: sorted[1], c: sorted[2] },
      traps: [],
      answerText: `a = ${sorted[0]}, b = ${sorted[1]}, c = ${sorted[2]}`,
    });
  });
}

function equalVolumeSurface(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const V = pick(random, [24, 36, 48, 60, 72, 96, 120]);
    const options = shuffle(allTriples(V), random).slice(0, 3);
    if (options.length < 3) throw new Error('need three boxes');
    const areas = options.map((d) => n(surfaceOf(rat(d[0]), rat(d[1]), rat(d[2]))));
    const least = Math.min(...areas);
    if (areas.filter((a) => a === least).length !== 1) throw new Error('the smallest must be unique');
    const text = (d: Vec) => `${d[0]} ${DIM_TIMES} ${d[1]} ${DIM_TIMES} ${d[2]}`;
    const choices: Option[] = options.map((d, i) => ({ id: text(d), right: areas[i] === least, why: areas[i] === least ? undefined : T('longestSurface') }));
    const picked = choiceOf(choices, random);
    const { u3, u2 } = unitsOf(random, 0);
    return make(ctx, 'equalVolumeSurface', {
      promptKey: Q('equalVolume'),
      promptValues: { V, u3 },
      response: picked.response,
      explanationKey: X('equalVolume'),
      explanationValues: { least, best: text(options[areas.indexOf(least)]), u2 },
      traps: picked.traps,
      answerText: text(options[areas.indexOf(least)]),
    });
  });
}

function allTriples(volume: number): Vec[] {
  const out: Vec[] = [];
  for (let a = 1; a <= 12; a += 1) for (let b = a; b <= 12; b += 1) if (volume % (a * b) === 0 && volume / (a * b) >= b && volume / (a * b) <= 12) out.push([a, b, volume / (a * b)]);
  return out;
}

function cubesPainted(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 3, 5);
    const cells = voxelsOfBox([a, a, a]);
    const painted = pick(random, [0, 1, 2, 2, 1, 3] as const);
    const counts = [0, 1, 2, 3].map((k) => cells.filter((v) => outsideFacesOf(cells, v) === k).length);
    const value = counts[painted];
    if (value === 0) throw new Error('none such');
    const formula = [(a - 2) ** 3, 6 * (a - 2) ** 2, 12 * (a - 2), 8][painted];
    if (formula !== value) throw new Error('formula and counting disagree');
    return make(ctx, 'cubesPainted', {
      promptKey: Q(`painted.${painted}`),
      promptValues: { a },
      solid: { kind: 'voxels', cells, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('cubesBox') },
      response: answer(value),
      explanationKey: X(`painted.${painted}`),
      explanationValues: { a, inner: a - 2, value },
      traps: traps(value, [0, 1, 2, 3].filter((k) => k !== painted).map((k) => [counts[k], T('otherPaintCount')] as [number, string]).concat([[a * a * a, T('allCubes')]])),
      answerText: num(value),
    });
  });
}

function cutout(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const dims: Vec = [ri(random, 3, 5), ri(random, 3, 5), ri(random, 3, 5)];
    const notch: Vec = [ri(random, 1, dims[0] - 1), ri(random, 1, dims[1] - 1), ri(random, 1, dims[2] - 1)];
    const whole = voxelsOfBox(dims);
    const gone = new Set(voxelsOfBox(notch).map(([x, y, z]) => [x + dims[0] - notch[0], y, z + dims[2] - notch[2]].join()));
    const cells = whole.filter((v) => !gone.has(v.join()));
    const V = dims[0] * dims[1] * dims[2];
    const cut = notch[0] * notch[1] * notch[2];
    const value = cells.length;
    if (value !== V - cut) throw new Error('count and subtraction disagree');
    const { u, u3 } = unitsOf(random, 0);
    return make(ctx, 'cutout', {
      promptKey: Q('cutout'),
      promptValues: { a: dims[0], b: dims[1], c: dims[2], p: notch[0], q: notch[1], r: notch[2], u, u3 },
      solid: { kind: 'voxels', cells, view: { yaw: 30, pitch: 25 }, summary: SUMMARY('cornerCut') },
      response: answer(value),
      explanationKey: X('cutout'),
      explanationValues: { V, cut, value, u3 },
      steps: [display(`${V} − ${cut} = ${value}`)],
      traps: traps(value, [[V, T('forgotCut')], [V + cut, T('addedCut')], [cut, T('onlyCut')]]),
      answerText: num(value),
    });
  });
}

const builders: Record<string, (ctx: Ctx) => SignedQuestion> = { volumeBasic, layerCount, cubeVolume, missingDimV, hiddenCubes, capacity, packing, compositeVolume, unitConvert, scaleVolume, reverseBoxes, equalVolumeSurface, cubesPainted, cutout, ...waterBuilders(make) };

export const volumeUnit = defineAlgUnit({
  id: 'cbVolume',
  prefix: 'cuboidUnit.volume',
  unit: 'cbVolume',
  families: VOLUME_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders,
});

export const volumeActivity = volumeUnit.activity;
