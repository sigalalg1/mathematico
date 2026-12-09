/**
 * G7A-01 gap closed from the textbook (chapter 2, exercises 13, 20 and 22):
 * relations BETWEEN the two coordinates of a point. "The x of A equals its y",
 * "the x of B is twice its y", "the y of D is larger by 2 than the y of C",
 * "the sum of the coordinates is 7", "the y is larger by 1 than the x".
 *
 * These families are added to the reading unit (`coordReading`). Every answer is
 * judged by the `relation` point rule (a·x + b·y = c), never against one stored
 * point: any point on the stated relation is right. The relation phrases are
 * separate copy (`coordRelation.rel.*`) placed into the prompt as a ref, so one
 * sentence serves every relation.
 */
import { rat, type Rational } from '../rational';
import { display } from '../exprTree';
import type { SignedQuestion } from '../question';
import { pt, ptEq, ptText, satisfiesPoint, type PointRule, type Pt } from '../plane/planeModel';
import { choiceOf, type Option } from './algKit';
import { dedupeTraps, dot, fmt, makeFor, multiOf, named, numeric, pick, planeFor, ri, shuffle, type Ctx, type MultiOption } from './planeKit';

const make = makeFor('coordReading');
const KEY = (name: string): string => `coordRelation.${name}`;
const Q = (name: string): string => KEY(`q.${name}`);
const X = (name: string): string => KEY(`x.${name}`);
const TR = (name: string): string => KEY(`trap.${name}`);

export type RelKind = 'eq' | 'sum' | 'yMore' | 'yLess' | 'xMore' | 'xLess' | 'yTimes' | 'xTimes';

/** A relation between the coordinates of one point, as the book states it, with its exact rule. */
export interface Relation {
  kind: RelKind;
  /** The sum, the difference or the factor (unused for `eq`). */
  n: number;
  rule: PointRule;
}

export const relationOf = (kind: RelKind, n = 0): Relation => {
  const line = (a: number, b: number, c: number): PointRule => ({ kind: 'relation', a: rat(a), b: rat(b), c: rat(c) });
  switch (kind) {
    case 'eq':
      return { kind, n: 0, rule: line(1, -1, 0) };
    case 'sum':
      return { kind, n, rule: line(1, 1, n) };
    case 'yMore':
      return { kind, n, rule: line(-1, 1, n) };
    case 'yLess':
      return { kind, n, rule: line(-1, 1, -n) };
    case 'xMore':
      return { kind, n, rule: line(1, -1, n) };
    case 'xLess':
      return { kind, n, rule: line(1, -1, -n) };
    case 'yTimes':
      return { kind, n, rule: line(-n, 1, 0) };
    case 'xTimes':
      return { kind, n, rule: line(1, -n, 0) };
  }
};

export const relationId = (r: Relation): string => `${r.kind}${r.n}`;
const relationRef = (r: Relation) => ({ key: KEY(`rel.${r.kind}`), ...(r.kind === 'eq' ? {} : { values: { n: r.n } }) });

/** The check of a point against the relation, as arithmetic ("3 + 4 = 7"), for the explanation. */
export function relationCheck(r: Relation, p: Pt): string {
  const x = fmt(p.x);
  const y = fmt(p.y);
  switch (r.kind) {
    case 'eq':
      return `${x} = ${y}`;
    case 'sum':
      return `${x} + ${y} = ${r.n}`;
    case 'yMore':
      return `${y} = ${x} + ${r.n}`;
    case 'yLess':
      return `${y} = ${x} − ${r.n}`;
    case 'xMore':
      return `${x} = ${y} + ${r.n}`;
    case 'xLess':
      return `${x} = ${y} − ${r.n}`;
    case 'yTimes':
      return `${y} = ${r.n} × ${x}`;
    case 'xTimes':
      return `${x} = ${r.n} × ${y}`;
  }
}

const SIMPLE: RelKind[] = ['eq', 'sum', 'yMore', 'yLess', 'xMore', 'xLess'];
const ALL_KINDS: RelKind[] = [...SIMPLE, 'yTimes', 'xTimes'];

