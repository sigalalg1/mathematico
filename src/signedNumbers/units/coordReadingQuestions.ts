/**
 * G7A-01, reading and building on the coordinate plane (C02 to C26 gaps):
 * valid axes and their scales, missing tick numbers, which coordinate is
 * which, points on the axes and on a common line, fractional and sparse
 * readings, independent scales, a missing coordinate from a constraint, a
 * point inside, on or outside a shape, a polygon read from its picture and a
 * graph about a situation (discrete points; nothing is joined or interpolated).
 */
import { add, cmp, eq, rat, type Rational } from '../rational';
import { display } from '../exprTree';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { locate, pt, ptText, rectilinearProperties, isPolygonProblem, type PlaneFigure, type Pt } from '../plane/planeModel';
import { choiceOf, defineAlgUnit, type Option } from './algKit';
import { RELATION_BUILDERS, RELATION_SKILLS } from './coordRelationQuestions';
import { K, dedupeTraps, dot, fitAxis, fmt, makeFor, named, numeric, pick, planeFor, ri, shuffle, type Ctx } from './planeKit';

const PREFIX = 'coordUnit.read';
const make = makeFor('coordReading');
const Q = (name: string): string => K(`read.q.${name}`);
const X = (name: string): string => K(`read.x.${name}`);
const TR = (name: string): string => K(`read.trap.${name}`);

export const READING_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['validAxes', 'missingTick', 'pointsOnAxes', 'commonCoord', 'xVsY', 'relCompare', 'validAxes'],
  intermediate: ['readSparse', 'readFraction', 'missingCoordinate', 'compareCoords', 'scaleRead', 'tableToPoints', 'relPlaceDerived', 'relPickPoint', 'relWhichHold'],
  advanced: ['insideOutside', 'polygonVertices', 'completeRectSparse', 'completeTriangle', 'contextGraph', 'matchDescription', 'relFourPoints', 'relWhichPoints'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const READING_SKILLS: Record<string, string> = {
  validAxes: 'Is this a valid axis: equal ticks stand for equal amounts; the two axes may have different scales (C02, C03, C05)',
  missingTick: 'The number of a tick whose label is missing (C04)',
  pointsOnAxes: 'Which point lies on an axis (C14)',
  commonCoord: 'Points that share an x or a y coordinate (C12)',
  xVsY: 'Which number is x and which is y: right/left and up/down (C08)',
  readSparse: 'Read a point when only some ticks are numbered or there is no grid (C15, C10)',
  readFraction: 'Read a point with fractional or decimal coordinates (C11)',
  missingCoordinate: 'A missing coordinate from a stated constraint (C09)',
  compareCoords: 'Compare coordinates: farthest right, highest, lowest (C13)',
  scaleRead: 'Different scales on the two axes, labelled (C10, C20)',
  tableToPoints: 'Match a plotted point to its row in a table of pairs (C18)',
  insideOutside: 'Is the point inside, on the boundary or outside the shape (C25)',
  polygonVertices: 'Read the vertices of a drawn polygon in order (C21)',
  completeRectSparse: 'Complete a rectangle on a sparse scaled grid (C23)',
  completeTriangle: 'Complete a right triangle from explicit constraints (C24)',
  contextGraph: 'Read, compare and infer from a graph of a situation, points not joined (C16, C17, C20)',
  matchDescription: 'Match a verbal description to a point (C19)',
  ...RELATION_SKILLS,
};

const nonZero = (random: () => number, limit: number): number => {
  const v = ri(random, 1, limit);
  return random() < 0.5 ? -v : v;
};
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const side = (x: number, y: number): 'rightUp' | 'rightDown' | 'leftUp' | 'leftDown' => `${x > 0 ? 'right' : 'left'}${y > 0 ? 'Up' : 'Down'}` as 'rightUp';

// --- basic ----------------------------------------------------------------------------------------------------------------------

function validAxes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pick(random, ['unit', 'scaled', 'independent', 'skip', 'repeat'] as const);
  const stepX = kind === 'unit' ? 1 : pick(random, [2, 5, 10]);
  const stepY = kind === 'independent' ? pick(random, [1, 2, 5, 10].filter((s) => s !== stepX)) : kind === 'scaled' ? stepX : kind === 'unit' ? 1 : pick(random, [1, 2, 5]);
  const invalid = kind === 'skip' || kind === 'repeat';
  const badAxis = random() < 0.5 ? 'x' : 'y';
  const build = (step: number, isBad: boolean) => {
    const labels: Record<number, string | null> = {};
    if (isBad) {
      const at = ri(random, 7, 9);
      // Equal gaps on the drawing must stand for equal amounts: a label that jumps or repeats breaks that.
      if (kind === 'skip') for (let index = at; index <= 10; index += 1) labels[index] = fmt((index - 5) * step + step);
      else labels[at] = fmt((at - 6) * step);
    }
    return fitAxis([rat(-5 * step), rat(5 * step)], step, { pad: 0, zero: false, labels });
  };
  const figure: PlaneFigure = { x: build(stepX, invalid && badAxis === 'x'), y: build(stepY, invalid && badAxis === 'y'), grid: 'ticks', summary: 'axesOnly' };
  const options: Option[] = (['valid', 'invalid'] as const).map((id) => ({ id, labelKey: K(`read.axes.${id}`), right: (id === 'invalid') === invalid, why: (id === 'invalid') === invalid ? undefined : TR(`axes.${invalid ? 'saidValid' : 'saidInvalid'}.${kind}`) }));
  const picked = choiceOf(options, random);
  return make(ctx, 'validAxes', {
    promptKey: Q('validAxes'),
    plane: figure,
    response: picked.response,
    explanationKey: X(`axes.${kind}`),
    explanationValues: { axis: badAxis, stepX, stepY },
    traps: picked.traps,
    answerText: invalid ? 'invalid' : 'valid',
  });
}

