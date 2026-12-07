/**
 * G7A-01, segment lengths on the coordinate plane (C26 to C34, C52, C53).
 * A length is a count of units: the absolute difference of the one coordinate
 * that changes along a horizontal or vertical segment. The generators keep the
 * three ideas apart: the coordinate (a place), the signed change (a movement
 * with a direction) and the length (how far, never negative). A diagonal
 * segment is only ever met to say "this is neither horizontal nor vertical".
 */
import { abs, add, cmp, eq, rat, sub, type Rational } from '../rational';
import { display } from '../exprTree';
import type { Random } from '../generatorKit';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { encodePoints, pt, ptEq, ptText, segmentKind, segmentLength, type Direction, type Pt } from '../plane/planeModel';
import { par } from './mulDivKit';
import { choiceOf, defineAlgUnit, type Option } from './algKit';
import { K, dedupeTraps, dot, fmt, fractional, makeFor, multiOf, named, numeric, pick, planeFor, ri, riNot, type Ctx } from './planeKit';

const PREFIX = 'coordUnit.seg';
const make = makeFor('coordSegments');
const Q = (name: string): string => K(`seg.q.${name}`);
const X = (name: string): string => K(`seg.x.${name}`);
const TR = (name: string): string => K(`seg.trap.${name}`);

export const SEGMENT_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['segKind', 'countGrid', 'lengthCoords', 'lengthReversed', 'countGrid', 'lengthCoords'],
  intermediate: ['lengthSignsZero', 'lengthScaled', 'lengthFraction', 'equalLengths', 'missingCoordOne', 'segKind'],
  advanced: ['endpointFromLength', 'allEndpoints', 'missingCoordAll', 'impossibleCount', 'compareNoCalc', 'displacement'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const SEGMENT_SKILLS: Record<string, string> = {
  segKind: 'Is a segment horizontal, vertical or neither (C26)',
  countGrid: 'Length of a drawn horizontal or vertical segment by counting units, not tick marks (C27, C28)',
  lengthCoords: 'Length from the coordinates of the endpoints, no grid (C29)',
  lengthReversed: 'The length of BA equals the length of AB; length is never negative (C29)',
  lengthSignsZero: 'Lengths with endpoints of different signs or at zero (C52, C53)',
  lengthScaled: 'Length on axes whose tick marks are worth more than 1 (C30)',
  lengthFraction: 'Length with fractional or decimal coordinates (C11, C29)',
  equalLengths: 'Which segments have the same length as AB (C31)',
  missingCoordOne: 'A missing endpoint coordinate from the length and the direction (C32)',
  endpointFromLength: 'The endpoint from a start, a length and a direction (C33)',
  allEndpoints: 'Every endpoint a given length from a point along an axis-parallel segment (C34)',
  missingCoordAll: 'Every possible value of the missing coordinate (C32, C34)',
  impossibleCount: 'How many points fit; zero when the constraints cannot hold together (C34)',
  compareNoCalc: 'Which of two segments is longer (C31)',
  displacement: 'Coordinate, signed change and length are three different things (C29)',
};

type Orient = 'h' | 'v';
const orient = (random: Random): Orient => (random() < 0.5 ? 'h' : 'v');

/** A segment along one axis: the coordinate that changes runs from `u1` to `u2`, the other stays at `f`. */
function seg(o: Orient, u1: Rational | number, u2: Rational | number, f: Rational | number): [Pt, Pt] {
  const a = typeof u1 === 'number' ? rat(u1) : u1;
  const b = typeof u2 === 'number' ? rat(u2) : u2;
  const fixed = typeof f === 'number' ? rat(f) : f;
  return o === 'h' ? [{ x: a, y: fixed }, { x: b, y: fixed }] : [{ x: fixed, y: a }, { x: fixed, y: b }];
}

const changing = (o: Orient, p: Pt): Rational => (o === 'h' ? p.x : p.y);
const lengthOf = (a: Pt, b: Pt): Rational => {
  const length = segmentLength(a, b);
  if (!length) throw new Error('not axis-parallel');
  return length;
};
const axisName = (o: Orient): string => (o === 'h' ? 'x' : 'y');

/** `|7 − 3| = 4`: the one line of working. */
const working = (o: Orient, a: Pt, b: Pt): string => {
  const length = lengthOf(a, b);
  return display(`|${par(changing(o, b))} − ${par(changing(o, a))}| = ${fmt(length)}`);
};

const dimension = (a: Pt, b: Pt) => ({ segments: [{ from: a, to: b, label: '', tone: 'accent' as const, dimension: true }] });
const mainSegment = (a: Pt, b: Pt) => ({ from: a, to: b, tone: 'main' as const });

// --- basic ------------------------------------------------------------------------------------------------------------------

function segKind(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const kind = pick(random, difficulty === 'basic' ? (['horizontal', 'vertical', 'neither', 'horizontal', 'vertical'] as const) : (['neither', 'horizontal', 'vertical', 'neither'] as const));
  const lim = difficulty === 'basic' ? 7 : 6;
  const lo = difficulty === 'basic' ? 0 : -lim;
  let a: Pt;
  let b: Pt;
  const u1 = ri(random, lo, lim);
  const u2 = riNot(random, lo, lim, [u1]);
  if (kind === 'horizontal') [a, b] = seg('h', u1, u2, ri(random, lo, lim));
  else if (kind === 'vertical') [a, b] = seg('v', u1, u2, ri(random, lo, lim));
  else {
    a = pt(ri(random, lo, lim - 2), ri(random, lo, lim - 2));
    b = pt(riNot(random, lo, lim, [Number(a.x.n)]), riNot(random, lo, lim, [Number(a.y.n)]));
  }
  if (segmentKind(a, b) !== kind) throw new Error('segment kind mismatch');
  const options: Option[] = (['horizontal', 'vertical', 'neither'] as const).map((id) => ({
    id,
    labelKey: K(`seg.kind.${id}`),
    right: id === kind,
    why: id === kind ? undefined : K(`seg.trap.kind.${kind}.${id}`),
  }));
  const picked = choiceOf(options, random);
  return make(ctx, 'segKind', {
    promptKey: Q('segKind'),
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [mainSegment(a, b)] }, undefined, { zero: difficulty !== 'basic' || lo < 0, summary: 'segKind' }),
    response: picked.response,
    explanationKey: X(`segKind.${kind}`),
    explanationValues: { A: named('A', a), B: named('B', b) },
    traps: picked.traps,
    answerText: kind,
  });
}

