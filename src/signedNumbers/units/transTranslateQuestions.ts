/**
 * G7A-10, X2: translation (a slide). Every point of a shape moves by the same
 * vector, without turning or flipping, so lengths, angles and the way round are
 * kept. Image and preimage on the coordinate plane, reading a shift from a pair
 * of points, shapes that cross the axes, the inverse and the composition of
 * shifts, and telling a slide from a flip or a turn.
 */
import { rat, sub } from '../rational';
import type { SignedDifficulty, SignedQuestion } from '../question';
import { pt, quadrantOf, ROMAN, type Pt } from '../plane/planeModel';
import { applyMotion, kindsBetween, orientation, type Motion } from '../transform/motionModel';
import { asymmetricShape, orientedRandomly, placeAnywhere } from '../transform/shapes';
import { defineAlgUnit } from './algKit';
import { K, LETTERS, T, allInside, chance, choiceOf, fail, makeFor, moveKey, multiOf, named, numeric, pick, pointAnswer, prime, PRIME, randomMotion, retry, ri, scene, shapeAnswer, shuffle, vectorAnswer, ptT, num, type Ctx, type Option } from './transKit';

const make = makeFor('transTranslate');
const Q = (name: string): string => K(`tr.q.${name}`);
const X = (name: string): string => K(`tr.x.${name}`);

export const TRANSLATE_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['imagePoint', 'readVector', 'imageShape', 'pickTranslation'],
  intermediate: ['preimage', 'inferShift', 'crossAxes', 'classifyOne', 'imageShape'],
  advanced: ['inverseShift', 'composeShifts', 'consistent', 'translateProps', 'crossAxes'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const TRANSLATE_SKILLS: Record<string, string> = {
  imagePoint: 'The image of a point after a shift right/left and up/down (X2)',
  readVector: 'Read the shift from a point and its image (X2)',
  imageShape: 'The corners of a shape after a shift (X2)',
  pickTranslation: 'Which picture is a slide, not a flip or a turn (X2)',
  preimage: 'The preimage: undo the shift (X2)',
  inferShift: 'Infer the shift from a point and its image (X2)',
  crossAxes: 'A shape that crosses the axes: where do its corners land (X2)',
  classifyOne: 'Is this picture a slide, a flip or a turn (X2)',
  inverseShift: 'The inverse shift, found from one pair of points (X2)',
  composeShifts: 'Two shifts in a row are one shift (X2)',
  consistent: 'Can one slide do both of these (X2)',
  translateProps: 'What a slide keeps and what it never does (X2)',
};

const ri2 = ri;

/** A shift of at least one unit in each direction (or one direction only), in whole units. */
function shift(random: () => number, hard: boolean): [number, number] {
  return retry(() => {
    const dx = ri2(random, -5, 5);
    const dy = ri2(random, -5, 5);
    if (dx === 0 && dy === 0) return fail('no shift');
    if (hard && (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) return fail('want a proper diagonal shift');
    return [dx, dy] as [number, number];
  });
}

const vec = (dx: number, dy: number): Motion => ({ kind: 'translate', dx: rat(dx), dy: rat(dy) });
const shiftPoint = (p: Pt, dx: number, dy: number): Pt => applyMotion(vec(dx, dy), p);
const coord = (value: { n: number; d: number }): number => value.n / value.d;

function pointAndImage(random: () => number, hard: boolean): { p: Pt; dx: number; dy: number; q: Pt } {
  return retry(() => {
    const [dx, dy] = shift(random, hard);
    const p = pt(ri2(random, -6, 6), ri2(random, -6, 6));
    const q = shiftPoint(p, dx, dy);
    if (!allInside([p, q], 8)) return fail('outside the plane');
    return { p, dx, dy, q };
  });
}

const arrow = (from: Pt, to: Pt) => ({ from, to, tone: 'accent' as const, dimension: true });

// --- basic ----------------------------------------------------------------------------------------------------------------

function imagePoint(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const { p, dx, dy, q } = pointAndImage(random, difficulty === 'basic' ? false : true);
  const answer = pointAnswer(q, [
    [shiftPoint(p, dx, -dy), T('signOfShift')],
    [shiftPoint(p, dy, dx), T('swappedShift')],
    [shiftPoint(p, dx, 0), T('onlyOnePart')],
    [shiftPoint(p, 0, dy), T('onlyOnePart')],
  ]);
  const move = moveKey(dx, dy);
  return make(ctx, 'imagePoint', {
    promptKey: Q('imagePoint'),
    promptValues: { P: named('P', p), Q: prime('P') },
    promptRefs: { move },
    plane: scene({ points: [{ id: 'P', at: p, label: 'P' }], reveal: { points: [{ id: prime('P'), at: q, label: prime('P'), tone: 'accent' }], segments: [arrow(p, q)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'point' }),
    response: answer.response,
    explanationKey: X('imagePoint'),
    explanationValues: { P: ptT(p), Q: ptT(q), dx: num(dx), dy: num(dy) },
    traps: answer.traps,
    answerText: answer.answerText,
  });
}

function shiftOption(dx: number, dy: number, right: boolean, why?: string): Option {
  const move = moveKey(dx, dy);
  return { id: `${dx},${dy}`, labelKey: move.key, labelValues: move.values, right, why };
}

function readVector(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const { p, dx, dy, q } = pointAndImage(random, true);
    const options = [shiftOption(dx, dy, true), shiftOption(dy, dx, false, T('swappedShift')), shiftOption(dx, -dy, false, T('signOfShift')), shiftOption(-dx, dy, false, T('signOfShift'))];
    const ids = new Set(options.map((o) => o.id));
    if (ids.size !== 4) return fail('options not distinct');
    const picked = choiceOf(options, random);
    return make(ctx, 'readVector', {
      promptKey: Q('readVector'),
      promptValues: { P: named('P', p), Q: named(prime('P'), q) },
      plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: q, label: prime('P'), tone: 'accent' }], segments: [arrow(p, q)], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'point' }),
      response: picked.response,
      explanationKey: X('readVector'),
      explanationValues: { x1: num(coord(p.x)), x2: num(coord(q.x)), y1: num(coord(p.y)), y2: num(coord(q.y)), dx: num(dx), dy: num(dy) },
      traps: picked.traps,
      answerText: `${dx},${dy}`,
    });
  });
}