function randomRelation(random: () => number, kinds: readonly RelKind[]): Relation {
  const kind = pick(random, kinds);
  if (kind === 'eq') return relationOf('eq');
  if (kind === 'sum') return relationOf('sum', ri(random, 5, 10));
  if (kind === 'yTimes' || kind === 'xTimes') return relationOf(kind, ri(random, 2, 3));
  return relationOf(kind, ri(random, 1, 3));
}

/** Every whole-number point of a box that meets the relation: the brute force behind each example. */
function solutionsIn(r: Relation, min: number, max: number): Pt[] {
  const out: Pt[] = [];
  for (let x = min; x <= max; x += 1) for (let y = min; y <= max; y += 1) if (satisfiesPoint(pt(x, y), r.rule)) out.push(pt(x, y));
  return out;
}

const PLANE_BOX = { min: 1, max: 8 };

export const RELATION_SKILLS: Record<string, string> = {
  relCompare: 'Compare the x and the y of a point on a picture: equal, a factor, larger or smaller by, the quotient (book ch.2 ex 13)',
  relPlaceDerived: 'Mark a point whose coordinates are defined from the coordinates of two other points (book ch.2 ex 20)',
  relPickPoint: 'Give any point whose coordinates satisfy a stated relation: x = y, x + y = 7, y larger by 1 than x (book ch.2 ex 22)',
  relWhichHold: 'Which relations between the coordinates are true for a given point',
  relFourPoints: 'Give several different points that all satisfy a stated relation (book ch.2 ex 22)',
  relWhichPoints: 'Which of the listed points satisfy a stated relation (also with negative coordinates)',
};

// --- basic ----------------------------------------------------------------------------------------------------

/** Distinct points inside the box, avoiding `taken`, for the picture. */
function scatter(random: () => number, taken: Pt[], count: number): Pt[] {
  const out: Pt[] = [...taken];
  while (out.length < taken.length + count) {
    const p = pt(ri(random, PLANE_BOX.min, PLANE_BOX.max), ri(random, PLANE_BOX.min, PLANE_BOX.max));
    if (!out.some((o) => ptEq(o, p))) out.push(p);
  }
  return out;
}

const FACTORS: [string, number, number][] = [
  ['2', 2, 1],
  ['3', 3, 1],
  ['4', 4, 1],
  ['1/2', 1, 2],
  ['1/3', 1, 3],
  ['1/4', 1, 4],
];