function missingTick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = pick(random, [2, 3, 4, 5, 10]);
  const given: number[] = [];
  while (given.length < 2) {
    const candidate = ri(random, 0, 10);
    if (!given.some((g) => Math.abs(g - candidate) < 2)) given.push(candidate);
  }
  let asked = ri(random, 0, 10);
  while (given.includes(asked)) asked = ri(random, 0, 10);
  const labels: Record<number, string | null> = {};
  for (let index = 0; index <= 10; index += 1) labels[index] = null;
  for (const index of given) labels[index] = fmt((index - 4) * step);
  labels[asked] = '?';
  const x = fitAxis([rat(-4 * step), rat(6 * step)], step, { pad: 0, zero: false, labels });
  const y = fitAxis([rat(-3), rat(3)], 1, { pad: 0, zero: false });
  const answer = (asked - 4) * step;
  // Counting ticks as if each were worth 1 from the nearest numbered tick.
  const nearest = given.reduce((best, g) => (Math.abs(g - asked) < Math.abs(best - asked) ? g : best));
  const assumed = (nearest - 4) * step + (asked - nearest);
  return make(ctx, 'missingTick', {
    promptKey: Q('missingTick'),
    plane: { x, y, grid: 'ticks', summary: 'missingTick' },
    response: numeric(rat(answer), 'auto'),
    explanationKey: X('missingTick'),
    explanationValues: { step, answer: display(String(answer)) },
    traps: dedupeTraps([{ answer: String(assumed), messageKey: TR('assumedOne') }], [String(answer)]),
    answerText: display(String(answer)),
  });
}

function pointsOnAxes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const onX = random() < 0.5;
  const points: Pt[] = [];
  const target = onX ? pt(nonZero(random, 6), 0) : pt(0, nonZero(random, 6));
  const decoy = onX ? pt(0, nonZero(random, 6)) : pt(nonZero(random, 6), 0);
  points.push(target, decoy);
  while (points.length < 4) {
    const candidate = pt(nonZero(random, 6), nonZero(random, 6));
    if (!points.some((p) => eq(p.x, candidate.x) && eq(p.y, candidate.y))) points.push(candidate);
  }
  const order = shuffle(points.map((p, i) => ({ p, right: i === 0, decoy: i === 1 })), random);
  const options: Option[] = order.map(({ right, decoy: isDecoy }, i) => ({ id: LETTERS[i], right, why: right ? undefined : isDecoy ? TR('otherAxis') : TR('notOnAxis') }));
  const picked = choiceOf(options, random);
  return make(ctx, 'pointsOnAxes', {
    promptKey: Q(onX ? 'onXAxis' : 'onYAxis'),
    plane: planeFor({ points: order.map(({ p }, i) => dot(LETTERS[i], p)) }, undefined, { alsoFit: [pt(-6, -6), pt(6, 6)], summary: 'fourPoints' }),
    response: picked.response,
    explanationKey: X(onX ? 'onXAxis' : 'onYAxis'),
    explanationValues: {},
    traps: picked.traps,
    answerText: LETTERS[order.findIndex((o) => o.right)],
  });
}

