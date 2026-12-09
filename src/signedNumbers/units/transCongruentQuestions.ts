/**
 * G7A-10, X1: congruent shapes. Same size and shape under a slide, a flip or a
 * turn; corresponding corners and sides; lengths, angles and area are
 * preserved while position (and, for a flip, the way round) is not; equal area
 * (or equal perimeter) alone does not make shapes congruent; cutting a grid
 * shape into congruent pieces. Congruence is decided by a rigid-motion
 * correspondence on exact coordinates, never by area.
 */
import { rat, toNumber } from '../rational';
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { pt, rectilinearProperties, isPolygonProblem, type PlaneFigure, type PlanePoint, type Pt } from '../plane/planeModel';
import {
  applyMotion,
  area2,
  congruent,
  correspondences,
  isRigidImage,
  orientation,
  sameVertexSet,
  sqDist,
  type Motion,
} from '../transform/motionModel';
import { asymmetricShape, cellsCongruent, halvings, orientedRandomly, randomCells, squareAt, symmetricShape, type Cell, type Split } from '../transform/shapes';
import { defineAlgUnit } from './algKit';
import { eq } from '../rational';
import { K, LETTERS, PRIME, T, anyPointAnswer, chance, choiceOf, fail, makeFor, multiOf, numeric, pick, prime, randomMotion, retry, ri, scene, shuffle, type Ctx, type Option, type SceneShape } from './transKit';

const make = makeFor('transCongruent');
const Q = (name: string): string => K(`cong.q.${name}`);
const X = (name: string): string => K(`cong.x.${name}`);

