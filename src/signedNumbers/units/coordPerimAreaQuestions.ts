/**
 * G7A-01, perimeter and area of axis-parallel shapes on the coordinate plane
 * (C35 to C43, C55). Side lengths come from coordinates (one coordinate
 * changes along a side), the perimeter is the sum of the outer sides (length
 * units) and the area is a count of unit squares (square units). Only
 * rectangles, squares and simple rectilinear shapes (an L-shape) appear; no
 * diagonal length and no general polygon area formula.
 */
import { add, eq, rat, sub } from '../rational';
import { display } from '../exprTree';
import { DIM_TIMES } from '../../i18n/mathOps';
import type { Random } from '../generatorKit';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { isPolygonProblem, pt, ptText, rectilinearProperties, type Pt } from '../plane/planeModel';
import { choiceOf, defineAlgUnit, type Option } from './algKit';
import { K, dedupeTraps, dot, makeFor, named, numeric, pick, planeFor, ri, riNot, type Ctx } from './planeKit';

const PREFIX = 'coordUnit.pa';
const make = makeFor('coordPerimArea');
const Q = (name: string): string => K(`pa.q.${name}`);
const X = (name: string): string => K(`pa.x.${name}`);
const TR = (name: string): string => K(`pa.trap.${name}`);

export const PERIM_AREA_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['sidesFromVertices', 'rectPerimeter', 'rectArea', 'squareBoth', 'rectPerimeter', 'rectArea'],
  intermediate: ['rectilinearPerimeter', 'lShapeArea', 'fourthVertex', 'compareShapes', 'moveVertex', 'unitsOf'],
  advanced: ['missingFromArea', 'constructRectangle', 'constructSquare', 'equalAreaDiffPerim', 'multiStep', 'contextGarden'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const PERIM_AREA_SKILLS: Record<string, string> = {
  sidesFromVertices: 'Side lengths of a rectangle from its vertices (C35)',
  rectPerimeter: 'Perimeter of a rectangle from coordinates (C36)',
  rectArea: 'Area of a rectangle from coordinates (C37)',
  squareBoth: 'Perimeter and area of a square (C36, C37)',
  rectilinearPerimeter: 'Perimeter of an L-shape: only the outer sides (C38)',
  lShapeArea: 'Area of an L-shape by splitting or subtracting (C38)',
  fourthVertex: 'The missing vertex of a rectangle (C39)',
  compareShapes: 'Compare the perimeters or areas of two rectangles (C41)',
  moveVertex: 'What happens to the area or perimeter when vertices move (C42)',
  unitsOf: 'Length units for the perimeter, square units for the area',
  missingFromArea: 'All positions of a vertex from the area (C39, C40)',
  constructRectangle: 'Build a rectangle with a given area and perimeter (several answers) (C40)',
  constructSquare: 'Build a square with a given area through a given vertex (C40)',
  equalAreaDiffPerim: 'Same area with different perimeter, same perimeter with different area (C41)',
  multiStep: 'A missing side from the perimeter or the area, then the other measure (C40)',
  contextGarden: 'Fence length and paving cost on a coordinate map (C43)',
};

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const listText = (vertices: Pt[]): string => vertices.map((p, i) => named(LETTERS[i], p)).join(', ');
const labelled = (vertices: Pt[]) => vertices.map((p, i) => dot(LETTERS[i], p));

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  v: Pt[];
}

/** An axis-parallel rectangle ABCD, counter-clockwise from the bottom left. */
function rect(x: number, y: number, w: number, h: number): Rect {
  return { x, y, w, h, v: [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)] };
}
const randomRect = (random: Random, wMax = 8, hMax = 6, origin: [number, number] = [0, 6]): Rect => {
  const w = ri(random, 2, wMax);
  const h = riNot(random, 1, hMax, []);
  return rect(ri(random, origin[0], origin[1]), ri(random, origin[0], origin[1]), w, h);
};