function countGrid(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const u1 = ri(random, 0, 7);
  const len = ri(random, 2, 8);
  const flip = random() < 0.4;
  const [a, b] = seg(o, flip ? u1 + len : u1, flip ? u1 : u1 + len, ri(random, 0, 8));
  const answer = rat(len);
  return make(ctx, 'countGrid', {
    promptKey: Q('countGrid'),
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [mainSegment(a, b)] }, dimension(a, b), { zero: true, summary: 'countGrid' }),
    response: numeric(answer, 'auto'),
    explanationKey: X('countGrid'),
    explanationValues: { A: named('A', a), B: named('B', b), len },
    steps: [working(o, a, b)],
    traps: dedupeTraps([{ answer: String(len + 1), messageKey: TR('countTicks') }], [String(len)]),
    answerText: String(len),
  });
}

function lengthCoords(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const u1 = ri(random, 1, 9);
  const u2 = riNot(random, 1, 14, [u1]);
  const [a, b] = seg(o, u1, u2, ri(random, 1, 9));
  const len = lengthOf(a, b);
  return make(ctx, 'lengthCoords', {
    promptKey: Q('lengthCoords'),
    promptValues: { A: named('A', a), B: named('B', b) },
    response: numeric(len, 'auto'),
    explanationKey: X(o === 'h' ? 'coordsH' : 'coordsV'),
    explanationValues: { A: named('A', a), B: named('B', b), len: fmt(len) },
    steps: [working(o, a, b)],
    traps: dedupeTraps(
      [
        { answer: fmt(add(rat(u1), rat(u2))), messageKey: TR('addedCoords') },
        { answer: fmt(sub(rat(u2), rat(u1))), messageKey: TR('negative') },
      ],
      [fmt(len)],
    ),
    answerText: fmt(len),
  });
}

