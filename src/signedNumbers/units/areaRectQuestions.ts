/**
 * G7A-11, rectangles and composite shapes: perimeter and area of rectangles,
 * missing sides, units, composite orthogonal shapes (partition or cut-outs,
 * sides found by closure, the boundary rather than the inside edges), frames
 * and paths, algebraic sides and reasoning about what a measure does and does
 * not determine. Every figure is built from exact coordinates and measured
 * back by `figureProblems`; every answer is computed from the construction.
 */
import { eq, mul, rat } from '../rational';
import { DIM_TIMES } from '../../i18n/mathOps';
import { display, bin, num as lit, vr } from '../exprTree';
import type { AlgExprResponse, OpenCondition, SignedDifficulty, SignedQuestion } from '../question';
import { pt, rectilinearProperties, isPolygonProblem } from '../plane/planeModel';
import { compositeShape, edgesOf, inferHidden, type CompositeKind } from '../area/areaModel';
import type { Raw } from '../polygons/polyBuild';
import { defineAlgUnit, shown } from './algKit';
import { planeFor } from './planeKit';
import { COST_SKILLS, rectCostBuilders } from './areaCostQuestions';
import {
  K,
  U,
  UNIT_PAIRS,
  answer,
  area,
  asked,
  chance,
  choiceOf,
  claimChoice,
  compositeFigure,
  figureOf,
  given,
  length,
  makeFor,
  named,
  num,
  perimeter,
  pick,
  pickHidden,
  rectRaw,
  renamed,
  ri,
  sound,
  traps,
  vertexNames,
  SUMMARY,
  type Ctx,
  type Option,
} from './areaKit';

const make = makeFor('paRect');
const Q = (name: string): string => K(`rect.q.${name}`);
const X = (name: string): string => K(`rect.x.${name}`);

export const RECT_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['rectBoth', 'missingSide', 'squareBoth', 'unitsChoice', 'tileCount', 'lArea', 'priceTiles'],
  intermediate: ['compMissing', 'compPerimeter', 'unitConvert', 'changeDims', 'frame', 'reverseRect', 'sameDiff', 'priceArea', 'priceFence'],
  advanced: ['cutout', 'algebraicDims', 'constructRect', 'existence', 'diagnose', 'compPerimeter', 'priceBorder', 'pricePath', 'priceCompare'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const RECT_SKILLS: Record<string, string> = {
  rectBoth: 'Perimeter P = 2(a + b) and area S = a b of a rectangle, with the right unit',
  missingSide: 'A missing side from the area or the perimeter',
  squareBoth: 'Perimeter and area of a square, and its side from either',
  unitsChoice: 'Length units for a perimeter, square units for an area',
  tileCount: 'Squares inside (area) against edges on the boundary (perimeter)',
  lArea: 'Area of an L-shape by partition or by subtraction',
  compMissing: 'A missing side of an orthogonal shape from aligned lengths (closure)',
  compPerimeter: 'Perimeter of an orthogonal shape with sides to find: the outer boundary only',
  unitConvert: 'Mixed units and conversion of square units (1 m² = 10000 cm²)',
  changeDims: 'What happens to area and perimeter when a side grows or all sides are scaled',
  frame: 'Area of a frame or a path: outer rectangle minus inner rectangle',
  reverseRect: 'Reverse tasks: sides from the perimeter and a difference or a ratio',
  sameDiff: 'Same area with a different perimeter, same perimeter with a different area',
  cutout: 'A corner removed or a hole inside: what changes in the area and in the boundary',
  algebraicDims: 'Perimeter and area of a rectangle with sides written with x',
  constructRect: 'Construct sides from the area and the perimeter (every valid answer accepted)',
  existence: 'Does such a rectangle exist? Impossible against not enough information',
  diagnose: 'Find the mistake in a perimeter of an orthogonal shape',
  ...COST_SKILLS,
};

const unitsOf = (random: () => number): { u: string; u2: string } => {
  const u = pick(random, UNIT_PAIRS);
  return { u, u2: U.sq(u) };
};
const rot = (random: () => number): false | number => (chance(random, 0.3) ? 90 : false);

// --- basic -----------------------------------------------------------------------------------------------------------------

function rectBoth(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const w = ri(random, 3, 12);
    const h = ri(random, 2, 9);
    const askArea = chance(random);
    const value = askArea ? w * h : 2 * (w + h);
    const { u, u2 } = unitsOf(random);
    const figure = figureOf(random, renamed(rectRaw(w, h), names), { outline: names, sides: [given(A, B, w), given(B, C, h)], measures: [askArea ? area('ask', value, [names]) : perimeter('ask', value, names)], summary: SUMMARY('rectangle') }, { turn: rot(random), mirror: false });
    return make(ctx, 'rectBoth', {
      promptKey: Q(askArea ? 'rectArea' : 'rectPerimeter'),
      promptValues: { name: names.join(''), u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X(askArea ? 'rectArea' : 'rectPerimeter'),
      explanationValues: { w, h, value, u, u2 },
      steps: [display(askArea ? `${w} × ${h} = ${value}` : `2 × (${w} + ${h}) = ${value}`)],
      traps: traps(value, askArea ? [[2 * (w + h), K('trap.perimForArea')], [w + h, K('trap.addedForArea')]] : [[w * h, K('trap.areaForPerim')], [w + h, K('trap.halfPerim')]]),
      answerText: num(value),
    });
  });
}

