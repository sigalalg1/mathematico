/**
 * G7A-10, X3: reflection (a flip). A point and its image are the same
 * perpendicular distance from the mirror line on opposite sides, and a point on
 * the mirror is fixed. Mirror lines are the axes, lines like x = 3 that do not
 * pass through the origin, and the two grid diagonals. Reflecting points and
 * shapes, finding the mirror line, completing a symmetric shape, counting axes
 * of symmetry, diagnosing the usual slips and combining two reflections.
 */
import { formatRational, mul, rat, sub, toNumber } from '../rational';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptEq, type Pt } from '../plane/planeModel';
import { applyMotion, cornerCentre, isAxis, motionsBetween, symmetryAxes, type MirrorLine, type Motion } from '../transform/motionModel';
import { asymmetricShape, orientedRandomly, placeAnywhere, symmetricShape } from '../transform/shapes';
import { defineAlgUnit } from './algKit';
import { K, LETTERS, T, allInside, chance, choiceOf, fail, makeFor, mathLine, multiOf, named, num, numeric, pick, pointAnswer, prime, randomMotion, retry, ri, scene, setAnswer, shapeAnswer, shuffle, ptT, type Ctx, type Option } from './transKit';

const make = makeFor('transReflect');
const Q = (name: string): string => K(`rf.q.${name}`);
const X = (name: string): string => K(`rf.x.${name}`);