function lengthReversed(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const small = ri(random, 1, 8);
  const big = ri(random, small + 2, 14);
  const [a, b] = seg(o, big, small, ri(random, 1, 9));
  const len = lengthOf(a, b);
  const asked = random() < 0.5 ? 'BA' : 'AB';
  return make(ctx, 'lengthReversed', {
    promptKey: Q('lengthReversed'),
    promptValues: { A: named('A', a), B: named('B', b), seg: asked },
    response: numeric(len, 'auto'),
    explanationKey: X('reversed'),
    explanationValues: { len: fmt(len), seg: asked },
    steps: [working(o, a, b)],
    traps: dedupeTraps([{ answer: fmt(sub(changing(o, b), changing(o, a))), messageKey: TR('negative') }], [fmt(len)]),
    answerText: fmt(len),
  });
}

// --- intermediate ----------------------------------------------------------------------------------------------------------

function lengthSignsZero(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const kind = pick(random, ['opposite', 'opposite', 'zero', 'both-negative'] as const);
  let u1: number;
  let u2: number;
  if (kind === 'opposite') {
    u1 = -ri(random, 1, 8);
    u2 = ri(random, 1, 8);
  } else if (kind === 'zero') {
    u1 = 0;
    u2 = riNot(random, -9, 9, [0]);
  } else {
    u1 = -ri(random, 1, 4);
    u2 = -ri(random, 5, 9);
  }
  if (random() < 0.5) [u1, u2] = [u2, u1];
  const [a, b] = seg(o, u1, u2, ri(random, -6, 6));
  const len = lengthOf(a, b);
  const diff = abs(sub(abs(rat(u1)), abs(rat(u2))));
  return make(ctx, 'lengthSignsZero', {
    promptKey: Q('lengthSignsZero'),
    promptValues: { A: named('A', a), B: named('B', b) },
    response: numeric(len, 'auto'),
    explanationKey: kind === 'opposite' ? X('crossZero') : X('sameSideOrZero'),
    explanationValues: { A: named('A', a), B: named('B', b), len: fmt(len), axis: axisName(o), p: fmt(abs(rat(u1))), q: fmt(abs(rat(u2))) },
    steps: [working(o, a, b)],
    traps: dedupeTraps(
      [
        { answer: fmt(diff), messageKey: TR('subtractedMagnitudes') },
        { answer: fmt(sub(rat(u2), rat(u1))), messageKey: TR('negative') },
      ],
      [fmt(len)],
    ),
    answerText: fmt(len),
  });
}

function lengthScaled(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const step = pick(random, [2, 5, 10]);
  const k1 = ri(random, -3, 3);
  const k2 = riNot(random, -4, 5, [k1]);
  const fixedK = ri(random, -3, 4);
  const [a, b] = seg(o, k1 * step, k2 * step, fixedK * step);
  const len = lengthOf(a, b);
  const squares = Math.abs(k2 - k1);
  return make(ctx, 'lengthScaled', {
    promptKey: Q('lengthScaled'),
    plane: planeFor({ points: [dot('A', a), dot('B', b)], segments: [mainSegment(a, b)] }, dimension(a, b), { step, grid: random() < 0.5 ? 'full' : 'ticks', summary: 'lengthScaled' }),
    response: numeric(len, 'auto'),
    explanationKey: X('scaled'),
    explanationValues: { step, squares, len: fmt(len) },
    steps: [display(`${squares} × ${step} = ${fmt(len)}`)],
    traps: dedupeTraps([{ answer: String(squares), messageKey: TR('countSquares') }], [fmt(len)]),
    answerText: fmt(len),
  });
}