function missingSide(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const w = ri(random, 2, 9);
    const h = ri(random, 2, 9);
    const byArea = chance(random);
    const total = byArea ? w * h : 2 * (w + h);
    const { u, u2 } = unitsOf(random);
    const figure = figureOf(random, renamed(rectRaw(w, h), names), { outline: names, sides: [given(A, B, w), asked(B, C)], measures: [length('ask', B, C, h), byArea ? area('given', total, [names]) : perimeter('given', total, names)], summary: SUMMARY('rectangle') }, { turn: rot(random), mirror: false });
    return make(ctx, 'missingSide', {
      promptKey: Q(byArea ? 'sideFromArea' : 'sideFromPerimeter'),
      promptValues: { name: names.join(''), w, total, u, u2 },
      poly: figure,
      response: answer(h),
      explanationKey: X(byArea ? 'sideFromArea' : 'sideFromPerimeter'),
      explanationValues: { w, h, total, half: total / 2, u },
      steps: byArea ? [display(`${total} ÷ ${w} = ${h}`)] : [display(`${total} ÷ 2 = ${total / 2}`), display(`${total / 2} − ${w} = ${h}`)],
      traps: traps(h, byArea ? [[total - w, K('trap.subtractedSide')], [total, K('trap.repeatedGiven')]] : [[total - w, K('trap.forgotHalfPerim')], [total / 2, K('trap.halfNotSide')], [2 * h, K('trap.twiceSide')]]),
      answerText: num(h),
    });
  });
}

function squareBoth(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C, D] = names;
    const s = ri(random, 2, 9);
    const kind = pick(random, ['squareArea', 'squarePerimeter', 'squareSideFromArea', 'squareSideFromPerimeter'] as const);
    const { u, u2 } = unitsOf(random);
    const ticks = { ticks: 1 };
    const known = kind === 'squareArea' || kind === 'squarePerimeter';
    const stated = kind === 'squareSideFromArea' ? s * s : kind === 'squareSideFromPerimeter' ? 4 * s : s;
    const value = kind === 'squareArea' ? s * s : kind === 'squarePerimeter' ? 4 * s : s;
    const sides = known
      ? [given(A, B, s, ticks), { a: B, b: C, ticks: 1 }, { a: C, b: D, ticks: 1 }, { a: D, b: A, ticks: 1 }]
      : [asked(A, B, ticks), { a: B, b: C, ticks: 1 }, { a: C, b: D, ticks: 1 }, { a: D, b: A, ticks: 1 }];
    const measures = [
      kind === 'squareArea' ? area('ask', s * s, [names]) : kind === 'squarePerimeter' ? perimeter('ask', 4 * s, names) : length('ask', A, B, s),
      ...(kind === 'squareSideFromArea' ? [area('given', s * s, [names])] : kind === 'squareSideFromPerimeter' ? [perimeter('given', 4 * s, names)] : []),
    ];
    const figure = figureOf(random, renamed(rectRaw(s, s), names), { outline: names, sides, measures, summary: SUMMARY('square') }, { turn: rot(random), mirror: false });
    const wrong: Parameters<typeof traps>[1] =
      kind === 'squareArea'
        ? [[4 * s, K('trap.perimForArea')], [2 * s, K('trap.doubledSide')]]
        : kind === 'squarePerimeter'
          ? [[s * s, K('trap.areaForPerim')], [2 * s, K('trap.doubledSide')]]
          : kind === 'squareSideFromArea'
            ? [[(s * s) / 2, K('trap.halvedArea')], [s * s, K('trap.repeatedGiven')]]
            : [[(4 * s) / 2, K('trap.halfNotSide')], [4 * s, K('trap.repeatedGiven')]];
    return make(ctx, 'squareBoth', {
      promptKey: Q(kind),
      promptValues: { name: names.join(''), s, stated, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X(kind),
      explanationValues: { s, stated, value, u, u2 },
      steps: [display(kind === 'squareArea' ? `${s} × ${s} = ${s * s}` : kind === 'squarePerimeter' ? `4 × ${s} = ${4 * s}` : kind === 'squareSideFromArea' ? `${s} × ${s} = ${s * s}` : `${4 * s} ÷ 4 = ${s}`)],
      traps: traps(value, wrong),
      answerText: num(value),
    });
  });
}

const PERIM_ITEMS = ['fence', 'ribbon', 'skirting'] as const;
const AREA_ITEMS = ['grass', 'paint', 'tiles'] as const;

function unitsChoice(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const askArea = chance(random);
  const unit = pick(random, ['cm', 'm', 'mm'] as const);
  const item = askArea ? pick(random, AREA_ITEMS) : pick(random, PERIM_ITEMS);
  const right = askArea ? U.sq(unit) : unit;
  const options: Option[] = [unit, U.sq(unit), `${unit}³`].map((id) => ({
    id,
    right: id === right,
    why: id === right ? undefined : K(`trap.unit.${askArea ? 'area' : 'perimeter'}.${id === unit ? 'length' : id === U.sq(unit) ? 'square' : 'cube'}`),
  }));
  const picked = choiceOf(options, random);
  const a = ri(random, 3, 12);
  const b = ri(random, 2, 9);
  return make(ctx, 'unitsChoice', {
    promptKey: Q('units'),
    promptValues: { a, b, u: unit },
    promptRefs: { item: { key: K(`rect.ctx.${askArea ? 'a' : 'p'}.${item}`) } },
    response: picked.response,
    explanationKey: X(askArea ? 'unitsArea' : 'unitsPerimeter'),
    explanationValues: { u: unit, u2: U.sq(unit) },
    traps: picked.traps,
    answerText: right,
  });
}

function tileCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const useL = chance(random);
  const askArea = chance(random);
  const { u, u2 } = unitsOf(random);
  let vertices;
  let value: number;
  let other: number;
  if (useL) {
    const shape = compositeShape(random, 'L');
    vertices = shape.pts.map(([x, y]) => pt(x, y));
    value = askArea ? shape.area : shape.perimeter;
    other = askArea ? shape.perimeter : shape.area;
  } else {
    const w = ri(random, 3, 9);
    const h = ri(random, 2, 7);
    vertices = [pt(0, 0), pt(w, 0), pt(w, h), pt(0, h)];
    value = askArea ? w * h : 2 * (w + h);
    other = askArea ? 2 * (w + h) : w * h;
  }
  const props = rectilinearProperties(vertices);
  if (isPolygonProblem(props)) throw new Error(`tile shape: ${props}`);
  if (!eq(askArea ? props.area : props.perimeter, rat(value))) throw new Error('tile shape disagrees with the model');
  const plane = planeFor({ polygons: [{ vertices, fill: askArea }] }, undefined, { grid: 'full', zero: false, summary: useL ? 'lShape' : 'rectangle', minIntervals: 6 });
  return make(ctx, 'tileCount', {
    promptKey: Q(askArea ? 'tilesArea' : 'tilesPerimeter'),
    promptValues: { u, u2 },
    plane,
    response: answer(value),
    explanationKey: X(askArea ? 'tilesArea' : 'tilesPerimeter'),
    explanationValues: { value, other, u, u2 },
    traps: traps(value, [[other, K(askArea ? 'trap.perimForArea' : 'trap.areaForPerim')]]),
    answerText: num(value),
  });
}

function lArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const shape = compositeShape(random, 'L');
    const { u, u2 } = unitsOf(random);
    const { figure } = compositeFigure(random, shape, { hidden: [], measures: [area('ask', shape.area, [['A', 'B', 'C', 'D', 'E', 'F']])] });
    const [first, second] = shape.parts;
    return make(ctx, 'lArea', {
      promptKey: Q('lArea'),
      promptValues: { u, u2 },
      poly: figure,
      response: answer(shape.area),
      explanationKey: X('lArea'),
      explanationValues: { box: shape.boundingBox, area: shape.area, a: first[2] * first[3], b: second[2] * second[3], u2 },
      steps: [display(`${first[2]} × ${first[3]} + ${second[2]} × ${second[3]} = ${shape.area}`)],
      traps: traps(shape.area, [[shape.boundingBox, K('trap.boundingBox')], [first[2] * first[3], K('trap.oneRectangle')], [shape.perimeter, K('trap.perimForArea')]]),
      answerText: num(shape.area),
    });
  });
}

// --- intermediate -------------------------------------------------------------------------------------------------------------

const KINDS: CompositeKind[] = ['L', 'T', 'U', 'step'];

/** `4 + 3 = 7 + ?`: the lengths that run one way, then the lengths that run back, the hidden side shown as `?`. */
function closureEquation(pts: [number, number][], hiddenIndex: number): { text: string; value: number } {
  const edges = edgesOf(pts);
  const mine = edges[hiddenIndex];
  const same = edges.filter((edge) => edge.horizontal === mine.horizontal);
  const direction = (edge: (typeof edges)[number]): number => {
    const [x, y] = pts[edge.from];
    const [x2, y2] = pts[edge.to];
    return edge.horizontal ? Math.sign(x2 - x) : Math.sign(y2 - y);
  };
  const forward = same.filter((edge) => direction(edge) > 0).map((edge) => (edge === mine ? '?' : String(edge.length)));
  const back = same.filter((edge) => direction(edge) < 0).map((edge) => (edge === mine ? '?' : String(edge.length)));
  return { text: `${forward.join(' + ')} = ${back.join(' + ')}`, value: mine.length };
}

function compMissing(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const shape = compositeShape(random, pick(random, KINDS));
    const hidden = pickHidden(random, shape, 2);
    const target = pick(random, hidden);
    const found = inferHidden(shape.pts, hidden, target);
    const edge = edgesOf(shape.pts)[target];
    if (found !== edge.length) throw new Error('closure does not give the hidden side');
    const { u } = unitsOf(random);
    const { figure } = compositeFigure(random, shape, { hidden, asked: [target], measures: [length('ask', 'ABCDEFGH'[edge.from], 'ABCDEFGH'[edge.to], edge.length)] });
    const whole = edge.horizontal ? shape.width : shape.height;
    const closure = closureEquation(shape.pts, target);
    return make(ctx, 'compMissing', {
      promptKey: Q('missingSide'),
      promptValues: { u },
      poly: figure,
      response: answer(edge.length),
      explanationKey: X('missingSide'),
      explanationValues: { value: edge.length, u },
      steps: [display(closure.text)],
      traps: traps(edge.length, [[whole, K('trap.wholeSide')]]),
      answerText: num(edge.length),
    });
  });
}