// --- basic -----------------------------------------------------------------------------------------------------------------

function sidesFromVertices(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random);
  const side = random() < 0.5 ? 'AB' : 'BC';
  const len = side === 'AB' ? r.w : r.h;
  const other = side === 'AB' ? r.h : r.w;
  return make(ctx, 'sidesFromVertices', {
    promptKey: Q('sides'),
    promptValues: { list: listText(r.v), side },
    plane: planeFor({ polygons: [{ vertices: r.v }], points: labelled(r.v) }, undefined, { grid: 'ticks', summary: 'rectangle' }),
    response: numeric(rat(len), 'auto'),
    explanationKey: X(side === 'AB' ? 'sidesAB' : 'sidesBC'),
    explanationValues: { len },
    traps: dedupeTraps([{ answer: String(other), messageKey: TR('otherSide') }, { answer: String(r.w * r.h), messageKey: TR('areaForSide') }], [String(len)]),
    answerText: String(len),
  });
}

function rectPerimeter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random);
  const perimeter = 2 * (r.w + r.h);
  const showFigure = random() < 0.5;
  return make(ctx, 'rectPerimeter', {
    promptKey: Q('perimeter'),
    promptValues: { list: listText(r.v) },
    ...(showFigure ? { plane: planeFor({ polygons: [{ vertices: r.v }], points: labelled(r.v) }, undefined, { grid: 'full', summary: 'rectangle' }) } : {}),
    response: numeric(rat(perimeter), 'auto'),
    explanationKey: X('perimeter'),
    explanationValues: { w: r.w, h: r.h, perimeter },
    steps: [display(`${r.w} + ${r.h} + ${r.w} + ${r.h} = ${perimeter}`)],
    traps: dedupeTraps(
      [
        { answer: String(r.w * r.h), messageKey: TR('areaForPerimeter') },
        { answer: String(r.w + r.h), messageKey: TR('halfPerimeter') },
      ],
      [String(perimeter)],
    ),
    answerText: String(perimeter),
  });
}

function rectArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random);
  const area = r.w * r.h;
  const showFigure = random() < 0.5;
  return make(ctx, 'rectArea', {
    promptKey: Q('area'),
    promptValues: { list: listText(r.v) },
    ...(showFigure ? { plane: planeFor({ polygons: [{ vertices: r.v, fill: true }], points: labelled(r.v) }, undefined, { grid: 'full', summary: 'rectangle' }) } : {}),
    response: numeric(rat(area), 'auto'),
    explanationKey: X('area'),
    explanationValues: { w: r.w, h: r.h, area },
    steps: [display(`${r.w} × ${r.h} = ${area}`)],
    traps: dedupeTraps(
      [
        { answer: String(2 * (r.w + r.h)), messageKey: TR('perimeterForArea') },
        { answer: String(r.w + r.h), messageKey: TR('addedSides') },
      ],
      [String(area)],
    ),
    answerText: String(area),
  });
}

