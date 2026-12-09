/**
 * G7A-10, X4: rotation (a turn). A turn has a centre that does not move, an
 * angle and a direction, and every point stays the same distance from the
 * centre. Quarter, half and three-quarter turns about the origin and about
 * other grid points; finding the angle or the centre from a point and its
 * image; reversing a turn; the symmetry of a shape under turns; and combining
 * a turn with a flip. All arithmetic is exact, so the centre of a turn is
 * found exactly, and every shape with several valid answers accepts them all.
 */
import { add, mul, rat, sub } from '../rational';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptEq, type Pt } from '../plane/planeModel';
import { applyMotion, cornerCentre, inverseOf, motionsBetween, rotationCenter, sameCycle, sqDist, turnSymmetries, type Motion, type Turns } from '../transform/motionModel';
import { asymmetricShape, orientedRandomly, placeAnywhere, symmetricShape } from '../transform/shapes';
import { defineAlgUnit } from './algKit';
import { K, LETTERS, T, allInside, chance, choiceOf, fail, makeFor, multiOf, named, num, numeric, pick, pointAnswer, prime, randomMotion, retry, ri, scene, shapeAnswer, shuffle, ptT, turnKey, type Ctx, type Option } from './transKit';

const make = makeFor('transRotate');
const Q = (name: string): string => K(`rot.q.${name}`);
const X = (name: string): string => K(`rot.x.${name}`);