function relCompare(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pick(random, ['eqDiff', 'times', 'offset', 'quotient'] as const);
  const names = shuffle(['A', 'B', 'C', 'D', 'E', 'F'], random);
  const view = (points: Pt[], labels: string[]) => planeFor({ points: points.map((p, i) => dot(labels[i], p)) }, undefined, { alsoFit: [pt(0, 0), pt(9, 9)], pad: 0, summary: 'fourPoints' });

  if (variant === 'eqDiff') {
    const equal = random() < 0.5;
    const v = ri(random, 1, 8);
    const p = equal ? pt(v, v) : (() => { let y = ri(random, 1, 8); if (y === v) y = y === 8 ? 7 : y + 1; return pt(v, y); })();
    const points = scatter(random, [p], 2);
    // The decoys must not accidentally be the same point; they are only there to make the picture busy.
    const labels = names.slice(0, points.length);
    const options: Option[] = [
      { id: 'equal', labelKey: KEY('opt.equal'), right: equal, why: TR('saidEqual') },
      { id: 'different', labelKey: KEY('opt.different'), right: !equal, why: TR('saidDifferent') },
    ];
    const picked = choiceOf(options, random);
    return make(ctx, 'relCompare', {
      promptKey: Q('compare.eqDiff'),
      promptValues: { P: labels[0], list: [...labels].sort().join(', ') },
      plane: view(points, labels),
      response: picked.response,
      explanationKey: X(equal ? 'compare.equal' : 'compare.different'),
      explanationValues: { P: named(labels[0], p), x: fmt(p.x), y: fmt(p.y) },
      traps: picked.traps,
      answerText: equal ? 'equal' : 'different',
    });
  }

  if (variant === 'times') {
    const [label, num, den] = pick(random, FACTORS);
    // x = (num/den) * y with both coordinates whole and inside the picture.
    const choices: Pt[] = [];
    for (let y = 1; y <= 8; y += 1) {
      const x = (num * y) / den;
      if (Number.isInteger(x) && x >= 1 && x <= 8) choices.push(pt(x, y));
    }
    const p = pick(random, choices);
    const reciprocal = FACTORS.find(([, n, d]) => n === den && d === num)!;
    const other = pick(random, FACTORS.filter(([l]) => l !== label && l !== reciprocal[0]));
    const options: Option[] = [
      { id: label, right: true },
      { id: reciprocal[0], right: false, why: TR('reciprocal') },
      { id: other[0], right: false, why: TR('otherFactor') },
    ];
    const picked = choiceOf(options, random);
    const points = scatter(random, [p], 1);
    const labels = names.slice(0, points.length);
    return make(ctx, 'relCompare', {
      promptKey: Q('compare.times'),
      promptValues: { P: labels[0] },
      plane: view(points, labels),
      response: picked.response,
      explanationKey: X('compare.times'),
      explanationValues: { P: named(labels[0], p), x: fmt(p.x), y: fmt(p.y), k: label },
      traps: picked.traps,
      answerText: label,
    });
  }

  if (variant === 'offset') {
    const axis = pick(random, ['x', 'y'] as const);
    const d = ri(random, 1, 3);
    const larger = random() < 0.5;
    const base = ri(random, 1 + d, 8 - d);
    const second = larger ? base + d : base - d;
    const fixed = ri(random, 1, 8);
    const other = ri(random, 1, 8);
    const c = axis === 'y' ? pt(fixed, base) : pt(base, fixed);
    const dPoint = axis === 'y' ? pt(other, second) : pt(second, other);
    const points = [dPoint, c];
    const labels = [names[0], names[1]];
    const options: Option[] = [
      { id: 'larger', labelKey: KEY('opt.larger'), right: larger, why: TR('reversedOffset') },
      { id: 'smaller', labelKey: KEY('opt.smaller'), right: !larger, why: TR('reversedOffset') },
    ];
    const picked = choiceOf(options, random);
    return make(ctx, 'relCompare', {
      promptKey: Q(`compare.offset.${axis}`),
      promptValues: { P: labels[0], R: labels[1], d },
      plane: view(points, labels),
      response: picked.response,
      explanationKey: X(larger ? 'compare.offsetLarger' : 'compare.offsetSmaller'),
      explanationValues: { P: named(labels[0], dPoint), R: named(labels[1], c), axis, a: fmt(axis === 'y' ? dPoint.y : dPoint.x), b: fmt(axis === 'y' ? c.y : c.x), d },
      traps: picked.traps,
      answerText: larger ? 'larger' : 'smaller',
    });
  }

  // quotient
  const y = ri(random, 1, 8);
  let x = ri(random, 1, 8);
  if (x === y) x = x === 8 ? 7 : x + 1;
  const p = pt(x, y);
  const answer = rat(x, y);
  const label = names[0];
  return make(ctx, 'relCompare', {
    promptKey: Q('compare.quotient'),
    promptValues: { P: label },
    plane: view([p], [label]),
    response: numeric(answer, 'auto'),
    explanationKey: X('compare.quotient'),
    explanationValues: { P: named(label, p), x, y, q: fmt(answer) },
    traps: dedupeTraps([{ answer: fmt(rat(y, x)), messageKey: TR('invertedQuotient') }], [fmt(answer)]),
    answerText: display(fmt(answer)),
  });
}

// --- intermediate ---------------------------------------------------------------------------------------