function squareBoth(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = ri(random, 2, 7);
  const r = rect(ri(random, 0, 5), ri(random, 0, 5), s, s);
  const askArea = random() < 0.5;
  const answer = askArea ? s * s : 4 * s;
  const wrong = askArea ? 4 * s : s * s;
  return make(ctx, 'squareBoth', {
    promptKey: Q(askArea ? 'squareArea' : 'squarePerimeter'),
    promptValues: { list: listText(r.v) },
    plane: planeFor({ polygons: [{ vertices: r.v, fill: askArea }], points: labelled(r.v) }, undefined, { grid: 'ticks', summary: 'square' }),
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(askArea ? 'squareArea' : 'squarePerimeter'),
    explanationValues: { s, answer },
    traps: dedupeTraps(
      [
        { answer: String(wrong), messageKey: TR(askArea ? 'perimeterForArea' : 'areaForPerimeter') },
        { answer: String(2 * s), messageKey: TR('doubledSide') },
      ],
      [String(answer)],
    ),
    answerText: String(answer),
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

interface LShape {
  v: Pt[];
  W: number;
  H: number;
  w: number;
  h: number;
}

/** A rectangle W by H with a w by h corner cut away, at a random corner; vertices in order round the boundary. */
function lShape(random: Random): LShape {
  const W = ri(random, 4, 8);
  const H = ri(random, 4, 7);
  const w = ri(random, 1, W - 2);
  const h = ri(random, 1, H - 2);
  const x0 = ri(random, 0, 4);
  const y0 = ri(random, 0, 4);
  const flipX = random() < 0.5;
  const flipY = random() < 0.5;
  const base: [number, number][] = [[0, 0], [W, 0], [W, H - h], [W - w, H - h], [W - w, H], [0, H]];
  const v = base.map(([x, y]) => pt(x0 + (flipX ? W - x : x), y0 + (flipY ? H - y : y)));
  const props = rectilinearProperties(v);
  if (isPolygonProblem(props)) throw new Error(`bad L-shape: ${props}`);
  if (!eq(props.area, rat(W * H - w * h)) || !eq(props.perimeter, rat(2 * (W + H)))) throw new Error('L-shape measures disagree');
  return { v, W, H, w, h };
}

function rectilinearPerimeter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = lShape(random);
  const perimeter = 2 * (s.W + s.H);
  return make(ctx, 'rectilinearPerimeter', {
    promptKey: Q('lPerimeter'),
    promptValues: { list: listText(s.v) },
    plane: planeFor({ polygons: [{ vertices: s.v }], points: labelled(s.v) }, undefined, { summary: 'lShape' }),
    response: numeric(rat(perimeter), 'auto'),
    explanationKey: X('lPerimeter'),
    explanationValues: { W: s.W, H: s.H, perimeter },
    steps: [display(`2 × (${s.W} + ${s.H}) = ${perimeter}`)],
    traps: dedupeTraps(
      [
        { answer: String(perimeter - s.w - s.h), messageKey: TR('forgotNotch') },
        { answer: String(s.W * s.H - s.w * s.h), messageKey: TR('areaForPerimeter') },
        { answer: String(perimeter + 2 * (s.w + s.h)), messageKey: TR('innerEdges') },
      ],
      [String(perimeter)],
    ),
    answerText: String(perimeter),
  });
}

function lShapeArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = lShape(random);
  const area = s.W * s.H - s.w * s.h;
  return make(ctx, 'lShapeArea', {
    promptKey: Q('lArea'),
    promptValues: { list: listText(s.v) },
    plane: planeFor({ polygons: [{ vertices: s.v, fill: true }], points: labelled(s.v) }, undefined, { summary: 'lShape' }),
    response: numeric(rat(area), 'auto'),
    explanationKey: X('lArea'),
    explanationValues: { W: s.W, H: s.H, w: s.w, h: s.h, area },
    steps: [display(`${s.W} × ${s.H} − ${s.w} × ${s.h} = ${area}`)],
    traps: dedupeTraps(
      [
        { answer: String(s.W * s.H), messageKey: TR('boundingBox') },
        { answer: String(2 * (s.W + s.H)), messageKey: TR('perimeterForArea') },
      ],
      [String(area)],
    ),
    answerText: String(area),
  });
}

function fourthVertex(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random, 7, 6, [-3, 3]);
  // Start the order at a random corner so the missing one is not always D at the top left.
  const turn = ri(random, 0, 3);
  const order = [0, 1, 2, 3].map((i) => r.v[(i + turn) % 4]);
  const [first, second, third, missing] = order;
  return make(ctx, 'fourthVertex', {
    promptKey: Q('fourthVertex'),
    promptValues: { A: named('A', first), B: named('B', second), C: named('C', third) },
    plane: planeFor(
      { points: [dot('A', first), dot('B', second), dot('C', third)], segments: [{ from: first, to: second, tone: 'main' }, { from: second, to: third, tone: 'main' }] },
      { points: [dot('D', missing, { tone: 'accent' })], polygons: [{ vertices: order }] },
      { alsoFit: [missing], summary: 'threeVertices' },
    ),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [missing] }, example: [missing], tap: true },
    explanationKey: X('fourthVertex'),
    explanationValues: { D: named('D', missing) },
    traps: [],
    answerText: ptText(missing),
  });
}