function compPerimeter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const shape = compositeShape(random, pick(random, KINDS));
    const hidden = pickHidden(random, shape, 2);
    for (const index of hidden) if (inferHidden(shape.pts, hidden, index) !== edgesOf(shape.pts)[index].length) throw new Error('closure does not give a hidden side');
    const { u } = unitsOf(random);
    const ids = shape.pts.map((_, i) => 'ABCDEFGH'[i]);
    const { figure } = compositeFigure(random, shape, { hidden, measures: [perimeter('ask', shape.perimeter, ids)] });
    const edges = edgesOf(shape.pts);
    const onlyLabelled = edges.filter((_, i) => !hidden.includes(i)).reduce((sum, edge) => sum + edge.length, 0);
    const box = 2 * (shape.width + shape.height);
    return make(ctx, 'compPerimeter', {
      promptKey: Q('compPerimeter'),
      promptValues: { u },
      poly: figure,
      response: answer(shape.perimeter),
      explanationKey: X('compPerimeter'),
      explanationValues: { value: shape.perimeter, u },
      steps: [display(`${edges.map((edge) => edge.length).join(' + ')} = ${shape.perimeter}`)],
      traps: traps(shape.perimeter, [[onlyLabelled, K('trap.onlyLabelled')], [box, K('trap.boxPerimeter')], [shape.area, K('trap.areaForPerim')]]),
      answerText: num(shape.perimeter),
    });
  });
}

function unitConvert(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const kind = pick(random, ['areaM2', 'areaCm2', 'perimCm', 'squareUp', 'squareDown'] as const);
    if (kind === 'squareUp' || kind === 'squareDown') {
      const base = pick(random, [rat(1), rat(2), rat(3), rat(5, 2), rat(3, 2), rat(1, 2), rat(7, 2), rat(4)]);
      const cm2 = mul(base, rat(10000));
      const up = kind === 'squareUp';
      const value = up ? cm2 : base;
      const shownGiven = up ? base : cm2;
      return make(ctx, 'unitConvert', {
        promptKey: Q(up ? 'squareUp' : 'squareDown'),
        promptValues: { given: num(shownGiven) },
        response: answer(value),
        explanationKey: X(up ? 'squareUp' : 'squareDown'),
        explanationValues: { given: num(shownGiven), value: num(value) },
        traps: traps(value, up ? [[mul(base, rat(100)), K('trap.lengthFactor')], [mul(base, rat(1000)), K('trap.thousandFactor')]] : [[mul(base, rat(100)), K('trap.lengthFactor')], [mul(base, rat(1000)), K('trap.thousandFactor')]]),
        answerText: num(value),
      });
    }
    const m = ri(random, 2, 6);
    const cm = pick(random, [150, 200, 250, 300, 350, 400, 450]);
    const metres = rat(cm, 100);
    const areaM2 = mul(rat(m), metres);
    const wrong = m * cm;
    const label = (value: number, unit: string) => `${value} ${unit}`;
    const value = kind === 'areaM2' ? areaM2 : kind === 'areaCm2' ? mul(areaM2, rat(10000)) : rat(2 * (m * 100 + cm));
    const figure = figureOf(random, renamed(rectRaw(m, metres), names), { outline: names, sides: [{ ...given(A, B, m), label: label(m, 'm') }, { ...given(B, C, metres), label: label(cm, 'cm') }], measures: [area('given', areaM2, [names])], summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
    return make(ctx, 'unitConvert', {
      promptKey: Q(kind),
      promptValues: { name: names.join('') },
      poly: figure,
      response: answer(value),
      explanationKey: X(kind),
      explanationValues: { m, cm, value: num(value), mCm: m * 100, areaM2: num(areaM2) },
      traps: traps(
        value,
        kind === 'perimCm'
          ? [[2 * (m + cm), K('trap.mixedUnits')], [2 * (m + cm / 100), K('trap.notConverted')]]
          : kind === 'areaM2'
            ? [[wrong, K('trap.mixedUnits')]]
            : [[wrong, K('trap.mixedUnits')], [areaM2, K('trap.notConverted')], [mul(areaM2, rat(1000)), K('trap.thousandFactor')]],
      ),
      answerText: num(value),
    });
  });
}

function changeDims(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['growArea', 'growPerimeter', 'scaleArea', 'scalePerimeter'] as const);
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const w = ri(random, 3, 10);
    const h = ri(random, 2, 8);
    const { u, u2 } = unitsOf(random);
    const figure = figureOf(random, renamed(rectRaw(w, h), names), { outline: names, sides: [given(A, B, w), given(B, C, h)], measures: [area('given', w * h, [names])], summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
    if (kind === 'growArea' || kind === 'growPerimeter') {
      const k = ri(random, 1, 4);
      const askArea = kind === 'growArea';
      const oldValue = askArea ? w * h : 2 * (w + h);
      const value = askArea ? (w + k) * h : 2 * (w + k + h);
      return make(ctx, 'changeDims', {
        promptKey: Q(kind),
        promptValues: { name: names.join(''), side: `${A}${B}`, k, u, u2 },
        poly: figure,
        response: answer(value),
        explanationKey: X(kind),
        explanationValues: { w: w + k, h, value, old: oldValue, u, u2 },
        steps: [display(askArea ? `${w + k} × ${h} = ${value}` : `2 × (${w + k} + ${h}) = ${value}`)],
        traps: traps(value, [[oldValue, K('trap.unchangedMeasure')], [oldValue + k, K('trap.addedToMeasure')]]),
        answerText: num(value),
      });
    }
    const f = pick(random, [2, 3]);
    const askArea = kind === 'scaleArea';
    const value = askArea ? f * f : f;
    return make(ctx, 'changeDims', {
      promptKey: Q(kind),
      promptValues: { name: names.join(''), f, w: w * f, h: h * f },
      poly: figure,
      response: answer(value),
      explanationKey: X(kind),
      explanationValues: { f, w, h, value, newW: w * f, newH: h * f, oldArea: w * h, newArea: w * f * h * f, oldPerim: 2 * (w + h), newPerim: 2 * (w * f + h * f) },
      traps: traps(value, askArea ? [[f, K('trap.areaLinear')], [2 * f, K('trap.doubledFactor')]] : [[f * f, K('trap.perimSquared')], [2 * f, K('trap.doubledFactor')]]),
      answerText: num(value),
    });
  });
}