function relPlaceDerived(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const variant = pick(random, ['times', 'plus', 'minus'] as const);
  let a = pt(ri(random, 1, 8), ri(random, 1, 5));
  let b = pt(ri(random, 1, 8), ri(random, 1, 8));
  while (ptEq(a, b)) b = pt(ri(random, 1, 8), ri(random, 1, 8));
  const num = (v: Rational): number => Number(v.n);
  let c: Pt;
  let extra: Record<string, number>;
  if (variant === 'times') {
    // The book's own task (ch.2 ex 20): C has the x of B and a y that is a multiple of the y of A.
    const k = ri(random, 2, 3);
    a = pt(a.x, ri(random, 1, Math.floor(10 / k)));
    c = pt(b.x, k * num(a.y));
    extra = { k };
  } else if (variant === 'plus') {
    const d = ri(random, 2, 4);
    c = pt(num(b.x) + d, a.y);
    extra = { d };
  } else {
    const d = ri(random, 1, 3);
    b = pt(b.x, ri(random, 1 + d, 8));
    c = pt(a.x, num(b.y) - d);
    extra = { d };
  }
  // Two dots on one spot would hide each other: draw again (the random stream just moves on).
  if (ptEq(a, b)) return relPlaceDerived(ctx);
  return make(ctx, 'relPlaceDerived', {
    promptKey: Q(`derived.${variant}`),
    promptValues: { A: named('A', a), B: named('B', b), ...extra },
    plane: planeFor({ points: [dot('A', a), dot('B', b)] }, { points: [dot('C', c, { tone: 'accent' })] }, { alsoFit: [c, pt(0, 0), pt(9, 9)], pad: 0, summary: 'fourPoints' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [c] }, example: [c], tap: true },
    explanationKey: X(`derived.${variant}`),
    explanationValues: { C: ptText(c), ...extra },
    traps: [],
    answerText: ptText(c),
  });
}