function shapeBefore(random: () => number, limit: number, kinds: ('triangle' | 'quad' | 'L' | 'rightTriangle')[] = ['triangle', 'quad', 'rightTriangle']): Pt[] {
  return placeAnywhere(random, orientedRandomly(random, asymmetricShape(random, kinds, 3)), limit);
}

function imageShape(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const pre = shapeBefore(random, 5);
    const [dx, dy] = shift(random, difficulty !== 'basic');
    const img = pre.map((p) => shiftPoint(p, dx, dy));
    if (!allInside(img, 8)) return fail('outside the plane');
    const names = LETTERS.slice(0, pre.length);
    const answer = shapeAnswer(img);
    return make(ctx, 'imageShape', {
      promptKey: Q('imageShape'),
      promptValues: { name: names.join('') },
      promptRefs: { move: moveKey(dx, dy) },
      plane: scene({
        shapes: [{ poly: pre, tone: 'main', tint: true, names }],
        reveal: { shapes: [{ poly: img, tone: 'accent', names: names.map(prime) }] },
        alsoFit: [pt(-8, -8), pt(8, 8)],
        summary: 'shapes',
      }),
      response: answer.response,
      explanationKey: X('imageShape'),
      explanationValues: { dx: num(dx), dy: num(dy) },
      traps: [],
      answerText: answer.answerText,
    });
  });
}