function frame(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const around = chance(random);
    const p = ri(random, 1, 2);
    const outerW = ri(random, 7, 12);
    const outerH = ri(random, 6, 10);
    const innerW = outerW - 2 * p;
    const innerH = outerH - 2 * p;
    const value = outerW * outerH - innerW * innerH;
    const { u, u2 } = unitsOf(random);
    const raw: Raw = {
      A: [0, 0],
      B: [outerW, 0],
      C: [outerW, outerH],
      D: [0, outerH],
      E: [p, p],
      F: [outerW - p, p],
      G: [outerW - p, outerH - p],
      H: [p, outerH - p],
    };
    const sides = around ? [given('E', 'F', innerW), given('F', 'G', innerH)] : [given('A', 'B', outerW), given('B', 'C', outerH)];
    const figure = figureOf(random, raw, { outline: ['A', 'B', 'C', 'D'], holes: [['E', 'F', 'G', 'H']], unnamed: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], sides, measures: [area('ask', value, [['A', 'B', 'C', 'D']], [['E', 'F', 'G', 'H']])], summary: SUMMARY('frame') }, { turn: false, mirror: false });
    const wrong: Parameters<typeof traps>[1] = [
      [outerW * outerH - (outerW - p) * (outerH - p), K('trap.subtractedOnceWidth')],
      [2 * p * (outerW + outerH), K('trap.cornersTwice')],
      [around ? innerW * innerH : outerW * outerH, K(around ? 'trap.innerOnly' : 'trap.outerOnly')],
    ];
    return make(ctx, 'frame', {
      promptKey: Q(around ? 'pathAround' : 'frameInside'),
      promptValues: { p, a: innerW, b: innerH, W: outerW, H: outerH, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X(around ? 'pathAround' : 'frameInside'),
      explanationValues: { W: outerW, H: outerH, a: innerW, b: innerH, outer: outerW * outerH, inner: innerW * innerH, value, u2 },
      steps: [display(`${outerW} × ${outerH} − ${innerW} × ${innerH} = ${value}`)],
      traps: traps(value, wrong),
      answerText: num(value),
    });
  });
}

function reverseRect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const { u, u2 } = unitsOf(random);
    const diff = chance(random);
    if (diff) {
      const w = ri(random, 2, 8);
      const d = ri(random, 1, 5);
      const l = w + d;
      const P = 2 * (w + l);
      const figure = figureOf(random, renamed(rectRaw(l, w), names), { outline: names, sides: [named(A, B, 'l'), named(B, C, 'w')], measures: [area('ask', w * l, [names]), perimeter('given', P, names)], summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
      return make(ctx, 'reverseRect', {
        promptKey: Q('reverseDiff'),
        promptValues: { d, P, u, u2 },
        poly: figure,
        response: answer(w * l),
        explanationKey: X('reverseDiff'),
        explanationValues: { w, l, half: P / 2, value: w * l, u2 },
        steps: [display(`${P} ÷ 2 = ${P / 2}`), display(`${P / 2} − ${d} = ${2 * w}`), display(`${2 * w} ÷ 2 = ${w}`), display(`${w} × ${l} = ${w * l}`)],
        traps: traps(w * l, [[2 * w, K('trap.forgotHalfAgain')], [l, K('trap.gaveLength')], [w, K('trap.gaveWidth')], [P / 2, K('trap.halfNotSide')]]),
        answerText: num(w * l),
      });
    }
    const f = pick(random, [2, 3]);
    const w = ri(random, 2, 6);
    const l = f * w;
    const S = w * l;
    const P = 2 * (w + l);
    const figure = figureOf(random, renamed(rectRaw(l, w), names), { outline: names, sides: [named(A, B, 'l'), named(B, C, 'w')], measures: [perimeter('ask', P, names), area('given', S, [names])], summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
    return make(ctx, 'reverseRect', {
      promptKey: Q('reverseRatio'),
      promptValues: { f, S, u, u2 },
      poly: figure,
      response: answer(P),
      explanationKey: X('reverseRatio'),
      explanationValues: { w, l, f, S, value: P, u },
      steps: [display(`${f} × w × w = ${S}`), display(`w × w = ${S / f}`), display(`w = ${w}, l = ${l}`), display(`2 × (${w} + ${l}) = ${P}`)],
      traps: traps(P, [[w, K('trap.gaveWidth')], [l, K('trap.gaveLength')], [w + l, K('trap.halfPerim')], [S / f, K('trap.gaveSquare')]]),
      answerText: num(P),
    });
  });
}

function sameDiff(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const sameArea = chance(random);
  const measure = (d: [number, number]): number => (sameArea ? d[0] * d[1] : 2 * (d[0] + d[1]));
  const other = (d: [number, number]): number => (sameArea ? 2 * (d[0] + d[1]) : d[0] * d[1]);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const base: [number, number] = [ri(random, 2, 9), ri(random, 2, 9)];
    const pool: [number, number][] = [];
    for (let a = 1; a <= 14; a += 1) for (let b = 1; b <= 14; b += 1) if (a <= b) pool.push([a, b]);
    const fits = (d: [number, number]) => measure(d) === measure(base) && other(d) !== other(base);
    const same = (d: [number, number]) => d[0] === Math.min(...base) && d[1] === Math.max(...base);
    const good = pool.filter(fits);
    const bad = pool.filter((d) => !fits(d) && !same(d));
    const lookAlike = bad.filter((d) => other(d) === other(base) && measure(d) !== measure(base));
    if (good.length === 0 || lookAlike.length === 0) continue;
    const right = pick(random, good);
    const wrong: [number, number][] = [pick(random, lookAlike)];
    while (wrong.length < 3) {
      const candidate = pick(random, bad);
      if (!wrong.some((d) => d[0] === candidate[0] && d[1] === candidate[1])) wrong.push(candidate);
    }
    const all = [right, ...wrong];
    const labels = all.map((d) => display(`${d[0]} ${DIM_TIMES} ${d[1]}`));
    if (new Set(labels).size !== labels.length) continue;
    const { u } = unitsOf(random);
    const options: Option[] = all.map((d, i) => ({
      id: labels[i],
      right: i === 0,
      why: i === 0 ? undefined : K(`trap.sameDiff.${sameArea ? 'area' : 'perimeter'}.${other(d) === other(base) ? 'otherSame' : measure(d) === measure(base) ? 'bothSame' : 'differs'}`),
    }));
    const picked = choiceOf(options, random);
    const sorted = [Math.min(...base), Math.max(...base)];
    return make(ctx, 'sameDiff', {
      promptKey: Q(sameArea ? 'sameAreaDiff' : 'samePerimDiff'),
      promptValues: { a: sorted[0], b: sorted[1], u },
      response: picked.response,
      explanationKey: X(sameArea ? 'sameAreaDiff' : 'samePerimDiff'),
      explanationValues: { measure: measure(base), other: other(base), right: labels[0], rightOther: other(right) },
      traps: picked.traps,
      answerText: labels[0],
    });
  }
  throw new Error('no comparison set found');
}