function commonCoord(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const horizontal = random() < 0.5;
  const shared = nonZero(random, 6);
  const varying: number[] = [];
  while (varying.length < 4) {
    const v = ri(random, -6, 6);
    if (!varying.includes(v)) varying.push(v);
  }
  // Sometimes two other points share the *other* coordinate: a look-alike pair.
  if (random() < 0.5) varying[2] = varying[0];
  const used = new Set<number>([shared]);
  const fixed = [shared, shared];
  while (fixed.length < 4) {
    const v = ri(random, -6, 6);
    if (used.has(v)) continue;
    used.add(v);
    fixed.push(v);
  }
  const points: Pt[] = fixed.map((f, i) => (horizontal ? pt(varying[i], f) : pt(f, varying[i])));
  const names = LETTERS.slice(0, 4);
  const pairs: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [0, 3], [1, 2]];
  const chosenPairs = [pairs[0], ...shuffle(pairs.slice(1), random).slice(0, 3)];
  const sharesSame = ([i, j]: [number, number]): boolean => eq(horizontal ? points[i].y : points[i].x, horizontal ? points[j].y : points[j].x);
  const sharesOther = ([i, j]: [number, number]): boolean => eq(horizontal ? points[i].x : points[i].y, horizontal ? points[j].x : points[j].y);
  const options: Option[] = chosenPairs.map((pair) => ({
    id: `${names[pair[0]]}${names[pair[1]]}`,
    label: `${names[pair[0]]}, ${names[pair[1]]}`,
    right: sharesSame(pair),
    why: sharesSame(pair) ? undefined : sharesOther(pair) ? TR('sharedOtherCoordinate') : TR('sharedNothing'),
  }));
  if (options.filter((o) => o.right).length !== 1) throw new Error('commonCoord: not exactly one pair');
  const picked = choiceOf(options, random);
  return make(ctx, 'commonCoord', {
    promptKey: Q(horizontal ? 'sameY' : 'sameX'),
    promptValues: { list: points.map((p, i) => named(names[i], p)).join(', ') },
    response: picked.response,
    explanationKey: X(horizontal ? 'sameY' : 'sameX'),
    explanationValues: { value: display(String(shared)) },
    traps: picked.traps,
    answerText: picked.answerText,
  });
}