/** True when two shapes' bounding boxes are apart (so a picture of both is readable). */
const apart = (a: Pt[], b: Pt[]): boolean => {
  const box = (s: Pt[]) => ({ x1: Math.min(...s.map((p) => coord(p.x))), x2: Math.max(...s.map((p) => coord(p.x))), y1: Math.min(...s.map((p) => coord(p.y))), y2: Math.max(...s.map((p) => coord(p.y))) });
  const u = box(a);
  const v = box(b);
  return u.x2 < v.x1 || v.x2 < u.x1 || u.y2 < v.y1 || v.y2 < u.y1;
};

/** A shape with three pictures of it: one slid, one flipped, one turned. Returned in the order [slide, flip, turn]. */
function threePictures(random: () => number): { pre: Pt[]; images: Pt[][]; motions: Motion[] } {
  return retry(() => {
    const pre = shapeBefore(random, 6, ['triangle', 'quad', 'L', 'rightTriangle']);
    const motions: Motion[] = [randomMotion(random, 'translate', pre, { limit: 9 }), randomMotion(random, 'reflect', pre, { limit: 9, diagonals: true, clear: true }), randomMotion(random, 'rotate', pre, { limit: 9 })];
    const images = motions.map((m) => pre.map((p) => applyMotion(m, p)));
    const all = [pre, ...images];
    for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (!apart(all[i], all[j])) return fail('pictures overlap');
    return { pre, images, motions };
  }, 600);
}

function pickTranslation(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const ids = ['1', '2', '3'];
  const { pre, images, shuffledIndex, options } = retry(() => {
    const three = threePictures(random);
    const order = shuffle([0, 1, 2], random);
    const choices: Option[] = order.map((original, position) => {
      const right = kindsBetween(three.pre, three.images[original]).includes('translate');
      return { id: ids[position], right, why: right ? undefined : T(original === 1 ? 'flippedNotSlide' : 'turnedNotSlide') };
    });
    if (choices.filter((o) => o.right).length !== 1) return fail('exactly one picture must be a slide');
    return { ...three, shuffledIndex: order, options: choices };
  });
  const picked = choiceOf(options, random);
  const right = options.find((o) => o.right)!.id;
  return make(ctx, 'pickTranslation', {
    promptKey: Q('pickTranslation'),
    plane: scene({
      shapes: [{ poly: pre, label: 'F', tone: 'main', tint: true }, ...shuffledIndex.map((original, position) => ({ poly: images[original], label: ids[position], tone: 'alt' as const, tint: true }))],
      alsoFit: [pt(-9, -9), pt(9, 9)],
      summary: 'shapes',
    }),
    response: picked.response,
    explanationKey: X('pickTranslation'),
    explanationValues: { answer: right },
    traps: picked.traps,
    answerText: right,
  });
}

// --- intermediate ------------------------------------------------------------------------------------------------------------

function preimage(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { p, dx, dy, q } = pointAndImage(random, true);
  // The student sees the image and the shift, and must go back.
  const answer = pointAnswer(p, [
    [shiftPoint(q, dx, dy), T('wentForward')],
    [shiftPoint(q, dx, -dy), T('signOfShift')],
    [shiftPoint(q, -dy, -dx), T('swappedShift')],
  ]);
  return make(ctx, 'preimage', {
    promptKey: Q('preimage'),
    promptValues: { Q: named(prime('P'), q), P: 'P' },
    promptRefs: { move: moveKey(dx, dy) },
    plane: scene({ points: [{ id: prime('P'), at: q, label: prime('P'), tone: 'accent' }], reveal: { points: [{ id: 'P', at: p, label: 'P' }], segments: [arrow(p, q)] }, alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'point' }),
    response: answer.response,
    explanationKey: X('preimage'),
    explanationValues: { P: ptT(p), Q: ptT(q), dx: num(-dx), dy: num(-dy) },
    traps: answer.traps,
    answerText: answer.answerText,
  });
}