function lengthFraction(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const u1 = fractional(random, 4, pick(random, ['half', 'tenth'] as const));
  let u2 = random() < 0.5 ? rat(ri(random, -4, 5)) : fractional(random, 5, 'half');
  if (eq(u1, u2)) u2 = add(u2, rat(2));
  const [a, b] = seg(o, u1, u2, ri(random, -5, 5));
  const len = lengthOf(a, b);
  return make(ctx, 'lengthFraction', {
    promptKey: Q('lengthFraction'),
    promptValues: { A: named('A', a), B: named('B', b) },
    response: numeric(len, 'auto'),
    explanationKey: X('fraction'),
    explanationValues: { len: fmt(len) },
    steps: [working(o, a, b)],
    traps: dedupeTraps(
      [
        { answer: fmt(abs(sub(abs(u1), abs(u2)))), messageKey: TR('subtractedMagnitudes') },
        { answer: fmt(sub(changing(o, b), changing(o, a))), messageKey: TR('negative') },
      ],
      [fmt(len)],
    ),
    answerText: fmt(len),
  });
}

function equalLengths(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const target = ri(random, 3, 9);
  const o = orient(random);
  const start = ri(random, -5, 2);
  const [a, b] = seg(o, start, start + target, ri(random, -4, 4));
  const label = (name: string, p: Pt, q: Pt): string => display(`${name}: ${ptText(p)} → ${ptText(q)}`);
  const made: { text: string; right: boolean; id: string }[] = [];
  const names = ['C', 'D', 'E', 'F', 'G'];
  const lengths = [target, target, target + 1, target - 1, target + 2, target * 2].filter((v) => v > 0);
  const chosen = [lengths[0], lengths[1], ...lengths.slice(2, 5)].slice(0, 5);
  const used = new Set<string>();
  chosen.forEach((length, index) => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const oo = orient(random);
      const s = ri(random, -6, 3);
      const f = ri(random, -5, 5);
      const reversed = random() < 0.5;
      const [p, q] = seg(oo, reversed ? s + length : s, reversed ? s : s + length, f);
      const text = label(names[index], p, q);
      const key = `${ptText(p)}${ptText(q)}`;
      if (used.has(key) || (ptEq(p, a) && ptEq(q, b))) continue;
      used.add(key);
      made.push({ id: names[index], text, right: eq(lengthOf(p, q), rat(target)) });
      return;
    }
    throw new Error('could not place a segment');
  });
  const { response, answerText } = multiOf(made.map((m) => ({ id: m.id, label: m.text, right: m.right })), random);
  return make(ctx, 'equalLengths', {
    promptKey: Q('equalLengths'),
    promptValues: { A: named('A', a), B: named('B', b) },
    response,
    explanationKey: X('equalLengths'),
    explanationValues: { len: target },
    traps: [],
    answerText,
  });
}

function missingCoordOne(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const dir = pick(random, o === 'h' ? (['right', 'left'] as const) : (['up', 'down'] as const));
  const start = ri(random, -6, 6);
  const len = ri(random, 2, 9);
  const end = dir === 'right' || dir === 'up' ? start + len : start - len;
  const f = ri(random, -5, 5);
  const known = o === 'h' ? { A: `A(${start}, ${f})`, B: `B(?, ${f})` } : { A: `A(${f}, ${start})`, B: `B(${f}, ?)` };
  return make(ctx, 'missingCoordOne', {
    promptKey: Q(`missingOne.${dir}`),
    promptValues: { A: known.A, B: known.B, len, axis: axisName(o) },
    response: numeric(rat(end), 'auto'),
    explanationKey: X('missingOne'),
    explanationValues: { len, axis: axisName(o), value: end, other: dir === 'right' || dir === 'up' ? fmt(start - len) : fmt(start + len) },
    steps: [display(`${start} ${dir === 'right' || dir === 'up' ? '+' : '−'} ${len} = ${end}`)],
    traps: dedupeTraps(
      [{ answer: String(dir === 'right' || dir === 'up' ? start - len : start + len), messageKey: TR('wrongDirection') }, { answer: String(len), messageKey: TR('lengthAsCoordinate') }],
      [String(end)],
    ),
    answerText: String(end),
  });
}

// --- advanced -------------------------------------------------------------------------------------------------------------

const DIRECTION_KEY: Record<Direction, string> = { horizontal: 'h', vertical: 'v', right: 'right', left: 'left', up: 'up', down: 'down', any: 'any' };