function xVsY(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const x = nonZero(random, 7);
  let y = nonZero(random, 7);
  if (Math.abs(y) === Math.abs(x)) y = y > 0 ? y + 1 : y - 1;
  const describe = (px: number, py: number, h: number, v: number): { id: string; labelKey: string; labelValues: Record<string, number> } => ({
    id: `${side(px, py)}-${h}-${v}`,
    labelKey: K(`read.move.${side(px, py)}`),
    labelValues: { h, v },
  });
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const candidates = [
    { ...describe(x, y, ax, ay), right: true, why: undefined as string | undefined },
    { ...describe(x, y, ay, ax), right: false, why: TR('swappedMove') },
    { ...describe(-x, y, ax, ay), right: false, why: TR('wrongHorizontalDirection') },
    { ...describe(x, -y, ax, ay), right: false, why: TR('wrongVerticalDirection') },
  ];
  const picked = choiceOf(candidates as Option[], random);
  return make(ctx, 'xVsY', {
    promptKey: Q('xVsY'),
    promptValues: { P: named('P', pt(x, y)) },
    response: picked.response,
    explanationKey: X('xVsY'),
    explanationValues: { x: display(String(x)), y: display(String(y)) },
    traps: picked.traps,
    answerText: candidates[0].id,
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

function readSparse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = pick(random, [1, 2, 5]);
  const p = pt(step * nonZero(random, 7), step * nonZero(random, 7));
  return make(ctx, 'readSparse', {
    promptKey: Q('readSparse'),
    plane: planeFor({ points: [dot('P', p)] }, undefined, { step, labelEvery: 2, alsoFit: [pt(-7 * step, -7 * step), pt(7 * step, 7 * step)], pad: 0, grid: random() < 0.5 ? 'ticks' : 'none', summary: 'readPoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p] },
    explanationKey: X('readSparse'),
    explanationValues: { P: ptText(p), step },
    traps: [],
    answerText: ptText(p),
  });
}

function readFraction(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const denominator = pick(random, [2, 4]);
  const limit = denominator === 4 ? 3 : 4;
  const coord = (): Rational => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const n = ri(random, -limit * denominator, limit * denominator);
      if (n !== 0) return rat(n, denominator);
    }
    throw new Error('no coordinate');
  };
  let p = pt(coord(), coord());
  if (p.x.d === 1 && p.y.d === 1) p = pt(add(p.x, rat(p.x.n > 0 ? -1 : 1, denominator)), p.y);
  const step = rat(1, denominator);
  return make(ctx, 'readFraction', {
    promptKey: Q('readFraction'),
    plane: planeFor({ points: [dot('P', p)] }, undefined, { step, alsoFit: [pt(-limit, -limit), pt(limit, limit)], pad: 0, summary: 'readPoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p] },
    explanationKey: X('readFraction'),
    explanationValues: { P: ptText(p), step: fmt(step) },
    traps: [],
    answerText: ptText(p),
  });
}

function missingCoordinate(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = pick(random, ['sameHorizontal', 'sameVertical', 'onXAxis', 'onYAxis'] as const);
  const q = pt(nonZero(random, 8), nonZero(random, 8));
  const known = nonZero(random, 8);
  let text: string;
  let answer: number;
  let wrong: number;
  switch (kind) {
    case 'sameHorizontal':
      text = `P(${known}, ?)`;
      answer = Number(q.y.n);
      wrong = Number(q.x.n);
      break;
    case 'sameVertical':
      text = `P(?, ${known})`;
      answer = Number(q.x.n);
      wrong = Number(q.y.n);
      break;
    case 'onXAxis':
      text = `P(${known}, ?)`;
      answer = 0;
      wrong = known;
      break;
    default:
      text = `P(?, ${known})`;
      answer = 0;
      wrong = known;
  }
  return make(ctx, 'missingCoordinate', {
    promptKey: Q(`missing.${kind}`),
    promptValues: { P: text, Q: named('Q', q) },
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(`missing.${kind}`),
    explanationValues: { value: display(String(answer)) },
    traps: dedupeTraps([{ answer: String(wrong), messageKey: TR('wrongCoordinate') }], [String(answer)]),
    answerText: display(String(answer)),
  });
}

function compareCoords(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const ask = pick(random, ['right', 'left', 'highest', 'lowest'] as const);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const points = Array.from({ length: 4 }, () => pt(ri(random, -7, 7), ri(random, -7, 7)));
    const key = (p: Pt): Rational => (ask === 'right' || ask === 'left' ? p.x : p.y);
    const sorted = [...points].sort((a, b) => cmp(key(a), key(b)));
    const best = ask === 'right' || ask === 'highest' ? sorted[3] : sorted[0];
    const second = ask === 'right' || ask === 'highest' ? sorted[2] : sorted[1];
    if (eq(key(best), key(second))) continue;
    const otherKey = (p: Pt): Rational => (ask === 'right' || ask === 'left' ? p.y : p.x);
    const byOther = [...points].sort((a, b) => cmp(otherKey(a), otherKey(b)));
    const otherPick = ask === 'right' || ask === 'highest' ? byOther[3] : byOther[0];
    const options: Option[] = points.map((p, i) => ({
      id: LETTERS[i],
      right: p === best,
      why: p === best ? undefined : p === otherPick ? TR('usedOtherCoordinate') : TR('wrongExtreme'),
    }));
    const picked = choiceOf(options, random);
    return make(ctx, 'compareCoords', {
      promptKey: Q(`compare.${ask}`),
      promptValues: { list: points.map((p, i) => named(LETTERS[i], p)).join(', ') },
      response: picked.response,
      explanationKey: X(`compare.${ask}`),
      explanationValues: { point: LETTERS[points.indexOf(best)] },
      traps: picked.traps,
      answerText: LETTERS[points.indexOf(best)],
    });
  }
  throw new Error('compareCoords: no distinct extreme');
}

function scaleRead(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const stepX = pick(random, [1, 2, 5]);
  const stepY = pick(random, [10, 20, 50]);
  const flip = random() < 0.5;
  const [sx, sy] = flip ? [stepY, stepX] : [stepX, stepY];
  const p = pt(sx * nonZero(random, 5), sy * nonZero(random, 5));
  return make(ctx, 'scaleRead', {
    promptKey: Q('scaleRead'),
    plane: planeFor({ points: [dot('P', p)] }, undefined, { xStep: sx, yStep: sy, alsoFit: [pt(-5 * sx, -5 * sy), pt(5 * sx, 5 * sy)], pad: 0, summary: 'readPoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [p] }, example: [p] },
    explanationKey: X('scaleRead'),
    explanationValues: { P: ptText(p), sx, sy },
    traps: [],
    answerText: ptText(p),
  });
}

function tableToPoints(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const points: Pt[] = [];
  while (points.length < 4) {
    const candidate = pt(nonZero(random, 6), nonZero(random, 6));
    // |x| and |y| differ, so swapping or flipping signs always gives a different row.
    if (Math.abs(candidate.x.n) !== Math.abs(candidate.y.n) && !points.some((p) => eq(p.x, candidate.x) || eq(p.y, candidate.y))) points.push(candidate);
  }
  const target = ri(random, 0, 3);
  const t = points[target];
  const rowText = (p: Pt): string => display(`${fmt(p.x)} | ${fmt(p.y)}`);
  const rows = [t, pt(t.y, t.x), pt(rat(-t.x.n), t.y), pt(t.x, rat(-t.y.n))];
  const whys = [undefined, TR('swappedRow'), TR('signRow'), TR('signRow')];
  const options: Option[] = rows.map((row, i) => ({ id: rowText(row), right: i === 0, why: whys[i] }));
  const picked = choiceOf(options, random);
  return make(ctx, 'tableToPoints', {
    promptKey: Q('tableToPoints'),
    promptValues: { name: LETTERS[target] },
    plane: planeFor({ points: points.map((p, i) => dot(LETTERS[i], p)) }, undefined, { alsoFit: [pt(-6, -6), pt(6, 6)], summary: 'fourPoints' }),
    response: picked.response,
    explanationKey: X('tableToPoints'),
    explanationValues: { P: ptText(t) },
    traps: picked.traps,
    answerText: rowText(t),
  });
}

// --- advanced -----------------------------------------------------------------------------------------------------------------

function insideOutside(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const x1 = ri(random, -4, 0);
  const y1 = ri(random, -3, 1);
  const w = ri(random, 3, 6);
  const h = ri(random, 3, 5);
  const verts = [pt(x1, y1), pt(x1 + w, y1), pt(x1 + w, y1 + h), pt(x1, y1 + h)];
  const where = pick(random, ['interior', 'boundary', 'exterior'] as const);
  let p: Pt;
  if (where === 'interior') p = pt(ri(random, x1 + 1, x1 + w - 1), ri(random, y1 + 1, y1 + h - 1));
  else if (where === 'boundary') {
    const onVertical = random() < 0.5;
    p = onVertical ? pt(random() < 0.5 ? x1 : x1 + w, ri(random, y1, y1 + h)) : pt(ri(random, x1, x1 + w), random() < 0.5 ? y1 : y1 + h);
  } else {
    do p = pt(ri(random, x1 - 2, x1 + w + 2), ri(random, y1 - 2, y1 + h + 2));
    while (locate(p, verts) !== 'exterior');
  }
  if (locate(p, verts) !== where) throw new Error('locate disagrees with the construction');
  const options: Option[] = (['interior', 'boundary', 'exterior'] as const).map((id) => ({ id, labelKey: K(`read.where.${id}`), right: id === where, why: id === where ? undefined : TR(`where.${where}.${id}`) }));
  const picked = choiceOf(options, random);
  return make(ctx, 'insideOutside', {
    promptKey: Q('insideOutside'),
    promptValues: { list: verts.map((v, i) => named('ABCD'[i], v)).join(', '), P: named('P', p) },
    plane: planeFor({ polygons: [{ vertices: verts }], points: [...verts.map((v, i) => dot('ABCD'[i], v)), dot('P', p, { tone: 'accent' })] }, undefined, { alsoFit: [pt(-6, -5), pt(8, 7)], pad: 0, summary: 'pointAndRect' }),
    response: picked.response,
    explanationKey: X(`where.${where}`),
    explanationValues: { P: ptText(p) },
    traps: picked.traps,
    answerText: where,
  });
}

function polygonVertices(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const lShape = random() < 0.5;
  const x0 = ri(random, -4, 0);
  const y0 = ri(random, -3, 0);
  const W = ri(random, 3, 6);
  const H = ri(random, 3, 5);
  let verts: Pt[];
  if (lShape) {
    const w = ri(random, 1, W - 2);
    const h = ri(random, 1, H - 2);
    verts = [pt(x0, y0), pt(x0 + W, y0), pt(x0 + W, y0 + H - h), pt(x0 + W - w, y0 + H - h), pt(x0 + W - w, y0 + H), pt(x0, y0 + H)];
  } else verts = [pt(x0, y0), pt(x0 + W, y0), pt(x0 + W, y0 + H), pt(x0, y0 + H)];
  const props = rectilinearProperties(verts);
  if (isPolygonProblem(props)) throw new Error(`bad polygon ${props}`);
  return make(ctx, 'polygonVertices', {
    promptKey: Q('polygonVertices'),
    promptValues: { n: verts.length },
    plane: planeFor({ polygons: [{ vertices: verts }] }, { points: verts.map((v, i) => dot(`V${i + 1}`, v, { tone: 'accent' })) }, { alsoFit: [pt(-5, -4), pt(7, 6)], pad: 0, summary: 'polygon' }),
    response: { type: 'points', mode: 'list', count: verts.length, shape: { kind: 'sameCycle', vertices: verts }, example: verts },
    explanationKey: X('polygonVertices'),
    explanationValues: { list: verts.map(ptText).join('  ') },
    traps: [],
    answerText: verts.map(ptText).join(' '),
  });
}

function completeRectSparse(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const step = pick(random, [2, 5, 10]);
  const kx1 = ri(random, -4, 1);
  const kx2 = kx1 + ri(random, 2, 4);
  const ky1 = ri(random, -3, 1);
  const ky2 = ky1 + ri(random, 2, 3);
  const v = [pt(kx1 * step, ky1 * step), pt(kx2 * step, ky1 * step), pt(kx2 * step, ky2 * step), pt(kx1 * step, ky2 * step)];
  const turn = ri(random, 0, 3);
  const order = [0, 1, 2, 3].map((i) => v[(i + turn) % 4]);
  const [a, b, c, d] = order;
  return make(ctx, 'completeRectSparse', {
    promptKey: Q('completeRect'),
    promptValues: { A: named('A', a), B: named('B', b), C: named('C', c) },
    plane: planeFor({ points: [dot('A', a), dot('B', b), dot('C', c)], segments: [{ from: a, to: b, tone: 'main' }, { from: b, to: c, tone: 'main' }] }, { points: [dot('D', d, { tone: 'accent' })], polygons: [{ vertices: order }] }, { step, grid: 'ticks', alsoFit: [d], summary: 'threeVertices' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [d] }, example: [d], tap: true },
    explanationKey: X('completeRect'),
    explanationValues: { D: ptText(d) },
    traps: [],
    answerText: ptText(d),
  });
}

function completeTriangle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const len = ri(random, 2, 6);
  const base = ri(random, 2, 6);
  const a = pt(ri(random, -4, 1), ri(random, -3, 3));
  const b = pt(add(a.x, rat(base)), a.y);
  const up = random() < 0.5;
  const c = pt(b.x, add(b.y, rat(up ? len : -len)));
  return make(ctx, 'completeTriangle', {
    promptKey: Q(up ? 'triangleUp' : 'triangleDown'),
    promptValues: { A: named('A', a), B: named('B', b), len },
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [{ from: a, to: b, tone: 'main' }] }, { points: [dot('C', c, { tone: 'accent' })], polygons: [{ vertices: [a, b, c] }] }, { alsoFit: [c, pt(b.x, add(b.y, rat(up ? -len : len)))], summary: 'triangle' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'axisParallel', from: b, length: rat(len), direction: up ? 'up' : 'down' }, example: [c], tap: true },
    explanationKey: X('triangle'),
    explanationValues: { C: ptText(c), len },
    traps: [],
    answerText: ptText(c),
  });
}

const CONTEXTS = ['walk', 'temp'] as const;

function contextGraph(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const context = pick(random, CONTEXTS);
  const variant = pick(random, ['read', 'greatest', 'change'] as const);
  const count = ri(random, 5, 6);
  const ys: number[] = [];
  const step = context === 'walk' ? 2 : 2;
  for (let i = 0; i < count; i += 1) {
    let v: number;
    do v = context === 'walk' ? ri(random, 0, 8) * step : ri(random, -4, 5) * step;
    while (ys.includes(v) && variant === 'greatest');
    ys.push(v);
  }
  const xs = Array.from({ length: count }, (_, i) => i + 1);
  const points = xs.map((x, i) => pt(x, ys[i]));
  const plane = planeFor({ points: points.map((p, i) => dot(`P${i}`, p, { label: '' })) }, undefined, { xStep: 1, yStep: step, alsoFit: [pt(0, context === 'walk' ? 0 : -8), pt(count + 1, context === 'walk' ? 16 : 10)], pad: 0, xTitle: K(`ctx.${context}.x`), yTitle: K(`ctx.${context}.y`), summary: 'contextGraph' });
  const at = ri(random, 0, count - 1);
  let answer: number;
  let values: Record<string, string | number>;
  let wrong: number;
  if (variant === 'read') {
    answer = ys[at];
    values = { x: xs[at] };
    wrong = xs[at];
  } else if (variant === 'greatest') {
    const best = Math.max(...ys);
    answer = xs[ys.indexOf(best)];
    values = {};
    wrong = best;
  } else {
    const other = (at + 1 + ri(random, 0, count - 2)) % count;
    const [from, to] = at < other ? [at, other] : [other, at];
    answer = ys[to] - ys[from];
    values = { x1: xs[from], x2: xs[to] };
    wrong = ys[to];
  }
  return make(ctx, 'contextGraph', {
    promptKey: Q(`ctx.${context}.${variant}`),
    promptValues: values,
    plane,
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(`ctx.${variant}`),
    explanationValues: { answer: display(String(answer)) },
    traps: dedupeTraps(wrong === null ? [] : [{ answer: String(wrong), messageKey: TR(`ctx.${variant}`) }], [String(answer)]),
    answerText: display(String(answer)),
  });
}

function matchDescription(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const x = nonZero(random, 6);
  let y = nonZero(random, 6);
  if (Math.abs(x) === Math.abs(y)) y = y > 0 ? y + 1 : y - 1;
  const target = pt(x, y);
  const others = [pt(y, x), pt(-x, y), pt(x, -y)];
  const points = [target, ...others];
  const order = shuffle(points.map((p, i) => ({ p, right: i === 0, kind: i })), random);
  const options: Option[] = order.map(({ right, kind }, i) => ({ id: LETTERS[i], right, why: right ? undefined : TR(kind === 1 ? 'swappedMove' : 'wrongSideOfAxis') }));
  const picked = choiceOf(options, random);
  return make(ctx, 'matchDescription', {
    promptKey: Q(`desc.${side(x, y)}`),
    promptValues: { h: Math.abs(x), v: Math.abs(y) },
    plane: planeFor({ points: order.map(({ p }, i) => dot(LETTERS[i], p)) }, undefined, { alsoFit: [pt(-7, -7), pt(7, 7)], summary: 'fourPoints' }),
    response: picked.response,
    explanationKey: X('desc'),
    explanationValues: { P: ptText(target), name: LETTERS[order.findIndex((o) => o.right)] },
    traps: picked.traps,
    answerText: LETTERS[order.findIndex((o) => o.right)],
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  validAxes,
  missingTick,
  pointsOnAxes,
  commonCoord,
  xVsY,
  readSparse,
  readFraction,
  missingCoordinate,
  compareCoords,
  scaleRead,
  tableToPoints,
  insideOutside,
  polygonVertices,
  completeRectSparse,
  completeTriangle,
  contextGraph,
  matchDescription,
  ...RELATION_BUILDERS,
};

export const readingUnit = defineAlgUnit({
  id: 'coordReading',
  prefix: PREFIX,
  unit: 'coordReading',
  families: READING_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const readingActivity = readingUnit.activity;