function compareShapes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const metric = pick(random, ['area', 'perimeter'] as const);
  const dims = (): [number, number] => [ri(random, 2, 9), ri(random, 1, 7)];
  let first = dims();
  let second = dims();
  const tricky = random() < 0.6;
  if (tricky) {
    // Same area with a different perimeter, or the same perimeter with a different area.
    for (let attempt = 0; attempt < 200; attempt += 1) {
      first = dims();
      second = dims();
      const sameArea = first[0] * first[1] === second[0] * second[1];
      const samePerimeter = first[0] + first[1] === second[0] + second[1];
      if (first[0] === second[0] && first[1] === second[1]) continue;
      if (metric === 'area' ? sameArea !== samePerimeter && sameArea : samePerimeter && !sameArea) break;
    }
  }
  const measure = (d: [number, number]): number => (metric === 'area' ? d[0] * d[1] : 2 * (d[0] + d[1]));
  const m1 = measure(first);
  const m2 = measure(second);
  const verdict = m1 > m2 ? 'first' : m1 < m2 ? 'second' : 'equal';
  const r1 = rect(ri(random, -3, 2), ri(random, -3, 2), first[0], first[1]);
  const r2 = rect(ri(random, -3, 2), ri(random, -3, 2), second[0], second[1]);
  const corners = (r: Rect) => `${ptText(r.v[0])}, ${ptText(r.v[2])}`;
  const options: Option[] = (['first', 'second', 'equal'] as const).map((id) => ({ id, labelKey: K(`pa.compare.${id}`), right: id === verdict, why: id === verdict ? undefined : TR(`compare.${metric}.${id}`) }));
  const picked = choiceOf(options, random);
  return make(ctx, 'compareShapes', {
    promptKey: Q(metric === 'area' ? 'compareArea' : 'comparePerimeter'),
    promptValues: { R: corners(r1), S: corners(r2) },
    response: picked.response,
    explanationKey: X(metric === 'area' ? 'compareArea' : 'comparePerimeter'),
    explanationValues: { m1, m2, a1: `${first[0]} ${DIM_TIMES} ${first[1]}`, a2: `${second[0]} ${DIM_TIMES} ${second[1]}`, other1: metric === 'area' ? 2 * (first[0] + first[1]) : first[0] * first[1], other2: metric === 'area' ? 2 * (second[0] + second[1]) : second[0] * second[1] },
    traps: picked.traps,
    answerText: verdict,
  });
}

function moveVertex(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random, 6, 5, [-2, 3]);
  const k = ri(random, 1, 4);
  const askArea = random() < 0.5;
  const newH = r.h + k;
  const answer = askArea ? r.w * newH : 2 * (r.w + newH);
  const oldValue = askArea ? r.w * r.h : 2 * (r.w + r.h);
  const moved = rect(r.x, r.y, r.w, newH);
  return make(ctx, 'moveVertex', {
    promptKey: Q(askArea ? 'moveArea' : 'movePerimeter'),
    promptValues: { list: listText(r.v), k },
    plane: planeFor({ polygons: [{ vertices: r.v }], points: labelled(r.v) }, { polygons: [{ vertices: moved.v, tone: 'accent' }] }, { summary: 'rectangle' }),
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(askArea ? 'moveArea' : 'movePerimeter'),
    explanationValues: { w: r.w, h: newH, answer, old: oldValue },
    traps: dedupeTraps(
      [
        { answer: String(oldValue), messageKey: TR('unchanged') },
        { answer: String(oldValue + k), messageKey: TR('addedMove') },
      ],
      [String(answer)],
    ),
    answerText: String(answer),
  });
}