// --- advanced ------------------------------------------------------------------------------------------------------------------

function cutout(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const hole = chance(random);
    const W = ri(random, 7, 10);
    const H = ri(random, 6, 9);
    const w = ri(random, 2, 4);
    const h = ri(random, 2, 3);
    const ask = pick(random, hole ? (['cutoutArea', 'cutoutPerimeterHole'] as const) : (['cutoutArea', 'cutoutPerimeterCorner'] as const));
    const { u, u2 } = unitsOf(random);
    const areaValue = W * H - w * h;
    const perimValue = hole ? 2 * (W + H) + 2 * (w + h) : 2 * (W + H);
    const value = ask === 'cutoutArea' ? areaValue : perimValue;
    let figure;
    if (hole) {
      const x0 = ri(random, 1, W - w - 1);
      const y0 = ri(random, 1, H - h - 1);
      const raw: Raw = { A: [0, 0], B: [W, 0], C: [W, H], D: [0, H], E: [x0, y0], F: [x0 + w, y0], G: [x0 + w, y0 + h], H: [x0, y0 + h] };
      figure = figureOf(random, raw, { outline: ['A', 'B', 'C', 'D'], holes: [['E', 'F', 'G', 'H']], unnamed: Object.keys(raw), sides: [given('A', 'B', W), given('B', 'C', H), given('E', 'F', w), given('F', 'G', h)], measures: [ask === 'cutoutArea' ? area('ask', value, [['A', 'B', 'C', 'D']], [['E', 'F', 'G', 'H']]) : perimeter('ask', value, ['A', 'B', 'C', 'D'], ['E', 'F', 'G', 'H'])], summary: SUMMARY('hole') }, { turn: false, mirror: false });
    } else {
      const flipX = chance(random);
      const flipY = chance(random);
      const base: [number, number][] = [[0, 0], [W, 0], [W, H - h], [W - w, H - h], [W - w, H], [0, H]];
      const pts = base.map(([x, y]) => [flipX ? W - x : x, flipY ? H - y : y] as [number, number]);
      const ids = ['A', 'B', 'C', 'D', 'E', 'F'];
      const raw: Raw = Object.fromEntries(pts.map((p, i) => [ids[i], p]));
      const edges = edgesOf(pts);
      const labelled = edges.map((edge, i) => ({ edge, i })).filter(({ edge }) => edge.length === W || edge.length === H || edge.length === w || edge.length === h);
      const sides = [0, 1, 2, 3, 4, 5].flatMap((i) => (labelled.some((l) => l.i === i) ? [given(ids[i], ids[(i + 1) % 6], edges[i].length)] : []));
      figure = figureOf(random, raw, { outline: ids, unnamed: ids, sides, measures: [ask === 'cutoutArea' ? area('ask', value, [ids]) : perimeter('ask', value, ids)], summary: SUMMARY('notch') }, { turn: false, mirror: false });
    }
    const wrong: Parameters<typeof traps>[1] =
      ask === 'cutoutArea'
        ? [[W * H, K('trap.ignoredCut')], [2 * (W + H), K('trap.perimForArea')], [W * H + w * h, K('trap.addedCut')]]
        : hole
          ? [[2 * (W + H), K('trap.forgotHoleEdge')], [W * H - w * h, K('trap.areaForPerim')], [2 * (W + H) - 2 * (w + h), K('trap.subtractedCutEdges')]]
          : [[2 * (W + H) + 2 * (w + h), K('trap.addedNotchEdges')], [2 * (W + H) - 2 * (w + h), K('trap.subtractedCutEdges')], [W * H - w * h, K('trap.areaForPerim')]];
    return make(ctx, 'cutout', {
      promptKey: Q(hole && ask === 'cutoutArea' ? 'cutoutAreaHole' : ask === 'cutoutArea' ? 'cutoutAreaCorner' : ask),
      promptValues: { W, H, w, h, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X(ask === 'cutoutArea' ? 'cutoutArea' : ask),
      explanationValues: { W, H, w, h, value, u, u2, area: areaValue },
      steps: [display(ask === 'cutoutArea' ? `${W} × ${H} − ${w} × ${h} = ${value}` : hole ? `2 × (${W} + ${H}) + 2 × (${w} + ${h}) = ${value}` : `2 × (${W} + ${H}) = ${value}`)],
      traps: traps(value, wrong),
      answerText: num(value),
    });
  });
}