export const CONG_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['sameShape', 'preserved', 'matchPart', 'imageMeasure', 'partitionPick'],
  intermediate: ['pairsCongruent', 'areaNotEnough', 'matchPart', 'corrList', 'sameShape'],
  advanced: ['partitionAll', 'buildCongruent', 'verdict', 'corrAll', 'pairsCongruent'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const CONG_SKILLS: Record<string, string> = {
  sameShape: 'Which shape is congruent: same size and shape, turned or flipped (X1)',
  preserved: 'What a slide, flip or turn keeps and what it changes (X1)',
  matchPart: 'Corresponding corners and sides of congruent shapes (X1)',
  imageMeasure: 'Perimeter or area of the image of a grid shape (X1)',
  partitionPick: 'The cut that gives two congruent pieces (X1)',
  pairsCongruent: 'Which pairs are congruent: a bigger copy and equal area are not enough (X1)',
  areaNotEnough: 'Equal area does not mean congruent (X1)',
  corrList: 'The right pairing of corners (X1)',
  partitionAll: 'Every cut that gives two congruent pieces (X1)',
  buildCongruent: 'Construct a congruent triangle under constraints, every valid place accepted (X1)',
  verdict: 'Congruent, not congruent or not enough information (X1)',
  corrAll: 'Every valid pairing of corners of a symmetric triangle (X1)',
};

// --- layout helpers -------------------------------------------------------------------------------------------------

interface Box {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

const n = (value: { n: number; d: number }): number => value.n / value.d;
const bbox = (poly: Pt[]): Box => ({ x1: Math.min(...poly.map((p) => n(p.x))), x2: Math.max(...poly.map((p) => n(p.x))), y1: Math.min(...poly.map((p) => n(p.y))), y2: Math.max(...poly.map((p) => n(p.y))) });
const shifted = (poly: Pt[], dx: number, dy: number): Pt[] => poly.map((p) => pt(rat(n(p.x) + dx), rat(n(p.y) + dy)));

/** Slides a shape to a random place wholly inside the box. */
function fitIn(random: () => number, poly: Pt[], box: Box): Pt[] {
  const b = bbox(poly);
  const slackX = box.x2 - box.x1 - (b.x2 - b.x1);
  const slackY = box.y2 - box.y1 - (b.y2 - b.y1);
  if (slackX < 0 || slackY < 0) return fail('shape does not fit the box');
  return shifted(poly, box.x1 + ri(random, 0, slackX) - b.x1, box.y1 + ri(random, 0, slackY) - b.y1);
}

/** Four boxes of the plane, in random order, one for each shape of a "which one" picture. */
const quarters = (random: () => number): Box[] =>
  shuffle(
    [
      { x1: -7, x2: -1, y1: 1, y2: 7 },
      { x1: 1, x2: 7, y1: 1, y2: 7 },
      { x1: -7, x2: -1, y1: -7, y2: -1 },
      { x1: 1, x2: 7, y1: -7, y2: -1 },
    ],
    random,
  );

const labelled = (poly: Pt[], label: string, tone: 'main' | 'alt' | 'accent' = 'alt'): SceneShape => ({ poly, label, tone, tint: true });

/** The shape with one corner moved a little: close in looks, different in fact (never congruent to the original). */
function changed(random: () => number, poly: Pt[]): Pt[] {
  return retry(() => {
    const i = ri(random, 0, poly.length - 1);
    const dx = ri(random, -1, 1);
    const dy = ri(random, -1, 1);
    if (dx === 0 && dy === 0) return fail('no change');
    const out = poly.map((p, at) => (at === i ? pt(rat(n(p.x) + dx), rat(n(p.y) + dy)) : p));
    if (congruent(out, poly) || Math.abs(area2(out).n) === 0) return fail('still congruent');
    return out;
  });
}

const scaledUp = (poly: Pt[]): Pt[] => poly.map((p) => pt(rat(2 * n(p.x)), rat(2 * n(p.y))));

// --- basic ----------------------------------------------------------------------------------------------------------------

function sameShape(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const base = asymmetricShape(random, ['triangle', 'quad', 'L', 'rightTriangle'], 3);
    const boxes = quarters(random);
    const original = fitIn(random, orientedRandomly(random, base), boxes[0]);
    const right = fitIn(random, orientedRandomly(random, base), boxes[1]);
    // Distractors: a bigger copy (same shape, not the same size) and a shape with one corner moved.
    const bigger = fitIn(random, orientedRandomly(random, scaledUp(base)), boxes[2]);
    const moved = fitIn(random, orientedRandomly(random, changed(random, base)), boxes[3]);
    const kinds = shuffle([{ poly: right, kind: 'right' }, { poly: bigger, kind: 'bigger' }, { poly: moved, kind: 'changed' }], random);
    const ids = ['B', 'C', 'D'];
    const options: Option[] = kinds.map(({ poly, kind }, i) => ({
      id: ids[i],
      right: congruent(original, poly),
      why: congruent(original, poly) ? undefined : T(kind === 'bigger' ? 'biggerCopy' : 'oneCornerMoved'),
      kind,
    })) as Option[];
    if (options.filter((o) => o.right).length !== 1) return fail('not exactly one congruent shape');
    const picked = choiceOf(options, random);
    const flipped = orientation(original) !== orientation(right);
    return make(ctx, 'sameShape', {
      promptKey: Q(difficulty === 'basic' ? 'sameShape' : 'sameShapeFlip'),
      plane: scene({
        shapes: [labelled(original, 'A', 'main'), ...kinds.map(({ poly }, i) => labelled(poly, ids[i]))],
        zero: true,
        alsoFit: [pt(-8, -8), pt(8, 8)],
        summary: 'shapes',
      }),
      response: picked.response,
      explanationKey: X(flipped ? 'sameShapeFlipped' : 'sameShape'),
      explanationValues: { answer: options.find((o) => o.right)!.id },
      traps: picked.traps,
      answerText: options.find((o) => o.right)!.id,
    });
  });
}

const PRESERVED = [
  { id: 'lengths', test: (pre: Pt[], img: Pt[]) => pre.every((p, i) => pre.every((_q, j) => eq(sqDist(p, pre[j]), sqDist(img[i], img[j])))) },
  { id: 'angles', test: (pre: Pt[], img: Pt[]) => isRigidImage(pre, img) },
  { id: 'area', test: (pre: Pt[], img: Pt[]) => eq(absRat(area2(pre)), absRat(area2(img))) },
  { id: 'orientation', test: (pre: Pt[], img: Pt[]) => orientation(pre) === orientation(img) },
  { id: 'position', test: (pre: Pt[], img: Pt[]) => sameVertexSet(pre, img) },
] as const;

const absRat = (r: { n: number; d: number }) => rat(Math.abs(r.n), r.d);