function unitsOf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const unit = pick(random, ['cm', 'm', 'km'] as const);
  const askArea = random() < 0.5;
  const r = randomRect(random, 6, 5, [0, 3]);
  const right = askArea ? `${unit}²` : unit;
  const options: Option[] = [unit, `${unit}²`, `${unit}³`].map((id) => ({
    id,
    right: id === right,
    why: id === right ? undefined : TR(`unit.${askArea ? 'area' : 'perimeter'}.${id === unit ? 'length' : id === `${unit}²` ? 'square' : 'cube'}`),
  }));
  const picked = choiceOf(options, random);
  return make(ctx, 'unitsOf', {
    promptKey: Q(askArea ? 'unitsArea' : 'unitsPerimeter'),
    promptValues: { unit, list: listText(r.v) },
    plane: planeFor({ polygons: [{ vertices: r.v, fill: askArea }], points: labelled(r.v) }, undefined, { grid: 'full', summary: 'rectangle' }),
    response: picked.response,
    explanationKey: X(askArea ? 'unitsArea' : 'unitsPerimeter'),
    explanationValues: { unit },
    traps: picked.traps,
    answerText: right,
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function missingFromArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const w = ri(random, 2, 7);
  const h = ri(random, 2, 6);
  const a = pt(ri(random, -4, 2), ri(random, -3, 3));
  const b = pt(add(a.x, rat(w)), a.y);
  const above = pt(b.x, add(b.y, rat(h)));
  const below = pt(b.x, sub(b.y, rat(h)));
  const area = w * h;
  return make(ctx, 'missingFromArea', {
    promptKey: Q('missingFromArea'),
    promptValues: { A: named('A', a), B: named('B', b), area },
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [{ from: a, to: b, tone: 'main' }] }, { points: [dot('C1', above, { tone: 'accent' }), dot('C2', below, { tone: 'accent' })] }, { alsoFit: [above, below], summary: 'missingFromArea' }),
    response: { type: 'points', mode: 'set', solutions: [above, below], example: [above, below] },
    explanationKey: X('missingFromArea'),
    explanationValues: { w, h, area, C1: ptText(above), C2: ptText(below) },
    steps: [display(`${area} ÷ ${w} = ${h}`)],
    traps: [],
    answerText: `${ptText(above)} ${ptText(below)}`,
  });
}

/** Factor pairs w < h with the sum and product both interesting: (w, h) up to 12. */
const PAIRS: [number, number][] = [[2, 5], [2, 6], [3, 4], [3, 5], [3, 6], [4, 5], [2, 8], [3, 7], [4, 6], [2, 9], [4, 8], [5, 6]];

function constructRectangle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const [w, h] = pick(random, PAIRS);
  const area = w * h;
  const perimeter = 2 * (w + h);
  const corner = pt(ri(random, -4, 2), ri(random, -4, 2));
  const example = rect(Number(corner.x.n), Number(corner.y.n), w, h).v;
  const variant = pick(random, ['both', 'through'] as const);
  const through = pt(ri(random, -3, 3), ri(random, -3, 3));
  const shape =
    variant === 'both'
      ? { kind: 'rectangle' as const, area: rat(area), perimeter: rat(perimeter) }
      : { kind: 'rectangle' as const, area: rat(area), perimeter: rat(perimeter), include: [through] };
  const exampleFinal = variant === 'both' ? example : rect(Number(through.x.n), Number(through.y.n), w, h).v;
  return make(ctx, 'constructRectangle', {
    promptKey: Q(variant === 'both' ? 'constructBoth' : 'constructThrough'),
    promptValues: { area, perimeter, P: ptText(through) },
    plane: planeFor({}, undefined, { alsoFit: [pt(-9, -9), pt(9, 9)], pad: 0, grid: 'full', summary: 'blank' }),
    response: { type: 'points', mode: 'list', count: 4, shape, example: exampleFinal },
    explanationKey: X(variant === 'both' ? 'constructBoth' : 'constructThrough'),
    explanationValues: { w, h, area, perimeter, V: listText(exampleFinal) },
    traps: [],
    answerText: listText(exampleFinal),
  });
}