function inferShift(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const { p, dx, dy, q } = pointAndImage(random, true);
  const answer = vectorAnswer(pt(dx, dy), [
    [pt(dy, dx), T('swappedShift')],
    [pt(-dx, -dy), T('reversedShift')],
    [pt(dx, -dy), T('signOfShift')],
  ]);
  return make(ctx, 'inferShift', {
    promptKey: Q('inferShift'),
    promptValues: { P: named('P', p), Q: named(prime('P'), q) },
    plane: scene({ points: [{ id: 'P', at: p, label: 'P' }, { id: prime('P'), at: q, label: prime('P'), tone: 'accent' }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'point' }),
    response: answer.response,
    explanationKey: X('inferShift'),
    explanationValues: { dx: num(dx), dy: num(dy), x1: num(coord(p.x)), x2: num(coord(q.x)), y1: num(coord(p.y)), y2: num(coord(q.y)) },
    traps: answer.traps,
    answerText: answer.answerText,
  });
}

function crossAxes(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  return retry(() => {
    const pre = shapeBefore(random, 4, ['triangle', 'quad', 'rightTriangle']);
    const [dx, dy] = shift(random, true);
    const img = pre.map((p) => shiftPoint(p, dx, dy));
    if (!allInside(img, 8)) return fail('outside the plane');
    // The shape must really straddle an axis (or its image must), or there is nothing to learn from.
    const crosses = (s: Pt[]) => new Set(s.map((p) => Math.sign(coord(p.x)))).size > 1 || new Set(s.map((p) => Math.sign(coord(p.y)))).size > 1;
    if (!crosses(pre) && !crosses(img)) return fail('no axis is crossed');
    const quadrant = ri(random, 1, 4);
    const inImage = img.filter((p) => quadrantOf(p) === quadrant).length;
    const inOriginal = pre.filter((p) => quadrantOf(p) === quadrant).length;
    const onAxes = difficulty === 'advanced' && chance(random);
    const names = LETTERS.slice(0, pre.length);
    const answer = onAxes ? img.filter((p) => quadrantOf(p) === 0).length : inImage;
    const wrong = onAxes ? pre.filter((p) => quadrantOf(p) === 0).length : inOriginal;
    return make(ctx, 'crossAxes', {
      promptKey: Q(onAxes ? 'crossAxesOnAxis' : 'crossAxes'),
      promptValues: { name: names.join(''), quadrant: ROMAN[quadrant] },
      promptRefs: { move: moveKey(dx, dy) },
      plane: scene({
        shapes: [{ poly: pre, tone: 'main', tint: true, names }],
        reveal: { shapes: [{ poly: img, tone: 'accent', names: names.map(prime) }] },
        alsoFit: [pt(-8, -8), pt(8, 8)],
        summary: 'shapes',
      }),
      response: numeric(rat(answer), 'auto'),
      explanationKey: X(onAxes ? 'crossAxesOnAxis' : 'crossAxes'),
      explanationValues: { answer, quadrant: ROMAN[quadrant], list: img.map(ptT).join('  ') },
      traps: wrong === answer ? [] : [{ answer: String(wrong), messageKey: T('countedOriginal') }],
      answerText: String(answer),
    });
  });
}

function classifyOne(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const pre = shapeBefore(random, 6, ['triangle', 'quad', 'L', 'rightTriangle']);
    const kind = pick(random, ['translate', 'reflect', 'rotate'] as const);
    const motion = randomMotion(random, kind, pre, { limit: 9, diagonals: true, clear: true });
    const img = pre.map((p) => applyMotion(motion, p));
    if (!apart(pre, img) && kind !== 'translate') return fail('overlap');
    const kinds = kindsBetween(pre, img);
    if (kinds.length !== 1) return fail('ambiguous picture');
    const verdict = kinds[0] === 'translate' ? 'slide' : kinds[0] === 'reflect' ? 'flipped' : 'turned';
    const flip = orientation(pre) !== orientation(img);
    const options: Option[] = (['slide', 'flipped', 'turned'] as const).map((id) => ({
      id,
      labelKey: K(`tr.classify.${id}`),
      right: id === verdict,
      why: id === verdict ? undefined : T(id === 'slide' ? 'saidSlide' : id === 'flipped' ? 'saidFlipped' : 'saidTurned'),
    }));
    const picked = choiceOf(options, random);
    return make(ctx, 'classifyOne', {
      promptKey: Q('classifyOne'),
      plane: scene({ shapes: [{ poly: pre, label: 'F', tone: 'main', tint: true }, { poly: img, label: prime('F'), tone: 'alt', tint: true }], alsoFit: [pt(-9, -9), pt(9, 9)], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X(`classifyOne.${verdict}`),
      explanationValues: { flip: String(flip) },
      traps: picked.traps,
      answerText: verdict,
    });
  });
}

// --- advanced ----------------------------------------------------------------------------------------------------------------

function inverseShift(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const a = pointAndImage(random, true);
    const r = pt(ri2(random, -6, 6), ri2(random, -6, 6));
    const r2 = shiftPoint(r, a.dx, a.dy);
    if (!allInside([r, r2], 8)) return fail('outside the plane');
    const answer = pointAnswer(r, [
      [shiftPoint(r2, a.dx, a.dy), T('wentForward')],
      [shiftPoint(r2, a.dy, a.dx), T('swappedShift')],
    ]);
    return make(ctx, 'inverseShift', {
      promptKey: Q('inverseShift'),
      promptValues: { A: named('A', a.p), A2: named(prime('A'), a.q), B2: named(prime('B'), r2) },
      plane: scene({
        points: [{ id: 'A', at: a.p, label: 'A' }, { id: prime('A'), at: a.q, label: prime('A'), tone: 'accent' }, { id: prime('B'), at: r2, label: prime('B'), tone: 'accent' }],
        segments: [arrow(a.p, a.q)],
        reveal: { points: [{ id: 'B', at: r, label: 'B' }], segments: [arrow(r, r2)] },
        alsoFit: [pt(-8, -8), pt(8, 8)],
        summary: 'point',
      }),
      response: answer.response,
      explanationKey: X('inverseShift'),
      explanationValues: { dx: num(a.dx), dy: num(a.dy), B: ptT(r), B2: ptT(r2), back: `(${num(-a.dx)}, ${num(-a.dy)})` },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function composeShifts(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const [a, b] = shift(random, true);
    const [c, d] = shift(random, true);
    const sx = a + c;
    const sy = b + d;
    if (sx === 0 && sy === 0) return fail('they cancel');
    const answer = vectorAnswer(pt(sx, sy), [
      [pt(c, d), T('onlyLast')],
      [pt(a, b), T('onlyFirst')],
      [pt(a - c, b - d), T('subtracted')],
    ]);
    return make(ctx, 'composeShifts', {
      promptKey: Q('composeShifts'),
      promptRefs: { first: moveKey(a, b), second: moveKey(c, d) },
      response: answer.response,
      explanationKey: X('composeShifts'),
      explanationValues: { a: num(a), c: num(c), b: num(b), d: num(d), sx: num(sx), sy: num(sy) },
      traps: answer.traps,
      answerText: answer.answerText,
    });
  });
}

function consistent(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const [dx, dy] = shift(random, true);
    const a = pt(ri2(random, -6, 6), ri2(random, -6, 6));
    const b = pt(ri2(random, -6, 6), ri2(random, -6, 6));
    if (coord(a.x) === coord(b.x) && coord(a.y) === coord(b.y)) return fail('same point');
    const yes = chance(random);
    const a2 = shiftPoint(a, dx, dy);
    const b2 = yes ? shiftPoint(b, dx, dy) : shiftPoint(b, dx + (chance(random) ? 1 : -1), dy + (chance(random) ? 0 : 1));
    if (!allInside([a, b, a2, b2], 8)) return fail('outside the plane');
    // Decided by comparing the two shifts exactly.
    const sameVector = sub(b2.x, b.x).n * sub(a2.x, a.x).d === sub(a2.x, a.x).n * sub(b2.x, b.x).d && sub(b2.y, b.y).n * sub(a2.y, a.y).d === sub(a2.y, a.y).n * sub(b2.y, b.y).d;
    const options: Option[] = [
      { id: 'yes', labelKey: K('common.yes'), right: sameVector, why: sameVector ? undefined : T('differentShifts') },
      { id: 'no', labelKey: K('common.no'), right: !sameVector, why: sameVector ? T('sameShiftBoth') : undefined },
    ];
    const picked = choiceOf(options, random);
    const sa = sub(a2.x, a.x);
    const sb = sub(a2.y, a.y);
    const ta = sub(b2.x, b.x);
    const tb = sub(b2.y, b.y);
    return make(ctx, 'consistent', {
      promptKey: Q('consistent'),
      promptValues: { A: named('A', a), A2: named(prime('A'), a2), B: named('B', b), B2: named(prime('B'), b2) },
      plane: scene({
        points: [{ id: 'A', at: a, label: 'A' }, { id: 'B', at: b, label: 'B' }, { id: prime('A'), at: a2, label: prime('A'), tone: 'accent' }, { id: prime('B'), at: b2, label: prime('B'), tone: 'accent' }],
        segments: [arrow(a, a2), arrow(b, b2)],
        alsoFit: [pt(-8, -8), pt(8, 8)],
        summary: 'point',
      }),
      response: picked.response,
      explanationKey: X(sameVector ? 'consistentYes' : 'consistentNo'),
      explanationValues: { va: `(${num(sa)}, ${num(sb)})`, vb: `(${num(ta)}, ${num(tb)})` },
      traps: picked.traps,
      answerText: sameVector ? 'yes' : 'no',
    });
  });
}