function preserved(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const kind = pick(random, ['translate', 'reflect', 'rotate'] as const);
    const pre = fitIn(random, orientedRandomly(random, asymmetricShape(random, ['triangle', 'quad', 'L', 'rightTriangle'], 3)), { x1: -7, x2: 7, y1: -7, y2: 7 });
    const motion = randomMotion(random, kind, pre, { limit: 8, clear: true, atOrigin: kind !== 'translate' && chance(random, 0.5) });
    const img = pre.map((p) => applyMotion(motion, p));
    const options = PRESERVED.map((item) => ({ id: item.id, labelKey: K(`cong.preserved.${item.id}`), right: item.test(pre, img) }));
    if (options.every((o) => o.right) || options.every((o) => !o.right)) return fail('degenerate options');
    const picked = multiOf(options, random);
    const word = kind === 'translate' ? 'slide' : kind === 'reflect' ? 'flip' : 'turn';
    return make(ctx, 'preserved', {
      promptKey: Q(`preserved.${word}`),
      plane: scene({ shapes: [{ poly: pre, label: 'A', tone: 'main', tint: true }, { poly: img, label: prime('A'), tone: 'alt', tint: true }], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X(`preserved.${word}`),
      explanationValues: {},
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function matchPart(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const sides = difficulty !== 'basic';
  return retry(() => {
    const base = asymmetricShape(random, ['triangle', 'rightTriangle'], 3);
    const pre = fitIn(random, orientedRandomly(random, base), { x1: -7, x2: 7, y1: -7, y2: 7 });
    const kind = pick(random, ['translate', 'reflect', 'rotate'] as const);
    const motion: Motion = randomMotion(random, kind, pre, { limit: 8, diagonals: sides, clear: true });
    const img = pre.map((p) => applyMotion(motion, p));
    const preNames = ['A', 'B', 'C'];
    const imgNames = shuffle(['P', 'Q', 'R'], random);
    const i = ri(random, 0, 2);
    const j = (i + 1) % 3;
    let options: Option[];
    let answer: string;
    let promptKey: string;
    if (!sides) {
      answer = imgNames[i];
      options = imgNames.map((name, at) => ({ id: name, right: at === i, why: T('samePlace') }));
      promptKey = Q('matchVertex');
    } else {
      const sideName = (a: number, b: number): string => [imgNames[a], imgNames[b]].sort().join('');
      answer = sideName(i, j);
      const all = [[0, 1], [1, 2], [0, 2]].map(([a, b]) => sideName(a, b));
      options = all.map((id) => ({ id, right: id === answer, why: T('otherSide') }));
      promptKey = Q('matchSide');
    }
    // Which side or corner of the second shape is the image is decided by the motion, and checked by lengths.
    const lengthSame = sides ? eq(sqDist(pre[i], pre[j]), sqDist(img[i], img[j])) : true;
    if (!lengthSame) return fail('motion does not preserve length');
    const picked = choiceOf(options, random);
    return make(ctx, 'matchPart', {
      promptKey,
      promptValues: sides ? { side: `${preNames[i]}${preNames[j]}` } : { vertex: preNames[i] },
      plane: scene({ shapes: [{ poly: pre, tone: 'main', tint: true, names: preNames }, { poly: img, tone: 'alt', tint: true, names: imgNames }], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X(sides ? 'matchSide' : 'matchVertex'),
      explanationValues: sides ? { side: `${preNames[i]}${preNames[j]}`, answer } : { vertex: preNames[i], answer },
      traps: picked.traps,
      answerText: answer,
    });
  });
}

/** An L-shaped grid figure with horizontal and vertical sides only, so its perimeter and area are exact. */
function lFigure(random: () => number): Pt[] {
  const w = ri(random, 3, 5);
  const h = ri(random, 3, 4);
  const tw = ri(random, 1, w - 2);
  const th = ri(random, 1, h - 2);
  // outer w by h with the top-right corner of size tw by th cut out
  return [pt(0, 0), pt(w, 0), pt(w, h - th), pt(w - tw, h - th), pt(w - tw, h), pt(0, h)];
}

function imageMeasure(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const pre = fitIn(random, lFigure(random), { x1: -7, x2: 7, y1: -7, y2: 7 });
    const kind = pick(random, ['translate', 'reflect', 'rotate'] as const);
    const motion = randomMotion(random, kind, pre, { limit: 8, clear: true });
    const img = pre.map((p) => applyMotion(motion, p));
    const before = rectilinearProperties(pre);
    const after = rectilinearProperties(img);
    if (isPolygonProblem(before) || isPolygonProblem(after)) return fail('not a rectilinear shape');
    const measure = chance(random) ? 'perimeter' : 'area';
    const given = measure === 'perimeter' ? before.perimeter : before.area;
    const answer = measure === 'perimeter' ? after.perimeter : after.area;
    const other = measure === 'perimeter' ? after.area : after.perimeter;
    if (!eq(given, answer)) return fail('the measure changed under a motion');
    const word = kind === 'translate' ? 'slide' : kind === 'reflect' ? 'flip' : 'turn';
    return make(ctx, 'imageMeasure', {
      promptKey: Q(`imageMeasure.${measure}.${word}`),
      promptValues: { value: display(String(given.n / given.d)) },
      plane: scene({ shapes: [{ poly: pre, label: 'A', tint: true }, { poly: img, label: prime('A'), tone: 'alt', tint: true }], summary: 'shapes' }),
      response: numeric(answer, 'auto'),
      explanationKey: X(`imageMeasure.${measure}`),
      explanationValues: { value: display(String(answer.n / answer.d)) },
      traps: eq(other, answer) ? [] : [{ answer: String(other.n / other.d), messageKey: T('otherMeasure') }],
      answerText: display(String(answer.n / answer.d)),
    });
  });
}

// --- partitions ----------------------------------------------------------------------------------------------------------------

function splitScene(splits: Split[], origin: [number, number][], tags: string[]): PlaneFigure {
  const shapes: SceneShape[] = [];
  const points: PlanePoint[] = [];
  splits.forEach((split, index) => {
    const [ox, oy] = origin[index];
    for (const cell of split.a) shapes.push({ poly: squareAt(cell, ox, oy), tone: 'main', tint: true });
    for (const cell of split.b) shapes.push({ poly: squareAt(cell, ox, oy), tone: 'alt', tint: true });
    const top = Math.max(...[...split.a, ...split.b].map((c) => c[1])) + 1;
    points.push({ id: tags[index], at: pt(rat(2 * ox + 1, 2), rat(2 * (oy + top) + 1, 2)), label: tags[index], ring: true });
  });
  return scene({ shapes, points, zero: false, summary: 'pieces' });
}

/** A shape of an even number of squares that has at least `congruentWanted` congruent and `otherWanted` non-congruent cuts. */
function cuttable(random: () => number, squares: number, minTotal: number, minBad: number): { cells: Cell[]; good: Split[]; bad: Split[] } {
  return retry(() => {
    const cells = randomCells(random, squares, 4, 4);
    const all = halvings(cells);
    const good = shuffle(
      all.filter((s) => s.congruent),
      random,
    );
    const bad = shuffle(
      all.filter((s) => !s.congruent),
      random,
    );
    if (good.length < 1 || bad.length < minBad || good.length + bad.length < minTotal) return fail('no useful cuts');
    return { cells, good, bad };
  }, 2000);
}

function partitionPick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { good, bad } = cuttable(random, chance(random) ? 8 : 10, 3, 2);
  const chosen = shuffle([{ split: good[0], right: true }, { split: bad[0], right: false }, { split: bad[1], right: false }], random);
  const ids = ['1', '2', '3'];
  const splits = chosen.map((c) => c.split);
  const right = ids[chosen.findIndex((c) => c.right)];
  const options: Option[] = chosen.map((c, i) => ({ id: ids[i], right: cellsCongruent(c.split.a, c.split.b), why: T('piecesDiffer') }));
  if (options.filter((o) => o.right).length !== 1) throw new Error('not exactly one congruent cut');
  const picked = choiceOf(options, random);
  const origin: [number, number][] = [[0, 10], [0, 5], [0, 0]];
  return make(ctx, 'partitionPick', {
    promptKey: Q('partitionPick'),
    promptValues: { squares: splits[0].a.length + splits[0].b.length },
    plane: splitScene(splits, origin, ids),
    response: picked.response,
    explanationKey: X('partitionPick'),
    explanationValues: { answer: right },
    traps: picked.traps,
    answerText: right,
  });
}

function partitionAll(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { good, bad } = cuttable(random, 10, 4, 1);
  // One or two right cuts and the rest wrong, four pictures in all.
  const goodCount = Math.max(1, Math.min(good.length, ri(random, 1, 2), 4 - 1, 4 - Math.min(bad.length, 3)));
  const chosen = shuffle([...good.slice(0, goodCount).map((split) => ({ split })), ...bad.slice(0, 4 - goodCount).map((split) => ({ split }))], random);
  if (chosen.length !== 4) throw new Error('need four cuts');
  const ids = ['1', '2', '3', '4'];
  const options = chosen.map((c, i) => ({ id: ids[i], right: cellsCongruent(c.split.a, c.split.b) }));
  if (options.every((o) => o.right) || options.every((o) => !o.right)) throw new Error('need some right and some wrong cuts');
  const picked = multiOf(options, random);
  const origin: [number, number][] = [[0, 5], [6, 5], [0, 0], [6, 0]];
  return make(ctx, 'partitionAll', {
    promptKey: Q('partitionAll'),
    plane: splitScene(
      chosen.map((c) => c.split),
      origin,
      ids,
    ),
    response: picked.response,
    explanationKey: X('partitionAll'),
    explanationValues: {},
    traps: [],
    answerText: picked.answerText,
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

function rectangle(w: number, h: number): Pt[] {
  return [pt(0, 0), pt(w, 0), pt(w, h), pt(0, h)];
}

const AREA_PAIRS: [number, number][][] = [
  [[1, 6], [2, 3]],
  [[2, 6], [3, 4]],
  [[1, 8], [2, 4]],
  [[2, 8], [4, 4]],
  [[1, 12], [3, 4]],
];

function pairsCongruent(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const boxes = quarters(random);
    let shapes: Pt[][];
    if (difficulty === 'advanced') {
      // Rectangles: a turned copy, a rectangle of the same area and a different one.
      const [[w, h], [w2, h2]] = pick(random, AREA_PAIRS).map(([a, b]) => (chance(random) ? [a, b] : [b, a]));
      const first = rectangle(w, h);
      shapes = [first, chance(random) ? rectangle(h, w) : rectangle(w, h), rectangle(w2, h2), chance(random) ? rectangle(w2 + 1, h2) : rectangle(h2, w2)];
      if (Math.max(w, h, w2, h2) > 6) return fail('too large for the picture');
    } else {
      const base = asymmetricShape(random, ['triangle', 'quad', 'L', 'rightTriangle'], 3);
      const other = changed(random, base);
      shapes = [base, base, other, chance(random) ? scaledUp(base) : other];
    }
    const placed = shuffle(shapes, random).map((poly, i) => fitIn(random, orientedRandomly(random, poly), boxes[i]));
    const names = ['A', 'B', 'C', 'D'];
    const pairs: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
    const rightPairs = pairs.filter(([a, b]) => congruent(placed[a], placed[b]));
    const wrongPairs = pairs.filter(([a, b]) => !congruent(placed[a], placed[b]));
    if (rightPairs.length === 0 || wrongPairs.length < 2) return fail('need a congruent pair and two that are not');
    const listed = shuffle([...rightPairs.slice(0, 2), ...wrongPairs], random).slice(0, 4);
    if (!listed.some(([a, b]) => congruent(placed[a], placed[b]))) return fail('no right option');
    const options = listed.map(([a, b]) => ({ id: `${names[a]}${names[b]}`, label: `${names[a]}, ${names[b]}`, right: congruent(placed[a], placed[b]) }));
    const picked = multiOf(options, random);
    return make(ctx, 'pairsCongruent', {
      promptKey: Q('pairsCongruent'),
      plane: scene({ shapes: placed.map((poly, i) => labelled(poly, names[i], i === 0 ? 'main' : 'alt')), zero: true, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X(difficulty === 'advanced' ? 'pairsCongruentAdv' : 'pairsCongruent'),
      explanationValues: {},
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function areaNotEnough(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const count = ri(random, 5, 8);
    const a = randomCells(random, count, 4, 3);
    const sameOne = chance(random);
    let b: Cell[];
    if (sameOne) {
      // The same cells flipped or turned.
      const maps: ((c: Cell) => Cell)[] = [([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [-x, y], ([x, y]) => [y, x]];
      const map = pick(random, maps);
      const raw = a.map(map);
      const minX = Math.min(...raw.map((c) => c[0]));
      const minY = Math.min(...raw.map((c) => c[1]));
      b = raw.map(([x, y]): Cell => [x - minX, y - minY]);
    } else {
      b = randomCells(random, count, 4, 3);
      if (cellsCongruent(a, b)) return fail('they happen to be congruent');
    }
    const yes = cellsCongruent(a, b);
    if (yes !== sameOne) return fail('construction disagrees with the check');
    const shapes: SceneShape[] = [
      ...a.map((cell) => ({ poly: squareAt(cell, 0, 5), tone: 'main' as const, tint: true })),
      ...b.map((cell) => ({ poly: squareAt(cell, 0, 0), tone: 'alt' as const, tint: true })),
    ];
    const options: Option[] = [
      { id: 'yes', labelKey: K('common.yes'), right: yes, why: !yes ? T('areaEqualMeansCongruent') : undefined },
      { id: 'no', labelKey: K('common.no'), right: !yes, why: yes ? T('areaNotEnoughYes') : undefined },
    ];
    const picked = choiceOf(options, random);
    return make(ctx, 'areaNotEnough', {
      promptKey: Q('areaNotEnough'),
      promptValues: { squares: count },
      plane: scene({ shapes, points: [{ id: 'A', at: pt(rat(-1, 2), rat(2 * 9 + 1, 2)), label: 'A', ring: true }, { id: 'B', at: pt(rat(-1, 2), rat(9, 2)), label: 'B', ring: true }], zero: false, summary: 'pieces' }),
      response: picked.response,
      explanationKey: X(yes ? 'areaNotEnoughYes' : 'areaNotEnoughNo'),
      explanationValues: { squares: count },
      traps: picked.traps,
      answerText: yes ? 'yes' : 'no',
    });
  });
}

const PERMUTATIONS: number[][] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

/** Does pairing corner i of the first with corner perm[i] of the second keep every side length? */
function pairingKeepsLengths(pre: Pt[], img: Pt[], perm: number[]): boolean {
  return pre.every((_p, i) => pre.every((_q, j) => i === j || eq(sqDist(pre[i], pre[j]), sqDist(img[perm[i]], img[perm[j]]))));
}

function pairingText(imgNames: string[], perm: number[]): string {
  // No commas: several chosen ids are joined with commas.
  return perm.map((target, i) => `${LETTERS[i]}→${imgNames[target]}`).join('; ');
}

function corrBuild(ctx: Ctx, many: boolean): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const base = many ? symmetricShape(random, 'isosceles').poly : asymmetricShape(random, ['triangle', 'rightTriangle'], 3);
    const pre = fitIn(random, many ? base : orientedRandomly(random, base), { x1: -7, x2: 7, y1: -7, y2: 7 });
    const kind = pick(random, ['translate', 'reflect', 'rotate'] as const);
    const motion = randomMotion(random, kind, pre, { limit: 8, clear: true, diagonals: true });
    const img = pre.map((p) => applyMotion(motion, p));
    const imgNames = shuffle(['P', 'Q', 'R'], random);
    // img[k] carries the name imgNames[k]; the pairing "A to the name at perm[0]" is valid when lengths agree.
    const valid = PERMUTATIONS.filter((perm) => pairingKeepsLengths(pre, img, perm));
    if (many ? valid.length < 2 : valid.length !== 1) return fail('unexpected number of valid pairings');
    const wrong = shuffle(
      PERMUTATIONS.filter((perm) => !valid.includes(perm)),
      random,
    );
    const chosen = shuffle(many ? [...valid, ...wrong.slice(0, 2)] : [valid[0], ...wrong.slice(0, 3)], random);
    const options = chosen.map((perm) => ({ id: pairingText(imgNames, perm), right: valid.includes(perm), why: T('pairingBreaksLength') }));
    const sceneFig = scene({ shapes: [{ poly: pre, tone: 'main', tint: true, names: ['A', 'B', 'C'] }, { poly: img, tone: 'alt', tint: true, names: imgNames }], summary: 'shapes' });
    if (many) {
      const picked = multiOf(options.map((o) => ({ id: o.id, label: o.id, right: o.right })), random);
      return make(ctx, 'corrAll', {
        promptKey: Q('corrAll'),
        plane: sceneFig,
        response: picked.response,
        explanationKey: X('corrAll'),
        explanationValues: {},
        traps: [],
        answerText: picked.answerText,
      });
    }
    const picked = choiceOf(options, random);
    return make(ctx, 'corrList', {
      promptKey: Q('corrList'),
      plane: sceneFig,
      response: picked.response,
      explanationKey: X('corrList'),
      explanationValues: { answer: options.find((o) => o.right)!.id },
      traps: picked.traps,
      answerText: options.find((o) => o.right)!.id,
    });
  });
}

const corrList = (ctx: Ctx): SignedQuestion => corrBuild(ctx, false);
const corrAll = (ctx: Ctx): SignedQuestion => corrBuild(ctx, true);

// --- advanced ---------------------------------------------------------------------------------------------------------------

function buildCongruent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const a = ri(random, 2, 4);
    const b = ri(random, 2, 4);
    if (a === b) return fail('legs must differ so the placements are all different corners');
    const given = [pt(0, 0), pt(a, 0), pt(0, b)];
    const d = pt(ri(random, -5, 2), ri(random, -3, 3));
    const e = pt(n(d.x) + a, n(d.y));
    // Every grid point F (in the plane) that makes DEF congruent to the given triangle, by exact rigid-motion matching.
    const valid: Pt[] = [];
    for (let x = -9; x <= 9; x += 1) {
      for (let y = -9; y <= 9; y += 1) {
        const f = pt(x, y);
        if (congruent([d, e, f], given)) valid.push(f);
      }
    }
    if (valid.length < 2) return fail('too few places');
    const wrongHypotenuse = pt(n(d.x), n(d.y) + b + 1);
    const answer = anyPointAnswer(valid, [[wrongHypotenuse, T('wrongLeg')]]);
    return make(ctx, 'buildCongruent', {
      promptKey: Q('buildCongruent'),
      promptValues: { a, b, D: `D${display(`(${n(d.x)}, ${n(d.y)})`)}`, E: `E${display(`(${n(e.x)}, ${n(e.y)})`)}` },
      plane: scene({
        shapes: [{ poly: shifted(given, -8, -8), tone: 'main', tint: true, names: ['A', 'B', 'C'] }],
        points: [
          { id: 'D', at: d, label: 'D', tone: 'alt' },
          { id: 'E', at: e, label: 'E', tone: 'alt' },
        ],
        segments: [{ from: d, to: e, tone: 'alt' }],
        reveal: { shapes: [{ poly: [d, e, valid[0]], tone: 'accent' }], points: [{ id: 'F', at: valid[0], label: 'F', tone: 'accent' }] },
        alsoFit: [pt(-9, -9), pt(9, 9)],
        summary: 'shapes',
      }),
      response: answer.response,
      explanationKey: X('buildCongruent'),
      explanationValues: { count: valid.length, b },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

// --- verdict: congruent, not congruent, not enough information ---------------------------------------------------------

interface RectFact {
  kind: 'sides' | 'area' | 'perim' | 'sideArea' | 'sidePerim';
  w: number;
  h: number;
}

const MAX_SIDE = 24;

/** Every (short side, long side) with whole sides that fits what is said about a rectangle. */
function rectanglesFor(fact: RectFact): [number, number][] {
  const out: [number, number][] = [];
  for (let s = 1; s <= MAX_SIDE; s += 1) {
    for (let l = s; l <= MAX_SIDE; l += 1) {
      const hasSide = (v: number) => s === v || l === v;
      let ok: boolean;
      switch (fact.kind) {
        case 'sides':
          ok = (s === fact.w && l === fact.h) || (s === fact.h && l === fact.w);
          break;
        case 'area':
          ok = s * l === fact.w * fact.h;
          break;
        case 'perim':
          ok = 2 * (s + l) === 2 * (fact.w + fact.h);
          break;
        case 'sideArea':
          ok = hasSide(fact.w) && s * l === fact.w * fact.h;
          break;
        case 'sidePerim':
          ok = hasSide(fact.w) && 2 * (s + l) === 2 * (fact.w + fact.h);
          break;
      }
      if (ok) out.push([s, l]);
    }
  }
  return out;
}

export type RectVerdict = 'congruent' | 'notCongruent' | 'cannotTell';

/** What the two statements force: every possible pair of rectangles agrees (congruent or not), or they do not. */
export function rectVerdict(p: RectFact, q: RectFact): RectVerdict {
  const first = rectanglesFor(p);
  const second = rectanglesFor(q);
  if (first.length === 0 || second.length === 0) throw new Error('a statement fits no rectangle');
  let anySame = false;
  let anyDifferent = false;
  for (const [s1, l1] of first) {
    for (const [s2, l2] of second) {
      if (s1 === s2 && l1 === l2) anySame = true;
      else anyDifferent = true;
    }
  }
  return anySame && anyDifferent ? 'cannotTell' : anySame ? 'congruent' : 'notCongruent';
}

function rectFactPhrase(fact: RectFact): { key: string; values: Record<string, number> } {
  const area = fact.w * fact.h;
  const perimeter = 2 * (fact.w + fact.h);
  switch (fact.kind) {
    case 'sides':
      return { key: K('cong.rect.sides'), values: { w: fact.w, h: fact.h } };
    case 'area':
      return { key: K('cong.rect.area'), values: { a: area } };
    case 'perim':
      return { key: K('cong.rect.perim'), values: { p: perimeter } };
    case 'sideArea':
      return { key: K('cong.rect.sideArea'), values: { s: fact.w, a: area } };
    case 'sidePerim':
      return { key: K('cong.rect.sidePerim'), values: { s: fact.w, p: perimeter } };
  }
}

const VERDICTS: RectVerdict[] = ['congruent', 'notCongruent', 'cannotTell'];

function verdict(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const w = ri(random, 2, 8);
    const h = ri(random, 2, 8);
    if (w === h) return fail('keep rectangles, not squares');
    const second: [number, number] = chance(random) ? [h, w] : [ri(random, 2, 8), ri(random, 2, 8)];
    const kinds = shuffle(['sides', 'area', 'perim', 'sideArea', 'sidePerim'] as const, random);
    const mk = (kind: RectFact['kind'], dims: [number, number]): RectFact => ({ kind, w: kind === 'sideArea' || kind === 'sidePerim' ? Math.min(...dims) : dims[0], h: kind === 'sideArea' || kind === 'sidePerim' ? Math.max(...dims) : dims[1] });
    const p = mk(kinds[0], [w, h]);
    const q = mk(kinds[chance(random) ? 0 : 1], second);
    const answer = rectVerdict(p, q);
    const phraseP = rectFactPhrase(p);
    const phraseQ = rectFactPhrase(q);
    const options: Option[] = VERDICTS.map((id) => ({
      id,
      labelKey: K(`cong.verdict.${id}`),
      right: id === answer,
      why: id === answer ? undefined : T(id === 'cannotTell' ? 'saidCannotTell' : id === 'congruent' ? 'saidCongruentTooSoon' : 'saidNotCongruentTooSoon'),
    }));
    const picked = choiceOf(options, random);
    return make(ctx, 'verdict', {
      promptKey: Q('verdict'),
      promptRefs: { p: phraseP, q: phraseQ },
      response: picked.response,
      explanationKey: X(`verdict.${answer}`),
      explanationValues: {},
      traps: picked.traps,
      answerText: answer,
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  sameShape,
  preserved,
  matchPart,
  imageMeasure,
  partitionPick,
  pairsCongruent,
  areaNotEnough,
  corrList,
  partitionAll,
  buildCongruent,
  verdict,
  corrAll,
};

export const congruentUnit = defineAlgUnit({
  id: 'transCongruent',
  prefix: 'transUnit.cong',
  unit: 'transCongruent',
  families: CONG_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const congruentActivity = congruentUnit.activity;
void PRIME;
void toNumber;
void correspondences;