function constructSquare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const s = ri(random, 2, 7);
  const a = pt(ri(random, -4, 3), ri(random, -4, 3));
  const example = rect(Number(a.x.n), Number(a.y.n), s, s).v;
  return make(ctx, 'constructSquare', {
    promptKey: Q('constructSquare'),
    promptValues: { area: s * s, A: named('A', a) },
    plane: planeFor({ points: [dot('A', a)] }, undefined, { alsoFit: [pt(-9, -9), pt(9, 9)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'list', count: 4, shape: { kind: 'rectangle', area: rat(s * s), square: true, include: [a] }, example },
    explanationKey: X('constructSquare'),
    explanationValues: { s, area: s * s, V: listText(example) },
    traps: [],
    answerText: listText(example),
  });
}

function equalAreaDiffPerim(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const want = pick(random, ['area', 'perimeter'] as const);
  const area = (d: [number, number]): number => d[0] * d[1];
  const perimeter = (d: [number, number]): number => 2 * (d[0] + d[1]);
  const same = want === 'area' ? area : perimeter;
  const other = want === 'area' ? perimeter : area;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const base: [number, number] = [ri(random, 2, 9), ri(random, 2, 9)];
    const pool: [number, number][] = [];
    for (let a = 1; a <= 12; a += 1) for (let b = 1; b <= 12; b += 1) pool.push([a, b]);
    const fits = (d: [number, number]): boolean => same(d) === same(base) && other(d) !== other(base);
    const good = pool.filter(fits);
    const bad = pool.filter((d) => !fits(d) && !(d[0] === base[0] && d[1] === base[1]));
    if (good.length === 0) continue;
    const right = pick(random, good);
    const wrong: [number, number][] = [];
    // Always include the look-alike: the other measure equal (a trap for mixing the two up).
    const lookAlike = bad.filter((d) => other(d) === other(base) && same(d) !== same(base));
    if (lookAlike.length > 0) wrong.push(pick(random, lookAlike));
    while (wrong.length < 3) {
      const candidate = pick(random, bad);
      if (!wrong.some((d) => d[0] === candidate[0] && d[1] === candidate[1])) wrong.push(candidate);
    }
    const all = [right, ...wrong];
    const labels = all.map((d) => {
      const r = rect(ri(random, -3, 2), ri(random, -3, 2), d[0], d[1]);
      return display(`${ptText(r.v[0])}, ${ptText(r.v[2])}`);
    });
    if (new Set(labels).size !== labels.length) continue;
    const baseRect = rect(ri(random, -3, 2), ri(random, -3, 2), base[0], base[1]);
    const options: Option[] = all.map((_, i) => ({ id: labels[i], right: i === 0, why: i === 0 ? undefined : TR(`pick.${want}`) }));
    const picked = choiceOf(options, random);
    return make(ctx, 'equalAreaDiffPerim', {
      promptKey: Q(want === 'area' ? 'sameAreaDiffPerimeter' : 'samePerimeterDiffArea'),
      promptValues: { R: `${ptText(baseRect.v[0])}, ${ptText(baseRect.v[2])}` },
      response: picked.response,
      explanationKey: X(want === 'area' ? 'sameAreaDiffPerimeter' : 'samePerimeterDiffArea'),
      explanationValues: { sameValue: same(base), otherValue: other(base), right: `${right[0]} ${DIM_TIMES} ${right[1]}`, rightSame: same(right), rightOther: other(right) },
      traps: picked.traps,
      answerText: labels[0],
    });
  }
  throw new Error('no comparison set found');
}