export const REFLECT_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['reflectAxis', 'fixedPoints', 'mirrorShape', 'distanceMirror'],
  intermediate: ['offAxis', 'findMirror', 'diagonal', 'completeSym', 'mirrorShape'],
  advanced: ['axesCount', 'multiAxes', 'diagnoseReflect', 'composeReflect', 'findMirror'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const REFLECT_SKILLS: Record<string, string> = {
  reflectAxis: 'Reflect a point in the x-axis or the y-axis (X3)',
  fixedPoints: 'Points on the mirror line do not move (X3)',
  mirrorShape: 'Reflect a shape: corner by corner (X3)',
  distanceMirror: 'A point and its image are the same distance from the mirror (X3)',
  offAxis: 'A mirror line that does not pass through the origin (X3)',
  findMirror: 'Find the mirror line from a point and its image (X3)',
  diagonal: 'Reflect in the diagonal y = x or y = -x (X3)',
  completeSym: 'Complete a shape that is symmetric about a line (X3)',
  axesCount: 'Count the axes of symmetry of a shape (X3)',
  multiAxes: 'Which lines are axes of symmetry, every one accepted (X3)',
  diagnoseReflect: 'Find the slip in a wrong reflection (X3)',
  composeReflect: 'Two reflections in a row (X3)',
};

const reflect = (line: MirrorLine): Motion => ({ kind: 'reflect', line });
const reflected = (p: Pt, line: MirrorLine): Pt => applyMotion(reflect(line), p);
const coord = (r: { n: number; d: number }): number => r.n / r.d;
const AXES: { name: 'yAxis' | 'xAxis'; line: MirrorLine }[] = [
  { name: 'yAxis', line: { kind: 'v', c: rat(0) } },
  { name: 'xAxis', line: { kind: 'h', c: rat(0) } },
];

/** The second prime: the image of an image, P″. */
const DOUBLE_PRIME = '″';

const arrowTo =(from: Pt, to: Pt) => ({ from, to, tone: 'accent' as const, dimension: true });

// --- basic ----------------------------------------------------------------------------------------------------------------

function reflectAxis(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const axis = pick(random, AXES);
  const p = retry(() => {
    const x = ri(random, -7, 7);
    const y = ri(random, -7, 7);
    return x === 0 || y === 0 || Math.abs(x) === Math.abs(y) ? fail('keep the point off the axes and the diagonals') : pt(x, y);
  });
  const image = reflected(p, axis.line);
  const answer = pointAnswer(image, [
    [axis.name === 'yAxis' ? pt(coord(p.x), -coord(p.y)) : pt(-coord(p.x), coord(p.y)), T('wrongAxis')],
    [pt(-coord(p.x), -coord(p.y)), T('bothSigns')],
    [pt(coord(p.y), coord(p.x)), T('swappedCoordinates')],
  ]);
  return make(ctx, 'reflectAxis', {
    promptKey: Q(`reflectAxis.${axis.name}`),
    promptValues: { P: named('P', p) },
    plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line: axis.line, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arrowTo(p, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
    response: answer.response,
    explanationKey: X(`reflectAxis.${axis.name}`),
    explanationValues: { P: ptT(p), Q: ptT(image) },
    traps: answer.traps,
    answerText: answer.answerText,
  });
}

function fixedPoints(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const kind = pick(random, difficulty === 'basic' ? (['h', 'v'] as const) : (['h', 'v', 'up', 'down'] as const));
    const line: MirrorLine = { kind, c: rat(difficulty === 'basic' ? ri(random, -3, 3) : ri(random, -3, 3)) };
    const onLine = ri(random, 1, 2);
    const points: Pt[] = [];
    const along = (t: number): Pt => {
      switch (line.kind) {
        case 'h':
          return pt(t, coord(line.c));
        case 'v':
          return pt(coord(line.c), t);
        case 'up':
          return pt(t, t + coord(line.c));
        case 'down':
          return pt(t, coord(line.c) - t);
      }
    };
    while (points.length < onLine) {
      const p = along(ri(random, -5, 5));
      if (!points.some((q) => ptEq(p, q))) points.push(p);
    }
    while (points.length < 5) {
      const p = pt(ri(random, -6, 6), ri(random, -6, 6));
      if (!points.some((q) => ptEq(p, q))) points.push(p);
    }
    if (!allInside(points, 7)) return fail('outside');
    const order = shuffle(points, random);
    const options = order.map((p, i) => ({ id: LETTERS[i], right: ptEq(applyMotion(reflect(line), p), p) }));
    if (!options.some((o) => o.right) || options.every((o) => o.right)) return fail('degenerate');
    const picked = multiOf(options, random);
    return make(ctx, 'fixedPoints', {
      promptKey: Q('fixedPoints'),
      promptValues: { line: mathLine(line) },
      plane: scene({ points: order.map((p, i) => ({ id: LETTERS[i], at: p, label: LETTERS[i] })), line, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: picked.response,
      explanationKey: X('fixedPoints'),
      explanationValues: { line: mathLine(line) },
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function mirrorShape(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const pre = placeAnywhere(random, orientedRandomly(random, asymmetricShape(random, ['triangle', 'quad', 'rightTriangle'], 3)), 6);
    const motion = randomMotion(random, 'reflect', pre, { limit: 8, clear: true, atOrigin: difficulty === 'basic', diagonals: difficulty !== 'basic', halves: difficulty === 'advanced' });
    if (motion.kind !== 'reflect') return fail('not a reflection');
    const img = pre.map((p) => applyMotion(motion, p));
    const names = LETTERS.slice(0, pre.length);
    const answer = shapeAnswer(img);
    return make(ctx, 'mirrorShape', {
      promptKey: Q('mirrorShape'),
      promptValues: { name: names.join(''), line: mathLine(motion.line) },
      plane: scene({ shapes: [{ poly: pre, tone: 'main', tint: true, names }], line: motion.line, reveal: { shapes: [{ poly: img, tone: 'accent', names: names.map(prime) }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: answer.response,
      explanationKey: X('mirrorShape'),
      explanationValues: { line: mathLine(motion.line) },
      traps: [],
      answerText: answer.answerText,
    });
  });
}

function distanceMirror(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const vertical = chance(random);
    const c = ri(random, -3, 3);
    const d = ri(random, 1, 5) * (chance(random) ? 1 : -1);
    const p = vertical ? pt(c + d, ri(random, -5, 5)) : pt(ri(random, -5, 5), c + d);
    const line: MirrorLine = { kind: vertical ? 'v' : 'h', c: rat(c) };
    const image = reflected(p, line);
    if (!allInside([p, image], 8)) return fail('outside');
    const half = Math.abs(d);
    const answer = 2 * half;
    return make(ctx, 'distanceMirror', {
      promptKey: Q('distanceMirror'),
      promptValues: { P: named('P', p), line: mathLine(line), d: String(half) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arrowTo(p, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: numeric(rat(answer), 'auto'),
      explanationKey: X('distanceMirror'),
      explanationValues: { d: String(half), answer: String(answer) },
      traps: [{ answer: String(half), messageKey: T('onlyHalfTheGap') }],
      answerText: String(answer),
    });
  });
}

// --- intermediate ---------------------------------------------------------------------------------------------------------

function offAxis(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const vertical = chance(random);
    const half = difficulty !== 'basic' && chance(random, 0.4);
    const c = half ? rat(2 * ri(random, -3, 2) + 1, 2) : rat(ri(random, -4, 4) || 2);
    const line: MirrorLine = { kind: vertical ? 'v' : 'h', c };
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const image = reflected(p, line);
    if (!allInside([p, image], 8) || ptEq(p, image)) return fail('outside or fixed');
    const cNum = coord(c);
    const wrongAxis = vertical ? pt(-coord(p.x), coord(p.y)) : pt(coord(p.x), -coord(p.y));
    const landed = vertical ? pt(cNum, coord(p.y)) : pt(coord(p.x), cNum);
    const slip = vertical ? pt(coord(p.x) + 2 * cNum, coord(p.y)) : pt(coord(p.x), coord(p.y) + 2 * cNum);
    const answer = pointAnswer(image, [
      [wrongAxis, T('usedTheAxis')],
      [landed, T('stoppedAtMirror')],
      [slip, T('wrongWayRound')],
    ]);
    return make(ctx, 'offAxis', {
      promptKey: Q('offAxis'),
      promptValues: { P: named('P', p), line: mathLine(line) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arrowTo(p, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: answer.response,
      explanationKey: X(vertical ? 'offAxisV' : 'offAxisH'),
      explanationValues: { P: ptT(p), Q: ptT(image), c: num(c), twoC: formatRational(mul(rat(2), c)).replace('-', '−') },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function findMirror(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const diagonals = difficulty === 'advanced';
    const kind = pick(random, diagonals ? (['up', 'down'] as const) : (['h', 'v'] as const));
    const line: MirrorLine = { kind, c: rat(ri(random, -3, 3)) };
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const q = reflected(p, line);
    if (!allInside([p, q], 8) || ptEq(p, q)) return fail('outside or fixed');
    // Every grid mirror line that carries p to q (a single point has exactly one).
    const lines = motionsBetween([p], [q]).filter((m): m is Extract<Motion, { kind: 'reflect' }> => m.kind === 'reflect').map((m) => m.line);
    if (lines.length !== 1) return fail('the mirror line is not unique');
    const right = lines[0];
    const decoys: MirrorLine[] = [];
    const tryAdd = (candidate: MirrorLine) => {
      if (ptEq(reflected(p, candidate), q)) return;
      if (decoys.some((d) => d.kind === candidate.kind && toNumber(d.c) === toNumber(candidate.c))) return;
      decoys.push(candidate);
    };
    if (diagonals) {
      tryAdd({ kind: right.kind === 'up' ? 'down' : 'up', c: right.c });
      tryAdd({ kind: right.kind, c: sub(right.c, rat(1)) });
      tryAdd({ kind: right.kind, c: sub(right.c, rat(-1)) });
      tryAdd({ kind: 'v', c: rat(0) });
    } else {
      tryAdd({ kind: right.kind, c: sub(right.c, rat(1)) });
      tryAdd({ kind: right.kind, c: sub(right.c, rat(-1)) });
      tryAdd({ kind: right.kind === 'v' ? 'h' : 'v', c: right.c });
      tryAdd({ kind: right.kind, c: rat(right.kind === 'v' ? coord(p.x) : coord(p.y)) });
    }
    const options: Option[] = shuffle([right, ...decoys.slice(0, 3)], random).map((candidate) => ({
      id: mathLine(candidate),
      right: ptEq(reflected(p, candidate), q),
      why: T('notTheMiddle'),
    }));
    if (options.filter((o) => o.right).length !== 1 || options.length < 4) return fail('options');
    const picked = choiceOf(options, random);
    return make(ctx, 'findMirror', {
      promptKey: Q('findMirror'),
      promptValues: { P: named('P', p), Q: named(prime('P'), q) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: q, label: prime('P'), tone: 'accent' }], reveal: undefined, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: picked.response,
      explanationKey: X(diagonals ? 'findMirrorDiag' : 'findMirror'),
      explanationValues: { line: mathLine(right), P: ptT(p), Q: ptT(q) },
      traps: picked.traps,
      answerText: mathLine(right),
    });
  });
}

function diagonal(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const kind = pick(random, ['up', 'down'] as const);
    const c = difficulty === 'basic' || random() < 0.5 ? 0 : ri(random, -3, 3);
    const line: MirrorLine = { kind, c: rat(c) };
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const image = reflected(p, line);
    if (!allInside([p, image], 8) || ptEq(p, image)) return fail('outside or fixed');
    const x = coord(p.x);
    const y = coord(p.y);
    const answer = pointAnswer(image, [
      [pt(-x, y), T('usedTheAxis')],
      [pt(x, -y), T('usedTheAxis')],
      [pt(-x, -y), T('bothSigns')],
      [reflected(p, { kind: kind === 'up' ? 'down' : 'up', c: rat(c) }), T('wrongDiagonal')],
    ]);
    return make(ctx, 'diagonal', {
      promptKey: Q('diagonal'),
      promptValues: { P: named('P', p), line: mathLine(line) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arrowTo(p, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: answer.response,
      explanationKey: X(kind === 'up' ? (c === 0 ? 'diagonalUp' : 'diagonalUpC') : c === 0 ? 'diagonalDown' : 'diagonalDownC'),
      explanationValues: { P: ptT(p), Q: ptT(image), c: num(c) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function completeSym(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const vertical = chance(random);
    const c = ri(random, -2, 2);
    const k = ri(random, 2, 3);
    const top = ri(random, 2, 5);
    const ys: number[] = [];
    let y = top - 1;
    for (let i = 0; i < k; i += 1) {
      ys.push(y);
      y -= ri(random, 1, 2);
    }
    const bottom = y - 1;
    const depth = (): number => ri(random, 1, 3);
    const offs = ys.map((yy) => ({ a: depth(), y: yy }));
    // The on-mirror corners sit above and below the others, so the half is a simple shape.
    const half = [{ a: 0, y: top }, ...offs, { a: 0, y: bottom }];
    const toPt = (a: number, yy: number, side: 1 | -1): Pt => (vertical ? pt(c + side * a, yy) : pt(yy, c + side * a));
    const poly = half.map(({ a, y: yy }) => toPt(a, yy, -1));
    const missing = offs.map(({ a, y: yy }) => toPt(a, yy, 1));
    // No three corners of the half on one line (every corner is a real corner).
    const collinear = poly.some((b, i) => {
      const a = poly[(i + poly.length - 1) % poly.length];
      const d = poly[(i + 1) % poly.length];
      return (coord(b.x) - coord(a.x)) * (coord(d.y) - coord(a.y)) === (coord(b.y) - coord(a.y)) * (coord(d.x) - coord(a.x));
    });
    if (collinear || !allInside([...poly, ...missing], 8)) return fail('degenerate half');
    const line: MirrorLine = { kind: vertical ? 'v' : 'h', c: rat(c) };
    const answer = setAnswer(missing);
    // Each missing corner is the reflection of a drawn one, checked by the model.
    if (!missing.every((m, i) => ptEq(m, reflected(poly[i + 1], line)))) return fail('construction disagrees with the model');
    return make(ctx, 'completeSym', {
      promptKey: Q('completeSym'),
      promptValues: { line: mathLine(line), n: String(missing.length) },
      plane: scene({ shapes: [{ poly, tone: 'main', tint: true }], line, reveal: { points: missing.map((m, i) => ({ id: `M${i + 1}`, at: m, label: `M${i + 1}`, tone: 'accent' as const })) }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: answer.response,
      explanationKey: X('completeSym'),
      explanationValues: { line: mathLine(line) },
      traps: [],
      answerText: answer.answerText,
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

function axesCount(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const shape = symmetricShape(random);
    const poly = placeAnywhere(random, shape.poly, 6);
    const count = symmetryAxes(poly).length;
    if (count !== shape.axes) return fail('model and construction disagree');
    const names = LETTERS.slice(0, poly.length);
    const diagonalsTrap = shape.name === 'rectangle' ? 4 : shape.name === 'parallelogram' ? 2 : null;
    return make(ctx, 'axesCount', {
      promptKey: Q('axesCount'),
      plane: scene({ shapes: [{ poly, tone: 'main', tint: true, names }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'shapes' }),
      response: numeric(rat(count), 'auto'),
      explanationKey: X(`axesCount.${shape.name}`),
      explanationValues: { count: String(count) },
      traps: diagonalsTrap === null || diagonalsTrap === count ? [] : [{ answer: String(diagonalsTrap), messageKey: T('diagonalsAreNotAxes') }],
      answerText: String(count),
    });
  });
}

function multiAxes(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const shape = symmetricShape(random, pick(random, ['rectangle', 'square', 'rhombus', 'isosceles', 'kite', 'rightIsosceles', 'house', 'trapezoid', 'parallelogram'] as const));
    const poly = placeAnywhere(random, shape.poly, 6);
    const centre = cornerCentre(poly);
    const cx = coord(centre.x);
    const cy = coord(centre.y);
    // Lines through the centre of the corners, and decoys moved off it by one; only lines at whole or half values are drawn.
    const wanted: [MirrorLine['kind'], number][] = [['v', cx], ['h', cy], ['up', cy - cx], ['down', cy + cx], ['v', cx + 1], ['h', cy - 1]];
    const pool: MirrorLine[] = wanted.filter(([kind, c]) => Number.isInteger(kind === 'v' || kind === 'h' ? 2 * c : c)).map(([kind, c]) => ({ kind, c: rat(Math.round(2 * c), 2) }));
    const chosen = shuffle(pool, random).slice(0, 4);
    const options = chosen.map((line) => ({ id: mathLine(line), label: mathLine(line), right: isAxis(poly, line) }));
    if (options.length < 3 || !options.some((o) => o.right) || options.every((o) => o.right)) return fail('degenerate options');
    const picked = multiOf(options, random);
    return make(ctx, 'multiAxes', {
      promptKey: Q('multiAxes'),
      plane: scene({ shapes: [{ poly, tone: 'main', tint: true, names: LETTERS.slice(0, poly.length) }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X('multiAxes'),
      explanationValues: {},
      traps: [],
      answerText: picked.answerText,
    });
  });
}

const SLIPS: { id: 'wrongAxis' | 'halfTurn' | 'swap' | 'swapNeg'; motion: Motion }[] = [
  { id: 'wrongAxis', motion: reflect({ kind: 'h', c: rat(0) }) },
  { id: 'halfTurn', motion: { kind: 'rotate', center: pt(0, 0), turns: 2 } },
  { id: 'swap', motion: reflect({ kind: 'up', c: rat(0) }) },
  { id: 'swapNeg', motion: reflect({ kind: 'down', c: rat(0) }) },
];

function diagnoseReflect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    if (coord(p.x) === 0 || coord(p.y) === 0 || Math.abs(coord(p.x)) === Math.abs(coord(p.y))) return fail('ambiguous point');
    const slip = pick(random, SLIPS);
    const said = applyMotion(slip.motion, p);
    const correct = reflected(p, { kind: 'v', c: rat(0) });
    if (ptEq(said, correct)) return fail('not a slip');
    // Each offered reason is true when applying it to P really gives what the student wrote; exactly one does.
    const options: Option[] = SLIPS.map((s) => ({ id: s.id, labelKey: K(`rf.slip.${s.id}`), right: ptEq(applyMotion(s.motion, p), said), why: T('differentSlip') }));
    if (options.filter((o) => o.right).length !== 1) return fail('slip is not unique');
    const picked = choiceOf(options, random);
    return make(ctx, 'diagnoseReflect', {
      promptKey: Q('diagnoseReflect'),
      promptValues: { P: named('P', p), Q: ptT(said) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line: { kind: 'v', c: rat(0) }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: picked.response,
      explanationKey: X(`diagnoseReflect.${slip.id}`),
      explanationValues: { P: ptT(p), said: ptT(said), correct: ptT(correct) },
      traps: picked.traps,
      answerText: slip.id,
    });
  });
}

function composeReflect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const parallel = chance(random);
    const p = pt(ri(random, -5, 5), ri(random, -5, 5));
    let first: MirrorLine;
    let second: MirrorLine;
    if (parallel) {
      const vertical = chance(random);
      const a = ri(random, -3, 3);
      const b = ri(random, -3, 3);
      if (a === b) return fail('same line');
      first = { kind: vertical ? 'v' : 'h', c: rat(a) };
      second = { kind: vertical ? 'v' : 'h', c: rat(b) };
    } else {
      first = { kind: 'v', c: rat(0) };
      second = { kind: 'h', c: rat(0) };
    }
    const middle = reflected(p, first);
    const end = reflected(middle, second);
    if (!allInside([p, middle, end], 8) || ptEq(p, end)) return fail('outside or fixed');
    const answer = pointAnswer(end, [
      [middle, T('onlyFirstReflection')],
      [reflected(p, second), T('onlySecondReflection')],
    ]);
    return make(ctx, 'composeReflect', {
      promptKey: Q(parallel ? 'composeParallel' : 'composeAxes'),
      promptValues: { P: named('P', p), m1: mathLine(first), m2: mathLine(second) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line: first, reveal: { points: [{ id: prime('P'), at: middle, label: prime('P'), tone: 'alt' }, { id: `P${DOUBLE_PRIME}`, at: end, label: `P${DOUBLE_PRIME}`, tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'mirror' }),
      response: answer.response,
      explanationKey: X(parallel ? 'composeParallel' : 'composeAxes'),
      explanationValues: { P: ptT(p), M: ptT(middle), E: ptT(end), m1: mathLine(first), m2: mathLine(second), shift: `${num(sub(end.x, p.x))}, ${num(sub(end.y, p.y))}` },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}


const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  reflectAxis,
  fixedPoints,
  mirrorShape,
  distanceMirror,
  offAxis,
  findMirror,
  diagonal,
  completeSym,
  axesCount,
  multiAxes,
  diagnoseReflect,
  composeReflect,
};

export const reflectUnit = defineAlgUnit({
  id: 'transReflection',
  prefix: 'transUnit.rf',
  unit: 'transReflect',
  families: REFLECT_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const reflectActivity = reflectUnit.activity;