export const ROTATE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['quarterOrigin', 'directionPick', 'rotateShape', 'distanceCenter'],
  intermediate: ['offCenter', 'findAngle', 'findCenter', 'reversePre', 'symOrder'],
  advanced: ['sameDistance', 'symmetricTurns', 'diagnoseRot', 'composeRot', 'combined'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const ROTATE_SKILLS: Record<string, string> = {
  quarterOrigin: 'Rotate a point by a quarter, half or three-quarter turn about the origin (X4)',
  directionPick: 'Which turn takes the point to its image: direction matters (X4)',
  rotateShape: 'Rotate a shape about the origin (X4)',
  distanceCenter: 'The centre is fixed and every point keeps its distance from it (X4)',
  offCenter: 'Rotate about a centre that is not the origin (X4)',
  findAngle: 'Find the angle and direction from a point, its image and the centre (X4)',
  findCenter: 'Find the centre of a turn from a point and its image (X4)',
  reversePre: 'Undo a turn: the preimage of a point (X4)',
  symOrder: 'The smallest turn that maps a shape onto itself (X4)',
  sameDistance: 'Which points could be the image of a point under a turn about the origin (X4)',
  symmetricTurns: 'Every turn that maps a symmetric shape onto itself (X4)',
  diagnoseRot: 'Find the slip in a wrong rotation (X4)',
  composeRot: 'Two turns about one centre in a row (X4)',
  combined: 'A turn followed by a flip, and why the order matters (X4)',
};

const coord = (r: { n: number; d: number }): number => r.n / r.d;
const rotation = (center: Pt, turns: Turns): Motion => ({ kind: 'rotate', center, turns });
const turned = (p: Pt, center: Pt, turns: Turns): Pt => applyMotion(rotation(center, turns), p);
const ORIGIN = pt(0, 0);
const arc = (from: Pt, to: Pt) => ({ from, to, tone: 'accent' as const, dimension: true });

/** `turns` as the number of degrees counterclockwise, the way it is described in the wrong-answer notes. */
const opposite = (turns: Turns): Turns => (4 - turns) as Turns;

// --- basic ----------------------------------------------------------------------------------------------------------------

function quarterOrigin(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const turns = pick(random, [1, 2, 3] as const);
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const x = coord(p.x);
    const y = coord(p.y);
    if (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) return fail('keep the point off the axes and the diagonals');
    const image = turned(p, ORIGIN, turns);
    const answer = pointAnswer(image, [
      [turned(p, ORIGIN, opposite(turns)), T('wrongDirection')],
      [turns === 2 ? pt(-x, y) : pt(y, x), T(turns === 2 ? 'reflectedInstead' : 'swappedCoordinates')],
      [turns === 2 ? pt(x, -y) : pt(-x, -y), T(turns === 2 ? 'reflectedInstead' : 'halfTurnInstead')],
      [turns === 1 ? pt(-x, y) : turns === 3 ? pt(x, -y) : null, T('reflectedInstead')],
    ]);
    return make(ctx, 'quarterOrigin', {
      promptKey: Q('quarterOrigin'),
      promptValues: { P: named('P', p) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arc(ORIGIN, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: X(`quarterOrigin.t${turns}`),
      explanationValues: { P: ptT(p), Q: ptT(image) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

const TURN_IDS: Turns[] = [1, 2, 3];

function directionPick(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const turns = pick(random, TURN_IDS);
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    if (coord(p.x) === 0 && coord(p.y) === 0) return fail('the centre');
    const image = turned(p, ORIGIN, turns);
    const options: Option[] = TURN_IDS.map((t) => ({
      id: `t${t}`,
      labelKey: turnKey(t),
      right: ptEq(turned(p, ORIGIN, t), image),
      why: t === opposite(turns) && t !== 2 ? T('wrongDirection') : T('wrongAngle'),
    }));
    if (options.filter((o) => o.right).length !== 1) return fail('not exactly one turn');
    const picked = choiceOf(options, random);
    return make(ctx, 'directionPick', {
      promptKey: Q('directionPick'),
      promptValues: { P: named('P', p), Q: named(prime('P'), image) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X(`directionPick.t${turns}`),
      explanationValues: { P: ptT(p), Q: ptT(image) },
      traps: picked.traps,
      answerText: `t${turns}`,
    });
  });
}

function rotateShape(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const pre = placeAnywhere(random, orientedRandomly(random, asymmetricShape(random, ['triangle', 'quad', 'rightTriangle'], 3)), 6);
    const turns = pick(random, TURN_IDS);
    const img = pre.map((p) => turned(p, ORIGIN, turns));
    const names = LETTERS.slice(0, pre.length);
    const answer = shapeAnswer(img);
    return make(ctx, 'rotateShape', {
      promptKey: Q('rotateShape'),
      promptValues: { name: names.join('') },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ shapes: [{ poly: pre, tone: 'main', tint: true, names }], reveal: { shapes: [{ poly: img, tone: 'accent', names: names.map(prime) }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: X(`rotateShape.t${turns}`),
      explanationValues: {},
      traps: [],
      answerText: answer.answerText,
    });
  });
}

function distanceCenter(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const center = pt(ri(random, -3, 3), ri(random, -3, 3));
    const d = ri(random, 2, 5);
    const horizontal = chance(random);
    const sign = chance(random) ? 1 : -1;
    const p = horizontal ? pt(coord(center.x) + sign * d, coord(center.y)) : pt(coord(center.x), coord(center.y) + sign * d);
    const turns = pick(random, TURN_IDS);
    const image = turned(p, center, turns);
    if (!allInside([p, image, center], 8)) return fail('outside');
    // The squared distances really are equal: the model agrees with the claim.
    if (sqDist(center, p).n !== sqDist(center, image).n) return fail('distance changed');
    return make(ctx, 'distanceCenter', {
      promptKey: Q('distanceCenter'),
      promptValues: { C: named('C', center), P: named('P', p), d: String(d) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], center, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: numeric(rat(d), 'auto'),
      explanationKey: X('distanceCenter'),
      explanationValues: { d: String(d) },
      traps: [{ answer: String(2 * d), messageKey: T('distanceMovedNotFromCenter') }],
      answerText: String(d),
    });
  });
}

// --- intermediate -----------------------------------------------------------------------------------------------------------

/** A centre at whole numbers, or (when allowed) at two halves, so a turn of whole-number points stays on whole numbers. */
function pickCenter(random: () => number, halves: boolean): Pt {
  if (halves && chance(random, 0.4)) return pt(rat(2 * ri(random, -2, 1) + 1, 2), rat(2 * ri(random, -2, 1) + 1, 2));
  return pt(ri(random, -3, 3), ri(random, -3, 3));
}

function offCenter(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const center = pickCenter(random, difficulty === 'advanced');
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const turns = pick(random, TURN_IDS);
    if (ptEq(p, center)) return fail('the centre');
    const image = turned(p, center, turns);
    if (!allInside([p, image], 8)) return fail('outside');
    const aboutOrigin = turned(p, ORIGIN, turns);
    const answer = pointAnswer(image, [
      [aboutOrigin, T('usedOrigin')],
      [turned(p, center, opposite(turns)), T('wrongDirection')],
    ]);
    return make(ctx, 'offCenter', {
      promptKey: Q('offCenter'),
      promptValues: { P: named('P', p), C: named('C', center) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], center, reveal: { points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], segments: [arc(center, image)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: X('offCenter'),
      explanationValues: { P: ptT(p), C: ptT(center), Q: ptT(image), dx: num(sub(p.x, center.x)), dy: num(sub(p.y, center.y)) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function findAngle(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const center = pickCenter(random, false);
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const turns = pick(random, TURN_IDS);
    if (ptEq(p, center)) return fail('the centre');
    const image = turned(p, center, turns);
    if (!allInside([p, image], 8)) return fail('outside');
    const options: Option[] = TURN_IDS.map((t) => ({
      id: `t${t}`,
      labelKey: turnKey(t),
      right: ptEq(turned(p, center, t), image),
      why: t === opposite(turns) && t !== 2 ? T('wrongDirection') : T('wrongAngle'),
    }));
    if (options.filter((o) => o.right).length !== 1) return fail('not exactly one turn');
    const picked = choiceOf(options, random);
    return make(ctx, 'findAngle', {
      promptKey: Q('findAngle'),
      promptValues: { P: named('P', p), Q: named(prime('P'), image), C: named('C', center) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], center, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X(`findAngle.t${turns}`),
      explanationValues: { P: ptT(p), Q: ptT(image), C: ptT(center) },
      traps: picked.traps,
      answerText: `t${turns}`,
    });
  });
}

function findCenter(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const center = pickCenter(random, difficulty === 'advanced');
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const turns = pick(random, TURN_IDS);
    if (ptEq(p, center)) return fail('the centre');
    const image = turned(p, center, turns);
    if (!allInside([p, image], 8)) return fail('outside');
    const found = rotationCenter(p, image, turns);
    if (!found || !ptEq(found, center)) return fail('the solved centre is not the centre used');
    const whole = center.x.d === 1 && center.y.d === 1;
    const mid = pt(mul(rat(1, 2), add(p.x, image.x)), mul(rat(1, 2), add(p.y, image.y)));
    const answer = pointAnswer(center, [[turns === 2 ? null : mid, T('midpointOnlyHalfTurn')], [ORIGIN, T('centreNotOrigin')]]);
    return make(ctx, 'findCenter', {
      promptKey: Q('findCenter'),
      promptValues: { P: named('P', p), Q: named(prime('P'), image) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], reveal: { points: [{ id: 'C', at: center, label: 'C', ring: true, tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: { ...answer.response, tap: whole },
      explanationKey: X(turns === 2 ? 'findCenterHalf' : 'findCenter'),
      explanationValues: { P: ptT(p), Q: ptT(image), C: ptT(center) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function reversePre(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const center = difficulty === 'intermediate' && chance(random) ? ORIGIN : pickCenter(random, false);
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const turns = pick(random, TURN_IDS);
    if (ptEq(p, center)) return fail('the centre');
    const image = turned(p, center, turns);
    if (!allInside([p, image], 8)) return fail('outside');
    const back = applyMotion(inverseOf(rotation(center, turns)), image);
    if (!ptEq(back, p)) return fail('the inverse does not undo the turn');
    const answer = pointAnswer(p, [[turned(image, center, turns), T('turnedAgain')], [turned(p, center, opposite(turns)), T('turnedPreimage')]]);
    const originCase = ptEq(center, ORIGIN);
    return make(ctx, 'reversePre', {
      promptKey: Q(originCase ? 'reversePreOrigin' : 'reversePre'),
      promptValues: { Q: named(prime('P'), image), C: named('C', center) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: prime('P'), at: image, label: prime('P'), tone: 'accent' }], center: originCase ? undefined : center, reveal: { points: [{ id: 'P', at: p, label: 'P' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: X('reversePre'),
      explanationValues: { P: ptT(p), Q: ptT(image) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function symOrder(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const shape = symmetricShape(random, pick(random, ['square', 'rectangle', 'rhombus', 'parallelogram', 'isosceles', 'kite', 'trapezoid', 'house'] as const));
    const poly = placeAnywhere(random, shape.poly, 6);
    const symmetries = turnSymmetries(poly);
    if (symmetries.length !== shape.turns) return fail('model and construction disagree');
    const smallest = symmetries.length > 0 ? Math.min(...symmetries) * 90 : 360;
    const names = LETTERS.slice(0, poly.length);
    const wrongs: [number, string][] = [];
    if (smallest === 180) wrongs.push([90, 'quarterNeeded']);
    if (smallest === 360) wrongs.push([180, 'halfNeeded']);
    if (smallest === 90) wrongs.push([180, 'smallerExists']);
    return make(ctx, 'symOrder', {
      promptKey: Q('symOrder'),
      plane: scene({ shapes: [{ poly, tone: 'main', tint: true, names }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: numeric(rat(smallest), 'auto'),
      explanationKey: X(`symOrder.${smallest}`),
      explanationValues: {},
      traps: wrongs.map(([value, key]) => ({ answer: String(value), messageKey: T(key) })),
      answerText: String(smallest),
    });
  });
}

// --- advanced ---------------------------------------------------------------------------------------------------------------

/** Every point with whole coordinates, within 7 of the origin, at a given squared distance from the origin. */
function circlePoints(squared: number): Pt[] {
  const out: Pt[] = [];
  for (let x = -7; x <= 7; x += 1) for (let y = -7; y <= 7; y += 1) if (x * x + y * y === squared) out.push(pt(x, y));
  return out;
}

function sameDistance(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const squared = pick(random, [10, 13, 17, 25, 26, 29, 34, 50]);
    const onCircle = circlePoints(squared);
    if (onCircle.length < 4) return fail('few points on the circle');
    const a = pick(random, onCircle);
    const others = shuffle(
      onCircle.filter((q) => !ptEq(q, a)),
      random,
    );
    // Wrong places: same row or column as a, or a neighbour on a different circle.
    const near: Pt[] = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1]]) {
      const q = pt(coord(a.x) + dx, coord(a.y) + dy);
      if (sqDist(ORIGIN, q).n !== squared && allInside([q], 7)) near.push(q);
    }
    const chosen = shuffle([...others.slice(0, ri(random, 1, 2)), ...shuffle(near, random).slice(0, 5)], random).slice(0, 5);
    const tags = LETTERS.slice(1);
    const options = chosen.map((q, i) => ({ id: tags[i], right: sqDist(ORIGIN, q).n === squared }));
    if (!options.some((o) => o.right) || options.every((o) => o.right)) return fail('need some right and some wrong');
    const picked = multiOf(options, random);
    return make(ctx, 'sameDistance', {
      promptKey: Q('sameDistance'),
      promptValues: { A: named('A', a) },
      plane: scene({ points: [{ id: 'A', at: a, label: 'A', tone: 'accent' }, ...chosen.map((q, i) => ({ id: tags[i], at: q, label: tags[i] }))], center: ORIGIN, centerLabel: 'O', alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X('sameDistance'),
      explanationValues: { A: ptT(a), sq: String(squared) },
      traps: [],
      answerText: picked.answerText,
    });
  });
}

function symmetricTurns(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const shape = symmetricShape(random, pick(random, ['square', 'rectangle', 'rhombus', 'parallelogram'] as const));
    const poly = placeAnywhere(random, shape.poly, 5);
    const center = cornerCentre(poly);
    const cases: { id: string; motion: Motion }[] = [
      { id: 'c1', motion: rotation(center, 1) },
      { id: 'c2', motion: rotation(center, 2) },
      { id: 'c3', motion: rotation(center, 3) },
      { id: 'corner', motion: rotation(poly[0], 2) },
    ];
    const options = cases.map((c) => ({ id: c.id, labelKey: K(`rot.symTurn.${c.id}`), right: sameCycle(poly, poly.map((p) => applyMotion(c.motion, p))) }));
    if (!options.some((o) => o.right) || options.every((o) => o.right)) return fail('degenerate options');
    const picked = multiOf(options, random);
    return make(ctx, 'symmetricTurns', {
      promptKey: Q('symmetricTurns'),
      plane: scene({ shapes: [{ poly, tone: 'main', tint: true, names: LETTERS.slice(0, poly.length) }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X(`symmetricTurns.${shape.name}`),
      explanationValues: {},
      traps: [],
      answerText: picked.answerText,
    });
  });
}

const ROT_SLIPS: { id: 'clockwise' | 'halfTurn' | 'swap' | 'negX'; motion: Motion }[] = [
  { id: 'clockwise', motion: rotation(ORIGIN, 3) },
  { id: 'halfTurn', motion: rotation(ORIGIN, 2) },
  { id: 'swap', motion: { kind: 'reflect', line: { kind: 'up', c: rat(0) } } },
  { id: 'negX', motion: { kind: 'reflect', line: { kind: 'v', c: rat(0) } } },
];

function diagnoseRot(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const x = coord(p.x);
    const y = coord(p.y);
    if (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) return fail('ambiguous point');
    const slip = pick(random, ROT_SLIPS);
    const said = applyMotion(slip.motion, p);
    const options: Option[] = ROT_SLIPS.map((s) => ({ id: s.id, labelKey: K(`rot.slip.${s.id}`), right: ptEq(applyMotion(s.motion, p), said), why: T('differentSlip') }));
    if (options.filter((o) => o.right).length !== 1) return fail('slip is not unique');
    const picked = choiceOf(options, random);
    const correct = turned(p, ORIGIN, 1);
    return make(ctx, 'diagnoseRot', {
      promptKey: Q('diagnoseRot'),
      promptValues: { P: named('P', p), Q: ptT(said) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X(`diagnoseRot.${slip.id}`),
      explanationValues: { P: ptT(p), said: ptT(said), correct: ptT(correct) },
      traps: picked.traps,
      answerText: slip.id,
    });
  });
}

function composeRot(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const center = pickCenter(random, false);
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    if (ptEq(p, center)) return fail('the centre');
    const first = pick(random, TURN_IDS);
    const second = pick(random, TURN_IDS);
    const middle = turned(p, center, first);
    const end = turned(middle, center, second);
    if (!allInside([p, middle, end], 8)) return fail('outside');
    const options: Option[] = [
      ...TURN_IDS.map((t) => ({ id: `t${t}`, labelKey: turnKey(t), right: ptEq(turned(p, center, t), end), why: T('addedWrong') })),
      { id: 'none', labelKey: K('common.turn.t0'), right: ptEq(p, end), why: T('addedWrong') },
    ];
    if (options.filter((o) => o.right).length !== 1) return fail('not exactly one result');
    const picked = choiceOf(options, random);
    const total = ((first + second) % 4) * 90;
    return make(ctx, 'composeRot', {
      promptKey: Q('composeRot'),
      promptValues: { P: named('P', p), C: named('C', center) },
      promptRefs: { first: { key: turnKey(first) }, second: { key: turnKey(second) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], center, reveal: { points: [{ id: prime('P'), at: middle, label: prime('P'), tone: 'alt' }, { id: `P″`, at: end, label: 'P″', tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: picked.response,
      explanationKey: X(total === 0 ? 'composeRotNone' : 'composeRot'),
      explanationValues: { first: String(first * 90), second: String(second * 90), total: String(total) },
      traps: picked.traps,
      answerText: options.find((o) => o.right)!.id,
    });
  });
}

function combined(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const turns = pick(random, [1, 3] as const);
    const axis = pick(random, ['x', 'y'] as const);
    const mirror: Motion = { kind: 'reflect', line: { kind: axis === 'x' ? 'h' : 'v', c: rat(0) } };
    const p = pt(ri(random, -6, 6), ri(random, -6, 6));
    const x = coord(p.x);
    const y = coord(p.y);
    if (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) return fail('ambiguous point');
    const middle = turned(p, ORIGIN, turns);
    const end = applyMotion(mirror, middle);
    const swapped = turned(applyMotion(mirror, p), ORIGIN, turns);
    if (ptEq(end, swapped)) return fail('the order does not matter here');
    const answer = pointAnswer(end, [[swapped, T('wrongOrder')], [middle, T('onlyTheTurn')], [applyMotion(mirror, p), T('onlyTheFlip')]]);
    return make(ctx, 'combined', {
      promptKey: Q(axis === 'x' ? 'combinedX' : 'combinedY'),
      promptValues: { P: named('P', p) },
      promptRefs: { turn: { key: turnKey(turns) } },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], line: mirror.kind === 'reflect' ? mirror.line : undefined, reveal: { points: [{ id: prime('P'), at: middle, label: prime('P'), tone: 'alt' }, { id: 'P″', at: end, label: 'P″', tone: 'accent' }] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'turn' }),
      response: answer.response,
      explanationKey: X('combined'),
      explanationValues: { P: ptT(p), M: ptT(middle), E: ptT(end), S: ptT(swapped) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

void motionsBetween;
void randomMotion;

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  quarterOrigin,
  directionPick,
  rotateShape,
  distanceCenter,
  offCenter,
  findAngle,
  findCenter,
  reversePre,
  symOrder,
  sameDistance,
  symmetricTurns,
  diagnoseRot,
  composeRot,
  combined,
};

export const rotateUnit = defineAlgUnit({
  id: 'transRotation',
  prefix: 'transUnit.rot',
  unit: 'transRotate',
  families: ROTATE_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const rotateActivity = rotateUnit.activity;