function relPickPoint(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const r = randomRelation(random, difficulty === 'advanced' ? ALL_KINDS : SIMPLE);
  const example = pick(random, solutionsIn(r, PLANE_BOX.min, PLANE_BOX.max));
  return make(ctx, 'relPickPoint', {
    promptKey: Q('pick'),
    promptRefs: { rel: relationRef(r) },
    plane: planeFor({}, { points: [dot('P', example, { tone: 'accent' })] }, { alsoFit: [pt(0, 0), pt(9, 9)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'one', rule: r.rule, example: [example], tap: true },
    explanationKey: X('pick'),
    explanationValues: { P: ptText(example), check: relationCheck(r, example) },
    traps: [],
    answerText: ptText(example),
  });
}

/** Statements about the coordinates of one point: those that hold and near misses that do not. */
function relWhichHold(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const a = ri(random, 1, 8);
  const b = random() < 0.2 ? a : ri(random, 1, 8);
  const p = pt(a, b);
  const pool = new Map<string, Relation>();
  const offer = (r: Relation): void => {
    if (r.kind !== 'eq' && r.n <= 0) return;
    if (!pool.has(relationId(r))) pool.set(relationId(r), r);
  };
  offer(relationOf('eq'));
  const total = a + b;
  for (const n of [total, total - 1, total + 1, total + 2]) offer(relationOf('sum', n));
  const diff = Math.abs(a - b);
  for (const n of [diff, diff + 1, diff - 1, 1, 2]) for (const kind of ['yMore', 'yLess', 'xMore', 'xLess'] as const) offer(relationOf(kind, n));
  for (const n of [2, 3]) for (const kind of ['yTimes', 'xTimes'] as const) offer(relationOf(kind, n));
  const all = [...pool.values()];
  const holds = shuffle(all.filter((r) => satisfiesPoint(p, r.rule)), random).slice(0, 3);
  // Near misses first: the same kind as a true one with the wrong number, or the x and y roles swapped.
  const trueKinds = new Set(holds.map((r) => r.kind));
  const nearMisses = all.filter((r) => !satisfiesPoint(p, r.rule) && (trueKinds.has(r.kind) || r.kind === 'eq' || (r.kind.startsWith('x') && trueKinds.has(`y${r.kind.slice(1)}` as RelKind)) || (r.kind.startsWith('y') && trueKinds.has(`x${r.kind.slice(1)}` as RelKind))));
  const rest = all.filter((r) => !satisfiesPoint(p, r.rule) && !nearMisses.includes(r));
  const wrong = [...shuffle(nearMisses, random), ...shuffle(rest, random)].slice(0, 5 - holds.length);
  const chosen = [...holds, ...wrong];
  const options: MultiOption[] = chosen.map((r) => ({ id: relationId(r), labelKey: KEY(`rel.${r.kind}`), ...(r.kind === 'eq' ? {} : { labelValues: { n: r.n } }), right: satisfiesPoint(p, r.rule) }));
  const { response, answerText } = multiOf(options, random);
  return make(ctx, 'relWhichHold', {
    promptKey: Q('whichHold'),
    promptValues: { P: ptText(p) },
    response,
    explanationKey: X('whichHold'),
    explanationValues: { P: ptText(p), checks: holds.map((r) => relationCheck(r, p)).join('   ') },
    traps: [],
    answerText,
  });
}

// --- advanced -------------------------------------------------------------------------------------------

function relFourPoints(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const count = pick(random, [3, 4]);
  let r = randomRelation(random, ALL_KINDS);
  let pool = solutionsIn(r, 0, 9);
  while (pool.length < count) {
    r = randomRelation(random, ALL_KINDS);
    pool = solutionsIn(r, 0, 9);
  }
  const example = shuffle(pool, random).slice(0, count);
  return make(ctx, 'relFourPoints', {
    promptKey: Q('many'),
    promptValues: { count },
    promptRefs: { rel: relationRef(r) },
    plane: planeFor({}, { points: example.map((p, i) => dot(`P${i + 1}`, p, { tone: 'accent' })) }, { alsoFit: [pt(0, 0), pt(9, 9)], pad: 0, summary: 'blank' }),
    response: { type: 'points', mode: 'many', rule: r.rule, count, example, tap: true },
    explanationKey: X('many'),
    explanationValues: { list: example.map(ptText).join('   '), check: relationCheck(r, example[0]) },
    traps: [],
    answerText: example.map(ptText).join(' '),
  });
}

function relWhichPoints(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const r = randomRelation(random, ALL_KINDS);
  const fits = shuffle(solutionsIn(r, -6, 9), random).slice(0, ri(random, 2, 3));
  const pointsList: Pt[] = [...fits];
  const bump = (p: Pt): Pt[] => [pt(p.y, p.x), pt(rat(Number(p.x.n) + 1), p.y), pt(p.x, rat(Number(p.y.n) - 1)), pt(rat(Number(p.x.n) - 1), rat(Number(p.y.n) + 1)), pt(rat(-Number(p.x.n)), p.y)];
  for (const fit of fits) {
    for (const near of shuffle(bump(fit), random)) {
      if (pointsList.length >= 6) break;
      if (!satisfiesPoint(near, r.rule) && !pointsList.some((o) => ptEq(o, near)) && Math.abs(Number(near.x.n)) <= 9 && Math.abs(Number(near.y.n)) <= 9) pointsList.push(near);
    }
  }
  while (pointsList.length < 6) {
    const p = pt(ri(random, -6, 9), ri(random, -6, 9));
    if (!satisfiesPoint(p, r.rule) && !pointsList.some((o) => ptEq(o, p))) pointsList.push(p);
  }
  const order = shuffle(pointsList, random);
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const options: MultiOption[] = order.map((p, i) => ({ id: letters[i], label: display(named(letters[i], p)), right: satisfiesPoint(p, r.rule) }));
  const { response, answerText } = multiOf(options, random);
  const holdsFor = order.find((p) => satisfiesPoint(p, r.rule))!;
  return make(ctx, 'relWhichPoints', {
    promptKey: Q('whichPoints'),
    promptRefs: { rel: relationRef(r) },
    response,
    explanationKey: X('whichPoints'),
    explanationValues: { P: ptText(holdsFor), check: relationCheck(r, holdsFor) },
    traps: [],
    answerText,
  });
}

export const RELATION_BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  relCompare,
  relPlaceDerived,
  relPickPoint,
  relWhichHold,
  relFourPoints,
  relWhichPoints,
};