function multiStep(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const w = ri(random, 2, 8);
  const h = riNot(random, 2, 9, [w]);
  const a = pt(ri(random, -4, 2), ri(random, -3, 3));
  const b = pt(add(a.x, rat(w)), a.y);
  const given = pick(random, ['perimeter', 'area'] as const);
  const perimeter = 2 * (w + h);
  const area = w * h;
  const asked = given === 'perimeter' ? 'area' : 'perimeter';
  const answer = given === 'perimeter' ? area : perimeter;
  const givenValue = given === 'perimeter' ? perimeter : area;
  return make(ctx, 'multiStep', {
    promptKey: Q(given === 'perimeter' ? 'stepsPerimeterGiven' : 'stepsAreaGiven'),
    promptValues: { A: named('A', a), B: named('B', b), given: givenValue },
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(given === 'perimeter' ? 'stepsPerimeterGiven' : 'stepsAreaGiven'),
    explanationValues: { w, h, given: givenValue, answer, half: perimeter / 2 },
    steps:
      given === 'perimeter'
        ? [display(`${perimeter} ÷ 2 = ${perimeter / 2}`), display(`${perimeter / 2} − ${w} = ${h}`), display(`${w} × ${h} = ${area}`)]
        : [display(`${area} ÷ ${w} = ${h}`), display(`2 × (${w} + ${h}) = ${perimeter}`)],
    traps: dedupeTraps(
      [
        { answer: String(givenValue), messageKey: TR('repeatedGiven') },
        ...(given === 'perimeter' ? [{ answer: String(w * (perimeter - w)), messageKey: TR('forgotHalf') }] : [{ answer: String(2 * w + 2 * area), messageKey: TR('unitSideMixed') }]),
        { answer: String(asked === 'area' ? perimeter : area), messageKey: TR(asked === 'area' ? 'perimeterForArea' : 'areaForPerimeter') },
      ],
      [String(answer)],
    ),
    answerText: String(answer),
  });
}

function contextGarden(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRect(random, 8, 6, [-3, 2]);
  const price = ri(random, 2, 9);
  const fence = random() < 0.5;
  const measure = fence ? 2 * (r.w + r.h) : r.w * r.h;
  const cost = measure * price;
  return make(ctx, 'contextGarden', {
    promptKey: Q(fence ? 'gardenFence' : 'gardenPaving'),
    promptValues: { list: listText(r.v), price },
    plane: planeFor({ polygons: [{ vertices: r.v, fill: !fence }], points: labelled(r.v) }, undefined, { grid: 'full', summary: 'garden' }),
    response: numeric(rat(cost), 'auto'),
    explanationKey: X(fence ? 'gardenFence' : 'gardenPaving'),
    explanationValues: { w: r.w, h: r.h, measure, price, cost },
    steps: [display(`${measure} × ${price} = ${cost}`)],
    traps: dedupeTraps(
      [
        { answer: String((fence ? r.w * r.h : 2 * (r.w + r.h)) * price), messageKey: TR(fence ? 'areaForPerimeter' : 'perimeterForArea') },
        { answer: String(measure), messageKey: TR('forgotPrice') },
      ],
      [String(cost)],
    ),
    answerText: String(cost),
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  sidesFromVertices,
  rectPerimeter,
  rectArea,
  squareBoth,
  rectilinearPerimeter,
  lShapeArea,
  fourthVertex,
  compareShapes,
  moveVertex,
  unitsOf,
  missingFromArea,
  constructRectangle,
  constructSquare,
  equalAreaDiffPerim,
  multiStep,
  contextGarden,
};

export const perimAreaUnit = defineAlgUnit({
  id: 'coordPerimArea',
  prefix: PREFIX,
  unit: 'coordPerimArea',
  families: PERIM_AREA_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const perimAreaActivity = perimAreaUnit.activity;