function algebraicDims(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const names = vertexNames(random, 4);
    const [A, B, C] = names;
    const a = ri(random, 2, 6);
    const b = ri(random, 2, 5);
    const shapeKind = pick(random, ['twoSides', 'xAndPlus'] as const);
    const lengthText = `x + ${a}`;
    const widthText = shapeKind === 'twoSides' ? `${b}` : 'x';
    const askArea = chance(random);
    const perimeterText = shapeKind === 'twoSides' ? `2x + ${2 * a + 2 * b}` : `4x + ${2 * a}`;
    const areaText = shapeKind === 'twoSides' ? `${b}x + ${a * b}` : `x^2 + ${a}x`;
    const target = askArea ? areaText : perimeterText;
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: target }, example: target };
    const wrongTexts: [string, string][] = askArea
      ? [[shapeKind === 'twoSides' ? `2x + ${2 * a + 2 * b}` : `4x + ${2 * a}`, K('trap.perimExprForArea')], [shapeKind === 'twoSides' ? `x + ${a + b}` : `2x + ${a}`, K('trap.sumForArea')]]
      : [[areaText, K('trap.areaExprForPerim')], [shapeKind === 'twoSides' ? `x + ${a + b}` : `2x + ${a}`, K('trap.halfPerimExpr')]];
    const x0 = 4;
    const raw: Raw = renamed(rectRaw(x0 + a, shapeKind === 'twoSides' ? b : x0), names);
    const figure = figureOf(random, raw, { outline: names, sides: [named(A, B, lengthText), named(B, C, widthText)], notToScale: true, summary: SUMMARY('rectangle') }, { turn: false, mirror: false });
    const { u } = unitsOf(random);
    return make(ctx, 'algebraicDims', {
      promptKey: Q(askArea ? 'algArea' : 'algPerimeter'),
      promptValues: { name: names.join(''), u },
      poly: figure,
      response,
      explanationKey: X(askArea ? 'algArea' : 'algPerimeter'),
      explanationValues: { value: shown(target), l: lengthText, w: widthText },
      traps: wrongTexts.filter(([text]) => !(text === target)).map(([text, messageKey]) => ({ answer: text, messageKey, values: { expr: shown(text) } })),
      answerText: shown(target),
    });
  });
}

const POSITIVE_WHOLE = { kind: 'all' as const, of: [{ kind: 'integer' as const }, { kind: 'sign' as const, sign: 'positive' as const }] };

function constructRect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const variant = pick(random, ['buildBoth', 'buildDiff', 'buildPerim'] as const);
    const a = vr('a');
    const b = vr('b');
    const areaIs = (S: number): OpenCondition => ({ left: bin('×', a, b), cmp: '=', right: lit(S) });
    const perimIs = (P: number): OpenCondition => ({ left: bin('+', bin('×', lit(2), a), bin('×', lit(2), b)), cmp: '=', right: lit(P) });
    const { u, u2 } = unitsOf(random);
    let w: number;
    let l: number;
    let conditions: OpenCondition[];
    let promptValues: Record<string, string | number>;
    if (variant === 'buildBoth') {
      w = ri(random, 2, 8);
      l = w + ri(random, 0, 7);
      conditions = [areaIs(w * l), perimIs(2 * (w + l))];
      promptValues = { S: w * l, P: 2 * (w + l), u, u2 };
    } else if (variant === 'buildDiff') {
      w = ri(random, 2, 8);
      const d = ri(random, 1, 5);
      l = w + d;
      conditions = [areaIs(w * l), { left: bin('-', b, a), cmp: '=', right: lit(d) }];
      promptValues = { S: w * l, d, u, u2 };
    } else {
      const P = 2 * ri(random, 6, 12);
      w = ri(random, 2, P / 2 - 3);
      l = P / 2 - w;
      if (w === l) throw new Error('a square does not satisfy a different from b');
      conditions = [perimIs(P), { left: a, cmp: '!=', right: b }];
      promptValues = { P, u };
    }
    const [short, long] = [Math.min(w, l), Math.max(w, l)];
    return make(ctx, 'constructRect', {
      promptKey: Q(variant),
      promptValues,
      response: { type: 'open', vars: ['a', 'b'], domains: [POSITIVE_WHOLE, POSITIVE_WHOLE], holds: true, conditions, style: 'auto', example: [rat(short), rat(long)] },
      explanationKey: X(variant),
      explanationValues: { a: short, b: long, ...promptValues },
      traps: [],
      answerText: `a = ${short}, b = ${long}`,
    });
  });
}