/** Statements about a slide, each decided by checking a real shape and its image. */
function translateProps(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return retry(() => {
    const pre = shapeBefore(random, 5, ['triangle', 'quad', 'L', 'rightTriangle']);
    const [dx, dy] = shift(random, true);
    const img = pre.map((p) => shiftPoint(p, dx, dy));
    if (!allInside(img, 8)) return fail('outside the plane');
    const n = pre.length;
    const edge = (s: Pt[], i: number) => [coord(s[(i + 1) % n].x) - coord(s[i].x), coord(s[(i + 1) % n].y) - coord(s[i].y)];
    const parallelSame = pre.every((_p, i) => edge(pre, i)[0] === edge(img, i)[0] && edge(pre, i)[1] === edge(img, i)[1]);
    const statements = [
      { id: 'sameVector', right: pre.every((p, i) => coord(img[i].x) - coord(p.x) === dx && coord(img[i].y) - coord(p.y) === dy) },
      { id: 'sidesParallel', right: parallelSame },
      { id: 'orientation', right: orientation(pre) === orientation(img) },
      { id: 'fixedCorner', right: pre.some((p, i) => coord(p.x) === coord(img[i].x) && coord(p.y) === coord(img[i].y)) },
      { id: 'turned', right: !parallelSame },
    ].map((s) => ({ id: s.id, labelKey: K(`tr.props.${s.id}`), right: s.right }));
    if (!statements.some((s) => s.right) || statements.every((s) => s.right)) return fail('degenerate statements');
    const picked = multiOf(statements, random);
    const names = LETTERS.slice(0, n);
    return make(ctx, 'translateProps', {
      promptKey: Q('translateProps'),
      plane: scene({ shapes: [{ poly: pre, tone: 'main', tint: true, names }, { poly: img, tone: 'alt', tint: true, names: names.map(prime) }], alsoFit: [pt(-8, -8), pt(8, 8)], summary: 'shapes' }),
      response: picked.response,
      explanationKey: X('translateProps'),
      explanationValues: { dx: num(dx), dy: num(dy) },
      traps: [],
      answerText: picked.answerText,
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  imagePoint,
  readVector,
  imageShape,
  pickTranslation,
  preimage,
  inferShift,
  crossAxes,
  classifyOne,
  inverseShift,
  composeShifts,
  consistent,
  translateProps,
};

export const translateUnit = defineAlgUnit({
  id: 'transTranslation',
  prefix: 'transUnit.tr',
  unit: 'transTranslate',
  families: TRANSLATE_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const translateActivity = translateUnit.activity;
void PRIME;