function endpointFromLength(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const dir = pick(random, ['right', 'left', 'up', 'down'] as const);
  const len = ri(random, 2, 7);
  const p = pt(ri(random, -4, 4), ri(random, -4, 4));
  const dx = dir === 'right' ? len : dir === 'left' ? -len : 0;
  const dy = dir === 'up' ? len : dir === 'down' ? -len : 0;
  const q = pt(add(p.x, rat(dx)), add(p.y, rat(dy)));
  const alt = pt(add(p.x, rat(-dx)), add(p.y, rat(-dy)));
  return make(ctx, 'endpointFromLength', {
    promptKey: Q(`endpoint.${DIRECTION_KEY[dir]}`),
    promptValues: { P: named('P', p), len },
    plane: planeFor({ points: [dot('P', p)] }, { points: [dot('Q', q, { tone: 'accent' })] }, { alsoFit: [q, alt, pt(add(p.x, rat(len)), p.y), pt(sub(p.x, rat(len)), p.y), pt(p.x, add(p.y, rat(len))), pt(p.x, sub(p.y, rat(len)))], summary: 'endpoint' }),
    response: { type: 'points', mode: 'one', rule: { kind: 'axisParallel', from: p, length: rat(len), direction: dir }, example: [q], tap: true },
    explanationKey: X('endpoint'),
    explanationValues: { P: named('P', p), Q: named('Q', q), len },
    traps: [{ answer: encodePoints([alt]), messageKey: TR('oppositeDirection'), values: { len } }],
    answerText: ptText(q),
  });
}

function allEndpoints(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const len = ri(random, 2, 6);
  const p = pt(ri(random, -3, 4), ri(random, -3, 4));
  const kind = pick(random, ['any', 'any', 'horizontal', 'vertical'] as const);
  const all: Pt[] = [];
  if (kind !== 'vertical') all.push(pt(add(p.x, rat(len)), p.y), pt(sub(p.x, rat(len)), p.y));
  if (kind !== 'horizontal') all.push(pt(p.x, add(p.y, rat(len))), pt(p.x, sub(p.y, rat(len))));
  return make(ctx, 'allEndpoints', {
    promptKey: Q(`allEndpoints.${DIRECTION_KEY[kind]}`),
    promptValues: { P: named('P', p), len },
    plane: planeFor({ points: [dot('P', p)] }, { points: all.map((q, i) => dot(`Q${i + 1}`, q, { tone: 'accent' })) }, { alsoFit: all, summary: 'allEndpoints' }),
    response: { type: 'points', mode: 'set', solutions: all, example: all },
    explanationKey: X(`allEndpoints.${DIRECTION_KEY[kind]}`),
    explanationValues: { P: named('P', p), len, list: all.map(ptText).join('  ') },
    traps: [],
    answerText: all.map(ptText).join(' '),
  });
}

function missingCoordAll(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const start = ri(random, -5, 5);
  const len = ri(random, 2, 8);
  const f = ri(random, -5, 5);
  const known = o === 'h' ? { A: `A(${start}, ${f})`, B: `B(?, ${f})` } : { A: `A(${f}, ${start})`, B: `B(${f}, ?)` };
  const solutions = [rat(start + len), rat(start - len)];
  return make(ctx, 'missingCoordAll', {
    promptKey: Q('missingAll'),
    promptValues: { A: known.A, B: known.B, len, axis: axisName(o) },
    response: { type: 'set', solutions, style: 'auto' },
    explanationKey: X('missingAll'),
    explanationValues: { len, axis: axisName(o), p: start + len, q: start - len },
    steps: [display(`${start} + ${len} = ${start + len}`), display(`${start} − ${len} = ${start - len}`)],
    traps: [],
    answerText: `${start + len}, ${start - len}`,
  });
}

function impossibleCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const len = ri(random, 2, 7);
  const p = pt(ri(random, -3, 3), ri(random, -3, 3));
  const candidates = [add(p.x, rat(len)), sub(p.x, rat(len))];
  const variant = pick(random, ['equals', 'equals', 'greater', 'less'] as const);
  let answer: number;
  let conditionText: string;
  let extra: number;
  if (variant === 'equals') {
    // About half of these ask for an x that no endpoint has: the constraints cannot both hold.
    const possible = random() < 0.45;
    extra = possible ? Number(pick(random, candidates).n) : riNot(random, -9, 9, candidates.map((c) => c.n));
    answer = candidates.filter((c) => eq(c, rat(extra))).length;
    conditionText = 'equals';
  } else {
    extra = ri(random, Number(p.x.n) - len - 1, Number(p.x.n) + len + 1);
    const test = (c: Rational): boolean => (variant === 'greater' ? cmp(c, rat(extra)) > 0 : cmp(c, rat(extra)) < 0);
    answer = candidates.filter(test).length;
    conditionText = variant;
  }
  return make(ctx, 'impossibleCount', {
    promptKey: Q(`impossible.${conditionText}`),
    promptValues: { P: named('P', p), len, x: extra, y: fmt(p.y) },
    response: numeric(rat(answer), 'auto'),
    explanationKey: X(answer === 0 ? 'impossibleNone' : 'impossibleSome'),
    explanationValues: { p: fmt(candidates[0]), q: fmt(candidates[1]), count: answer, x: extra },
    traps: dedupeTraps([{ answer: '2', messageKey: TR('ignoredCondition') }], [String(answer)]),
    answerText: String(answer),
  });
}

function compareNoCalc(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const lenAB = ri(random, 3, 10);
  const startAB = ri(random, -6, 0);
  const verdict = pick(random, ['AB', 'CD', 'equal', 'AB', 'CD'] as const);
  const lenCD = verdict === 'equal' ? lenAB : verdict === 'AB' ? ri(random, 1, lenAB - 1) : ri(random, lenAB + 1, lenAB + 5);
  const startCD = ri(random, -7, 2);
  const [a, b] = seg(o, startAB, startAB + lenAB, ri(random, -5, 5));
  const reversed = random() < 0.5;
  const [c, d] = seg(o, reversed ? startCD + lenCD : startCD, reversed ? startCD : startCD + lenCD, ri(random, -5, 5));
  const options: Option[] = (['AB', 'CD', 'equal'] as const).map((id) => ({
    id,
    labelKey: K(`seg.compare.${id}`),
    right: id === verdict,
    why: id === verdict ? undefined : K(`seg.trap.compare.${id}`),
  }));
  const picked = choiceOf(options, random);
  return make(ctx, 'compareNoCalc', {
    promptKey: Q('compare'),
    promptValues: { A: named('A', a), B: named('B', b), C: named('C', c), D: named('D', d) },
    response: picked.response,
    explanationKey: X('compare'),
    explanationValues: { ab: lenAB, cd: lenCD },
    steps: [working(o, a, b), working(o, c, d)],
    traps: picked.traps,
    answerText: verdict,
  });
}

function displacement(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const o = orient(random);
  const from = ri(random, 1, 9);
  const to = from > 4 ? ri(random, -4, from - 2) : ri(random, from + 2, 12);
  const [a, b] = seg(o, from, to, ri(random, -4, 4));
  const change = to - from;
  const len = Math.abs(change);
  return make(ctx, 'displacement', {
    promptKey: Q(`displacement.${axisName(o)}`),
    promptValues: { A: named('A', a), B: named('B', b) },
    response: numeric(rat(change), 'auto'),
    explanationKey: X('displacement'),
    explanationValues: { change: display(String(change)), len, axis: axisName(o) },
    steps: [display(`${par(rat(to))} − ${par(rat(from))} = ${change}`), display(`|${change}| = ${len}`)],
    traps: dedupeTraps([{ answer: String(len), messageKey: TR('lengthNotChange') }, { answer: String(to), messageKey: TR('coordinateNotChange') }], [String(change)]),
    answerText: display(String(change)),
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  segKind,
  countGrid,
  lengthCoords,
  lengthReversed,
  lengthSignsZero,
  lengthScaled,
  lengthFraction,
  equalLengths,
  missingCoordOne,
  endpointFromLength,
  allEndpoints,
  missingCoordAll,
  impossibleCount,
  compareNoCalc,
  displacement,
};

export const segmentUnit = defineAlgUnit({
  id: 'coordSegments',
  prefix: PREFIX,
  unit: 'coordSegments',
  families: SEGMENT_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const segmentsActivity = segmentUnit.activity;