function existence(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pick(random, ['exists', 'none', 'onlyOne'] as const);
  const { u, u2 } = unitsOf(random);
  if (kind === 'onlyOne') {
    const w = ri(random, 2, 8);
    const l = w + ri(random, 1, 5);
    const givenArea = chance(random);
    const options: Option[] = (['determined', 'notEnough', 'none'] as const).map((id) => ({ id, labelKey: K(`rect.opt.${id}`), right: id === 'notEnough', why: id === 'none' ? K('trap.existNoneWrong') : K('trap.existDetermined') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'existence', {
      promptKey: Q(givenArea ? 'existArea' : 'existPerimeter'),
      promptValues: { value: givenArea ? w * l : 2 * (w + l), u, u2 },
      response: picked.response,
      explanationKey: X(givenArea ? 'existArea' : 'existPerimeter'),
      explanationValues: { value: givenArea ? w * l : 2 * (w + l), w, l, other: givenArea ? 2 * (w + l) : w * l, a2: givenArea ? 2 * (1 + w * l) : 0 },
      traps: picked.traps,
      answerText: 'notEnough',
    });
  }
  const exists = kind === 'exists';
  let S: number;
  let P: number;
  let sides: [number, number] | null = null;
  if (exists) {
    const w = ri(random, 2, 8);
    const l = w + ri(random, 0, 6);
    S = w * l;
    P = 2 * (w + l);
    sides = [w, l];
  } else {
    // The half-perimeter s must satisfy s*s >= 4*S for a rectangle to exist; choose one that does not.
    const s = ri(random, 5, 11);
    P = 2 * s;
    S = ri(random, Math.floor((s * s) / 4) + 1, Math.floor((s * s) / 4) + 8);
    if (s * s >= 4 * S) throw new Error('this pair has a rectangle');
  }
  const options: Option[] = (['determined', 'notEnough', 'none'] as const).map((id) => ({
    id,
    labelKey: K(`rect.opt.${id === 'determined' ? 'existsOne' : id === 'none' ? 'none' : 'notEnough2'}`),
    right: exists ? id === 'determined' : id === 'none',
    why: id === 'notEnough' ? K('trap.existNotEnoughBoth') : id === 'none' ? K('trap.existNoneWrongBoth') : K('trap.existSaidYes'),
  }));
  const picked = choiceOf(options, random);
  return make(ctx, 'existence', {
    promptKey: Q('existBoth'),
    promptValues: { S, P, u, u2 },
    response: picked.response,
    explanationKey: X(exists ? 'existBothYes' : 'existBothNo'),
    explanationValues: { S, P, half: P / 2, w: sides ? sides[0] : 0, l: sides ? sides[1] : 0, max: ((P / 2) * (P / 2)) / 4 },
    traps: picked.traps,
    answerText: exists ? 'determined' : 'none',
  });
}

function diagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const shape = compositeShape(random, pick(random, ['U', 'U', 'T', 'step'] as CompositeKind[]));
    const hidden = pickHidden(random, shape, 2);
    const edges = edgesOf(shape.pts);
    const ids = shape.pts.map((_, i) => 'ABCDEFGH'[i]);
    const box = 2 * (shape.width + shape.height);
    const labelled = edges.filter((_, i) => !hidden.includes(i)).reduce((sum, edge) => sum + edge.length, 0);
    const methods = { right: shape.perimeter, usedArea: shape.area, skippedNotch: box, leftOutSides: labelled } as const;
    const kind = pick(random, ['right', 'usedArea', 'skippedNotch', 'leftOutSides'] as const);
    const claim = methods[kind];
    // Exactly one of the four methods may produce the claimed number.
    const matching = (Object.keys(methods) as (keyof typeof methods)[]).filter((name) => methods[name] === claim);
    if (matching.length !== 1) throw new Error('the claim fits more than one method');
    const { u } = unitsOf(random);
    const { figure } = compositeFigure(random, shape, { hidden, measures: [perimeter('given', shape.perimeter, ids)] });
    const claims = (['right', 'usedArea', 'skippedNotch', 'leftOutSides'] as const).map((id) => ({ id, labelKey: K(`rect.opt.diag.${id}`), holds: id === kind, why: id === kind ? undefined : K('trap.diagnoseOther'), whyValues: { claim } }));
    const picked = claimChoice(claims, random);
    return make(ctx, 'diagnose', {
      promptKey: Q('diagnose'),
      promptValues: { claim, u },
      poly: figure,
      response: picked.response,
      explanationKey: X(`diag.${kind}`),
      explanationValues: { claim, perimeter: shape.perimeter, area: shape.area, box, labelled },
      traps: picked.traps,
      answerText: kind,
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  rectBoth,
  missingSide,
  squareBoth,
  unitsChoice,
  tileCount,
  lArea,
  compMissing,
  compPerimeter,
  unitConvert,
  changeDims,
  frame,
  reverseRect,
  sameDiff,
  cutout,
  algebraicDims,
  constructRect,
  existence,
  diagnose,
  ...rectCostBuilders(make),
};

export const rectUnit = defineAlgUnit({
  id: 'paRect',
  prefix: 'areaUnit.rect',
  unit: 'paRect',
  families: RECT_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const rectActivity = rectUnit.activity;
