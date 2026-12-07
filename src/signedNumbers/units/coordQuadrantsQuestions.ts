/**
 * G7A-01, the four quadrants (C44 to C58). The signs of the two coordinates
 * decide the quadrant; a point on an axis (the origin included) belongs to no
 * quadrant. Lengths, perimeters and areas keep working across the axes because
 * they only use differences of coordinates, never the signs themselves.
 */
import { abs, add, eq, rat, sign, sub, type Rational } from '../rational';
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { boundsOf, pt, ptText, quadrantOf, quadrantsOverlapped, rectilinearProperties, isPolygonProblem, swapPt, type PointRule, type Pt } from '../plane/planeModel';
import { par } from './mulDivKit';
import { choiceOf, defineAlgUnit, type Option } from './algKit';
import { K, dedupeTraps, dot, fmt, makeFor, multiOf, named, numeric, pick, planeFor, ri, riNot, shuffle, type Ctx, type MultiOption } from './planeKit';

const PREFIX = 'coordUnit.quad';
const make = makeFor('coordQuadrants');
const Q = (name: string): string => K(`quad.q.${name}`);
const X = (name: string): string => K(`quad.x.${name}`);
const TR = (name: string): string => K(`quad.trap.${name}`);

export const QUADRANT_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['quadrantFromSigns', 'quadrantFromPlot', 'signsFromQuadrant', 'readNegative', 'plotNegative', 'quadrantFromSigns'],
  intermediate: ['classifyPoints', 'pickInQuadrant', 'lengthNegative', 'lengthCross', 'quadrantOfSignChange', 'readNegative'],
  advanced: ['completeAcross', 'spanPerimArea', 'reverseDistance', 'shapeQuadrants', 'multiConstraint', 'reverseCross'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const QUADRANT_SKILLS: Record<string, string> = {
  quadrantFromSigns: 'The quadrant from the signs of the coordinates; axes belong to no quadrant (C47, C49)',
  quadrantFromPlot: 'Name the quadrant of a plotted point (C45, C46)',
  signsFromQuadrant: 'The signs of the coordinates of a point in a quadrant (C45, C47)',
  readNegative: 'Read the coordinates of a point with negative values, also on scaled axes (C44, C10)',
  plotNegative: 'Place a point with negative coordinates (C44)',
  classifyPoints: 'Choose all the points that lie in one quadrant (C50)',
  pickInQuadrant: 'Build any point in a given quadrant (C48)',
  lengthNegative: 'Lengths and distances to the axes with negative coordinates (C52, C56)',
  lengthCross: 'A segment crossing an axis: the two parts and the whole (C53)',
  quadrantOfSignChange: 'What happens to the quadrant when a sign changes (C47)',
  completeAcross: 'The fourth vertex of a rectangle spread over several quadrants (C54)',
  spanPerimArea: 'Perimeter and area of a rectangle across the axes (C55)',
  reverseDistance: 'All points with given distances to the two axes (C56, C58)',
  shapeQuadrants: 'Which quadrants a rectangle occupies: the inside, not only the vertices (C57)',
  multiConstraint: 'Check several statements about one rectangle (C58)',
  reverseCross: 'An endpoint across an axis from a start, a length and a direction (C33, C53)',
};

const QUADRANT_IDS = ['q1', 'q2', 'q3', 'q4'] as const;
const quadId = (q: number): string => (q === 0 ? 'none' : `q${q}`);
const nonZero = (random: () => number, limit: number): number => {
  const v = ri(random, 1, limit);
  return random() < 0.5 ? -v : v;
};
/** A point strictly inside quadrant q with coordinates of size 1..limit. */
const inQuadrant = (random: () => number, q: 1 | 2 | 3 | 4, limit = 7): Pt => {
  const sx = q === 1 || q === 4 ? 1 : -1;
  const sy = q === 1 || q === 2 ? 1 : -1;
  return pt(sx * ri(random, 1, limit), sy * ri(random, 1, limit));
};

function quadrantChoice(p: Pt, random: () => number, includeNone = true) {
  const truth = quadrantOf(p);
  const swapped = quadrantOf(swapPt(p));
  const ids = [...QUADRANT_IDS, ...(includeNone ? (['none'] as const) : [])];
  const options: Option[] = ids.map((id) => {
    const right = id === quadId(truth);
    let why: string | undefined;
    if (!right) {
      if (id === 'none') why = TR('notOnAxis');
      else if (truth === 0) why = TR('axisHasNoQuadrant');
      else if (id === quadId(swapped) && swapped !== truth) why = TR('swappedSigns');
      else if (id === `q${((truth + 1) % 4) + 1}` || id === `q${truth === 1 ? 4 : truth - 1}`) why = TR('numbering');
      else why = TR('wrongQuadrant');
    }
    return { id, labelKey: K(`quad.opt.${id}`), right, why };
  });
  return choiceOf(options, random);
}

// --- basic -------------------------------------------------------------------------------------------------------------------

function quadrantFromSigns(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const onAxis = random() < 0.3;
  let p: Pt;
  if (onAxis) {
    const v = nonZero(random, 8);
    p = pick(random, ['x', 'y', 'origin'] as const) === 'x' ? pt(v, 0) : random() < 0.2 ? pt(0, 0) : pt(0, v);
  } else p = pt(nonZero(random, 9), nonZero(random, 9));
  const picked = quadrantChoice(p, random);
  const q = quadrantOf(p);
  return make(ctx, 'quadrantFromSigns', {
    promptKey: Q('fromSigns'),
    promptValues: { P: ptText(p) },
    response: picked.response,
    explanationKey: X(q === 0 ? 'axisPoint' : `quadrant${q}`),
    explanationValues: { P: ptText(p) },
    traps: picked.traps,
    answerText: quadId(q),
  });
}

function quadrantFromPlot(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const p = random() < 0.2 ? pt(pick(random, [0, ri(random, -5, 5)]), ri(random, -5, 5)) : pt(nonZero(random, 6), nonZero(random, 6));
  const picked = quadrantChoice(p, random);
  const q = quadrantOf(p);
  return make(ctx, 'quadrantFromPlot', {
    promptKey: Q('fromPlot'),
    plane: planeFor({ points: [dot('P', p)] }, undefined, { alsoFit: [pt(-6, -6), pt(6, 6)], summary: 'quadrantPlot' }),
    response: picked.response,
    explanationKey: X(q === 0 ? 'axisPoint' : `quadrant${q}`),
    explanationValues: { P: ptText(p) },
    traps: picked.traps,
    answerText: quadId(q),
  });
}

const SIGN_LABEL: Record<string, string> = { pp: '(+, +)', mp: '(−, +)', mm: '(−, −)', pm: '(+, −)' };
const SIGNS_OF: Record<number, string> = { 1: 'pp', 2: 'mp', 3: 'mm', 4: 'pm' };

function signsFromQuadrant(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
  const right = SIGNS_OF[q];
  const options: Option[] = Object.entries(SIGN_LABEL).map(([id, label]) => ({
    id: label,
    right: id === right,
    why: id === right ? undefined : id === `${right[1]}${right[0]}` ? TR('swappedSigns') : TR('wrongSigns'),
  }));
  const picked = choiceOf(options, random);
  return make(ctx, 'signsFromQuadrant', {
    promptKey: Q('signsFromQuadrant'),
    promptValues: { q: ['', 'I', 'II', 'III', 'IV'][q] },
    response: picked.response,
    explanationKey: X(`quadrant${q}`),
    explanationValues: { P: ptText(inQuadrant(random, q, 5)) },
    traps: picked.traps,
    answerText: SIGN_LABEL[right],
  });
}

function readNegative(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const step = difficulty === 'basic' ? 1 : pick(random, [1, 2, 5]);
  const p = pt(step * (random() < 0.2 ? 0 : nonZero(random, 5)), step * nonZero(random, 5));
  return make(ctx, 'readNegative', {
    promptKey: Q('readNegative'),
    plane: planeFor({ points: [dot('P', p)] }, undefined, { step, alsoFit: [pt(-5 * step, -5 * step), pt(5 * step, 5 * step)], grid: random() < 0.7 ? 'full' : 'ticks', summary: 'readPoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p] },
    explanationKey: X('readNegative'),
    explanationValues: { P: ptText(p), step },
    traps: [],
    answerText: ptText(p),
  });
}

function plotNegative(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const p = pt(nonZero(random, 6), nonZero(random, 6));
  return make(ctx, 'plotNegative', {
    promptKey: Q('plotNegative'),
    promptValues: { P: ptText(p) },
    plane: planeFor({}, { points: [dot('P', p, { tone: 'accent' })] }, { alsoFit: [pt(-6, -6), pt(6, 6)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p], tap: true },
    explanationKey: X('plotNegative'),
    explanationValues: { P: ptText(p) },
    traps: [],
    answerText: ptText(p),
  });
}

// --- intermediate ----------------------------------------------------------------------------------------------------------

function classifyPoints(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
  const names = ['A', 'B', 'C', 'D', 'E'];
  const rightCount = ri(random, 1, 3);
  const points: Pt[] = [];
  const add1 = (p: Pt): void => {
    if (!points.some((o) => eq(o.x, p.x) && eq(o.y, p.y))) points.push(p);
  };
  while (points.length < rightCount) add1(inQuadrant(random, q, 8));
  const otherQuadrants = QUADRANT_IDS.map((_, i) => (i + 1) as 1 | 2 | 3 | 4).filter((o) => o !== q);
  // One look-alike (signs swapped or one coordinate zero) and the rest in other quadrants.
  const swapped = swapPt(points[0]);
  if (quadrantOf(swapped) !== q) add1(swapped);
  while (points.length < 5) add1(random() < 0.3 ? pt(0, nonZero(random, 8)) : inQuadrant(random, pick(random, otherQuadrants), 8));
  const labelled = points.slice(0, 5).map((p, i) => ({ id: names[i], p }));
  const options: MultiOption[] = labelled.map(({ id, p }) => ({ id, label: display(named(id, p)), right: quadrantOf(p) === q }));
  const { response, answerText } = multiOf(options, random);
  return make(ctx, 'classifyPoints', {
    promptKey: Q('classify'),
    promptValues: { q: ['', 'I', 'II', 'III', 'IV'][q] },
    response,
    explanationKey: X('classify'),
    explanationValues: { q: ['', 'I', 'II', 'III', 'IV'][q], signs: SIGN_LABEL[SIGNS_OF[q]] },
    traps: [],
    answerText,
  });
}

function pickInQuadrant(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
  const withY = random() < 0.5;
  const example = inQuadrant(random, q, 6);
  const rule: PointRule = withY ? { kind: 'all', of: [{ kind: 'quadrant', quadrant: q }, { kind: 'yEquals', value: example.y }] } : { kind: 'quadrant', quadrant: q };
  return make(ctx, 'pickInQuadrant', {
    promptKey: Q(withY ? 'pickWithY' : 'pick'),
    promptValues: { q: ['', 'I', 'II', 'III', 'IV'][q], y: fmt(example.y) },
    plane: planeFor({}, { points: [dot('P', example, { tone: 'accent' })] }, { alsoFit: [pt(-7, -7), pt(7, 7)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'one', rule, example: [example], tap: true },
    explanationKey: X(withY ? 'pickWithY' : 'pick'),
    explanationValues: { q: ['', 'I', 'II', 'III', 'IV'][q], P: ptText(example) },
    traps: [],
    answerText: ptText(example),
  });
}

function lengthNegative(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pick(random, ['segment', 'segment', 'axisDistance'] as const);
  if (variant === 'segment') {
    const vertical = random() < 0.5;
    const a = -ri(random, 1, 5);
    const b = -ri(random, 6, 12);
    const f = nonZero(random, 8);
    const ends: [Pt, Pt] = vertical ? [pt(f, a), pt(f, b)] : [pt(a, f), pt(b, f)];
    const len = Math.abs(b - a);
    return make(ctx, 'lengthNegative', {
      promptKey: Q('lengthNegative'),
      promptValues: { A: named('A', ends[0]), B: named('B', ends[1]) },
      response: numeric(rat(len), 'auto'),
      explanationKey: X('lengthNegative'),
      explanationValues: { len },
      steps: [display(`|${par(rat(b))} − ${par(rat(a))}| = ${len}`)],
      traps: dedupeTraps([{ answer: String(a + b), messageKey: TR('sumOfNegatives') }, { answer: String(b - a), messageKey: TR('negativeLength') }, { answer: String(Math.abs(Math.abs(a) - Math.abs(b))), messageKey: TR('sameSideMagnitudes') }], [String(len)]),
      answerText: String(len),
    });
  }
  const p = pt(nonZero(random, 9), nonZero(random, 9));
  const toYAxis = random() < 0.5;
  const len = Math.abs(Number(toYAxis ? p.x.n : p.y.n));
  const other = Math.abs(Number(toYAxis ? p.y.n : p.x.n));
  return make(ctx, 'lengthNegative', {
    promptKey: Q(toYAxis ? 'distanceToYAxis' : 'distanceToXAxis'),
    promptValues: { P: named('P', p) },
    plane: planeFor({ points: [dot('P', p)] }, { segments: [{ from: p, to: toYAxis ? pt(0, p.y) : pt(p.x, 0), tone: 'accent', dimension: true }] }, { alsoFit: [pt(-9, -9), pt(9, 9)], summary: 'axisDistance' }),
    response: numeric(rat(len), 'auto'),
    explanationKey: X(toYAxis ? 'distanceToYAxis' : 'distanceToXAxis'),
    explanationValues: { len },
    traps: dedupeTraps([{ answer: String(other), messageKey: TR('otherCoordinate') }, { answer: String(toYAxis ? p.x.n : p.y.n), messageKey: TR('negativeLength') }], [String(len)]),
    answerText: String(len),
  });
}

function lengthCross(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const vertical = random() < 0.5;
  const neg = ri(random, 1, 7);
  const posV = ri(random, 1, 7);
  const f = nonZero(random, 6);
  const [a, b] = vertical ? [pt(f, -neg), pt(f, posV)] : [pt(-neg, f), pt(posV, f)];
  const askPart = random() < 0.5;
  const sideNeg = random() < 0.5;
  const answer = askPart ? (sideNeg ? neg : posV) : neg + posV;
  const wrong = askPart ? neg + posV : sideNeg ? posV : neg;
  const axis = vertical ? 'x' : 'y';
  const sideKey = vertical ? (sideNeg ? 'below' : 'above') : sideNeg ? 'left' : 'right';
  return make(ctx, 'lengthCross', {
    promptKey: Q(askPart ? `crossPart.${axis}.${sideKey}` : `crossTotal.${axis}`),
    promptValues: { A: named('A', a), B: named('B', b) },
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [{ from: a, to: b, tone: 'main' }] }, undefined, { summary: 'crossing' }),
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(askPart ? 'crossPart' : 'crossTotal'),
    explanationValues: { neg, pos: posV, total: neg + posV },
    steps: askPart ? [display(`|${sideNeg ? par(rat(-neg)) : posV} − 0| = ${answer}`)] : [display(`${neg} + ${posV} = ${neg + posV}`), display(`|${posV} − ${par(rat(-neg))}| = ${neg + posV}`)],
    traps: dedupeTraps([{ answer: String(wrong), messageKey: TR(askPart ? 'wholeForPart' : 'partForWhole') }, { answer: String(Math.abs(neg - posV)), messageKey: TR('subtractedAcross') }], [String(answer)]),
    answerText: String(answer),
  });
}

function quadrantOfSignChange(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
  const change = pick(random, ['negateX', 'negateY', 'negateBoth'] as const);
  const p = inQuadrant(random, q, 1);
  const moved = pt(change === 'negateY' ? p.x : rat(-p.x.n), change === 'negateX' ? p.y : rat(-p.y.n));
  const result = quadrantOf(moved);
  const options: Option[] = QUADRANT_IDS.map((id) => ({ id, labelKey: K(`quad.opt.${id}`), right: id === quadId(result), why: id === quadId(result) ? undefined : TR('wrongQuadrant') }));
  const picked = choiceOf(options, random);
  const sample = inQuadrant(random, q, 6);
  const movedSample = pt(change === 'negateY' ? sample.x : rat(-sample.x.n), change === 'negateX' ? sample.y : rat(-sample.y.n));
  return make(ctx, 'quadrantOfSignChange', {
    promptKey: Q(`signChange.${change}`),
    promptValues: { q: ['', 'I', 'II', 'III', 'IV'][q] },
    response: picked.response,
    explanationKey: X('signChange'),
    explanationValues: { from: ptText(sample), to: ptText(movedSample), result: ['', 'I', 'II', 'III', 'IV'][result] },
    traps: picked.traps,
    answerText: quadId(result),
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------------

/** A rectangle that spreads over several quadrants: x from -a to c, y from -d to b. */
function acrossRect(random: () => number): { x1: number; x2: number; y1: number; y2: number; v: Pt[] } {
  const x1 = -ri(random, 1, 6);
  const x2 = ri(random, 1, 6);
  const y1 = -ri(random, 1, 5);
  const y2 = ri(random, 1, 5);
  return { x1, x2, y1, y2, v: [pt(x1, y2), pt(x2, y2), pt(x2, y1), pt(x1, y1)] };
}

function completeAcross(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = acrossRect(random);
  const turn = ri(random, 0, 3);
  const order = [0, 1, 2, 3].map((i) => r.v[(i + turn) % 4]);
  const [a, b, c, d] = order;
  return make(ctx, 'completeAcross', {
    promptKey: Q('completeAcross'),
    promptValues: { A: named('A', a), B: named('B', b), C: named('C', c) },
    plane: planeFor({ points: [dot('A', a), dot('B', b), dot('C', c)], segments: [{ from: a, to: b, tone: 'main' }, { from: b, to: c, tone: 'main' }] }, { points: [dot('D', d, { tone: 'accent' })], polygons: [{ vertices: order }] }, { alsoFit: [d], summary: 'threeVertices' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [d] }, example: [d], tap: true },
    explanationKey: X('completeAcross'),
    explanationValues: { D: ptText(d) },
    traps: [],
    answerText: ptText(d),
  });
}

function spanPerimArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = acrossRect(random);
  const w = r.x2 - r.x1;
  const h = r.y2 - r.y1;
  const askArea = random() < 0.5;
  const answer = askArea ? w * h : 2 * (w + h);
  const wMag = Math.abs(Math.abs(r.x2) - Math.abs(r.x1));
  const hMag = Math.abs(Math.abs(r.y2) - Math.abs(r.y1));
  const slip = askArea ? wMag * hMag : 2 * (wMag + hMag);
  const names = r.v.map((p, i) => named('ABCD'[i], p)).join(', ');
  return make(ctx, 'spanPerimArea', {
    promptKey: Q(askArea ? 'spanArea' : 'spanPerimeter'),
    promptValues: { list: names },
    plane: planeFor({ polygons: [{ vertices: r.v, fill: askArea }], points: r.v.map((p, i) => dot('ABCD'[i], p)) }, undefined, { summary: 'spanRect' }),
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(askArea ? 'spanArea' : 'spanPerimeter'),
    explanationValues: { w, h, answer },
    steps: [display(`${r.x2} − ${par(rat(r.x1))} = ${w}`), display(`${r.y2} − ${par(rat(r.y1))} = ${h}`), askArea ? display(`${w} × ${h} = ${answer}`) : display(`2 × (${w} + ${h}) = ${answer}`)],
    traps: dedupeTraps(
      [
        { answer: String(slip), messageKey: TR('subtractedMagnitudes') },
        { answer: String(askArea ? 2 * (w + h) : w * h), messageKey: TR(askArea ? 'perimeterForArea' : 'areaForPerimeter') },
      ],
      [String(answer)],
    ),
    answerText: String(answer),
  });
}

function reverseDistance(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const px = ri(random, 1, 6);
  const py = riNot(random, 1, 6, []);
  const variant = pick(random, ['all', 'all', 'quadrant'] as const);
  const all = [pt(px, py), pt(-px, py), pt(-px, -py), pt(px, -py)];
  if (variant === 'all') {
    return make(ctx, 'reverseDistance', {
      promptKey: Q('distancesAll'),
      promptValues: { px, py },
      plane: planeFor({}, { points: all.map((p, i) => dot(`P${i + 1}`, p, { tone: 'accent' })) }, { alsoFit: [pt(-7, -7), pt(7, 7)], pad: 0, summary: 'blank' }),
      response: { type: 'points', mode: 'set', solutions: all, example: all },
      explanationKey: X('distancesAll'),
      explanationValues: { px, py, list: all.map(ptText).join('  ') },
      traps: [],
      answerText: all.map(ptText).join(' '),
    });
  }
  const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
  const target = all.find((p) => quadrantOf(p) === q)!;
  return make(ctx, 'reverseDistance', {
    promptKey: Q('distancesQuadrant'),
    promptValues: { px, py, q: ['', 'I', 'II', 'III', 'IV'][q] },
    plane: planeFor({}, { points: [dot('P', target, { tone: 'accent' })] }, { alsoFit: [pt(-7, -7), pt(7, 7)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [target] }, example: [target], tap: true },
    explanationKey: X('distancesQuadrant'),
    explanationValues: { px, py, q: ['', 'I', 'II', 'III', 'IV'][q], P: ptText(target) },
    traps: [],
    answerText: ptText(target),
  });
}

type Kind = 'one' | 'two' | 'four' | 'touching';

function shapeQuadrants(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind: Kind = pick(random, ['one', 'two', 'four', 'touching'] as const);
  let x1: number;
  let x2: number;
  let y1: number;
  let y2: number;
  switch (kind) {
    case 'one': {
      const q = ri(random, 1, 4) as 1 | 2 | 3 | 4;
      const sx = q === 1 || q === 4 ? 1 : -1;
      const sy = q === 1 || q === 2 ? 1 : -1;
      const [xa, xb] = [ri(random, 1, 3), ri(random, 5, 8)];
      const [ya, yb] = [ri(random, 1, 3), ri(random, 4, 7)];
      [x1, x2] = sx > 0 ? [xa, xb] : [-xb, -xa];
      [y1, y2] = sy > 0 ? [ya, yb] : [-yb, -ya];
      break;
    }
    case 'two': {
      const crossX = random() < 0.5;
      if (crossX) {
        x1 = -ri(random, 1, 5);
        x2 = ri(random, 1, 5);
        [y1, y2] = random() < 0.5 ? [ri(random, 1, 3), ri(random, 4, 7)] : [-ri(random, 4, 7), -ri(random, 1, 3)];
      } else {
        y1 = -ri(random, 1, 5);
        y2 = ri(random, 1, 5);
        [x1, x2] = random() < 0.5 ? [ri(random, 1, 3), ri(random, 4, 7)] : [-ri(random, 4, 7), -ri(random, 1, 3)];
      }
      break;
    }
    case 'four':
      x1 = -ri(random, 1, 6);
      x2 = ri(random, 1, 6);
      y1 = -ri(random, 1, 5);
      y2 = ri(random, 1, 5);
      break;
    default: {
      // A side lies on an axis: those vertices are on the axis, and the inside stays on one side of it.
      const onY = random() < 0.5;
      const sign = random() < 0.5 ? 1 : -1;
      if (onY) {
        [x1, x2] = sign > 0 ? [0, ri(random, 2, 6)] : [-ri(random, 2, 6), 0];
        [y1, y2] = [-ri(random, 1, 5), ri(random, 1, 5)];
      } else {
        [y1, y2] = sign > 0 ? [0, ri(random, 2, 5)] : [-ri(random, 2, 5), 0];
        [x1, x2] = [-ri(random, 1, 6), ri(random, 1, 6)];
      }
    }
  }
  const v = [pt(x1, y1), pt(x2, y1), pt(x2, y2), pt(x1, y2)];
  const props = rectilinearProperties(v);
  if (isPolygonProblem(props)) throw new Error(`bad rectangle: ${props}`);
  const overlapped = quadrantsOverlapped(boundsOf(v));
  const options: MultiOption[] = [
    ...QUADRANT_IDS.map((id, i) => ({ id, labelKey: K(`quad.opt.${id}`), right: overlapped.includes((i + 1) as 1 | 2 | 3 | 4) })),
    { id: 'axesOnly', labelKey: K('quad.opt.axesOnly'), right: false },
  ];
  const { response, answerText } = multiOf(options, random);
  const vertexQuadrants = [...new Set(v.map((p) => quadrantOf(p)).filter((q) => q !== 0))];
  return make(ctx, 'shapeQuadrants', {
    promptKey: Q('shapeQuadrants'),
    promptValues: { list: v.map((p, i) => named('ABCD'[i], p)).join(', ') },
    plane: planeFor({ polygons: [{ vertices: v, fill: true }], points: v.map((p, i) => dot('ABCD'[i], p)) }, undefined, { alsoFit: [pt(-7, -6), pt(7, 6)], summary: 'spanRect' }),
    response,
    explanationKey: X(vertexQuadrants.length < overlapped.length ? 'shapeQuadrantsInside' : 'shapeQuadrants'),
    explanationValues: { list: overlapped.map((q) => ['', 'I', 'II', 'III', 'IV'][q]).join(', '), count: overlapped.length },
    traps: [],
    answerText,
  });
}

function multiConstraint(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = acrossRect(random);
  const turn = ri(random, 0, 3);
  const order = [0, 1, 2, 3].map((i) => r.v[(i + turn) % 4]);
  const [a, b, c, d] = order;
  const props = rectilinearProperties(order);
  if (isPolygonProblem(props)) throw new Error('bad rectangle');
  const w = r.x2 - r.x1;
  const h = r.y2 - r.y1;
  const perimeter = 2 * (w + h);
  const area = w * h;
  const bounds = boundsOf(order);
  const overlapped = quadrantsOverlapped(bounds);
  const wrongD = pt(d.y, d.x);
  type Stmt = { id: string; key: string; values: Record<string, string | number>; right: boolean };
  const pool: Stmt[] = [
    { id: 'dRight', key: 'dIs', values: { D: ptText(d) }, right: true },
    { id: 'dSwapped', key: 'dIs', values: { D: ptText(wrongD) }, right: eq(wrongD.x, d.x) && eq(wrongD.y, d.y) },
    { id: 'perimRight', key: 'perimeterIs', values: { n: perimeter }, right: true },
    { id: 'perimWrong', key: 'perimeterIs', values: { n: area }, right: area === perimeter },
    { id: 'areaRight', key: 'areaIs', values: { n: area }, right: true },
    { id: 'areaWrong', key: 'areaIs', values: { n: perimeter }, right: area === perimeter },
    { id: 'originInside', key: 'originInside', values: {}, right: sign(bounds.x1) < 0 && sign(bounds.x2) > 0 && sign(bounds.y1) < 0 && sign(bounds.y2) > 0 },
    { id: 'allFour', key: 'occupiesAll', values: {}, right: overlapped.length === 4 },
    { id: 'inQ3', key: 'dInQuadrant', values: { q: 'III', D: 'D' }, right: quadrantOf(d) === 3 },
    { id: 'inQ1', key: 'dInQuadrant', values: { q: 'I', D: 'D' }, right: quadrantOf(d) === 1 },
    { id: 'abHorizontal', key: 'abHorizontal', values: {}, right: eq(a.y, b.y) },
  ];
  const rights = pool.filter((s) => s.right);
  const wrongs = pool.filter((s) => !s.right);
  const rightCount = ri(random, 2, 3);
  const chosen = [...shuffle(rights, random).slice(0, rightCount), ...shuffle(wrongs, random).slice(0, 3)].slice(0, 5);
  const { response, answerText } = multiOf(chosen.map((s) => ({ id: s.id, labelKey: K(`quad.stmt.${s.key}`), labelValues: s.values, right: s.right })), random);
  return make(ctx, 'multiConstraint', {
    promptKey: Q('multiConstraint'),
    promptValues: { A: named('A', a), B: named('B', b), C: named('C', c) },
    plane: planeFor({ points: [dot('A', a), dot('B', b), dot('C', c)], segments: [{ from: a, to: b, tone: 'main' }, { from: b, to: c, tone: 'main' }] }, { points: [dot('D', d, { tone: 'accent' })], polygons: [{ vertices: order }] }, { alsoFit: [d], summary: 'threeVertices' }),
    response,
    explanationKey: X('multiConstraint'),
    explanationValues: { D: ptText(d), w, h, perimeter, area },
    traps: [],
    answerText,
  });
}

function reverseCross(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const dir = pick(random, ['right', 'left', 'up', 'down'] as const);
  const len = ri(random, 4, 9);
  const horizontal = dir === 'right' || dir === 'left';
  const sgn = dir === 'right' || dir === 'up' ? 1 : -1;
  // Start on the opposite side of the axis from where the segment ends, so it crosses.
  const startCoord = -sgn * ri(random, 1, len - 1);
  const f = nonZero(random, 6);
  const p = horizontal ? pt(startCoord, f) : pt(f, startCoord);
  const q = horizontal ? pt(add(rat(startCoord), rat(sgn * len)), rat(f)) : pt(rat(f), add(rat(startCoord), rat(sgn * len)));
  const opposite = horizontal ? pt(sub(rat(startCoord), rat(sgn * len)), rat(f)) : pt(rat(f), sub(rat(startCoord), rat(sgn * len)));
  return make(ctx, 'reverseCross', {
    promptKey: Q(`reverseCross.${dir}`),
    promptValues: { P: named('P', p), len },
    plane: planeFor({ points: [dot('P', p)] }, { points: [dot('Q', q, { tone: 'accent' })], segments: [{ from: p, to: q, tone: 'main' }] }, { alsoFit: [q, opposite, pt(-9, -9), pt(9, 9)].filter((x) => abs(x.x).n <= 9 && abs(x.y).n <= 9), summary: 'endpoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'axisParallel', from: p, length: rat(len), direction: dir }, example: [q], tap: true },
    explanationKey: X('reverseCross'),
    explanationValues: { P: ptText(p), Q: ptText(q), len },
    traps: [],
    answerText: ptText(q),
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  quadrantFromSigns,
  quadrantFromPlot,
  signsFromQuadrant,
  readNegative,
  plotNegative,
  classifyPoints,
  pickInQuadrant,
  lengthNegative,
  lengthCross,
  quadrantOfSignChange,
  completeAcross,
  spanPerimArea,
  reverseDistance,
  shapeQuadrants,
  multiConstraint,
  reverseCross,
};

export const quadrantUnit = defineAlgUnit({
  id: 'coordQuadrants',
  prefix: PREFIX,
  unit: 'coordQuadrants',
  families: QUADRANT_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const quadrantsActivity = quadrantUnit.activity;
export type { Rational };
