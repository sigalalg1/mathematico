/**
 * G7A-11, the area of a convex quadrilateral whose diagonals are perpendicular:
 * S = d1 d2 / 2. Splitting along one diagonal gives two triangles with that
 * diagonal as the common base and the two parts of the other diagonal as
 * heights, so the formula needs only the right angle: the diagonals do not
 * have to bisect each other. Kites and rhombuses use it; a rectangle that is
 * not a square, whose diagonals are not perpendicular, does not. Every
 * quadrilateral is built from its diagonals, so the picture has the stated
 * lengths, and `halfProductFits` decides exactly (with integer coordinates)
 * whether a given quadrilateral can use the formula.
 */
import { add, eq, mul, rat, sub } from '../rational';
import { display } from '../exprTree';
import type { AlgExprResponse, SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptText } from '../plane/planeModel';
import type { Raw } from '../polygons/polyBuild';
import type { AngleMark, SideMark } from '../polygons/polyModel';
import { diagonalQuad, halfProductFits, polygonArea, type XY } from '../area/areaModel';
import { defineAlgUnit, shown } from './algKit';
import { dot, planeFor } from './planeKit';
import {
  K,
  U,
  UNIT_PAIRS,
  SUMMARY,
  answer,
  area,
  asked,
  chance,
  choiceOf,
  claimChoice,
  figureOf,
  given,
  length,
  makeFor,
  named,
  num,
  pick,
  ri,
  rightAt,
  sound,
  traps,
  vertexNames,
  type Ctx,
  type Option,
} from './areaKit';

const make = makeFor('paDiag');
const Q = (name: string): string => K(`pd.q.${name}`);
const X = (name: string): string => K(`pd.x.${name}`);

export const PD_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['areaFromDiag', 'splitTriangles', 'applies', 'rhombusArea', 'missingDiag', 'coordDiag'],
  intermediate: ['kiteArea', 'checkClaim', 'bisect', 'compareQuad', 'squareDiag', 'decimalDiag', 'sailCost'],
  advanced: ['coordMissing', 'composite', 'algebraDiag', 'counterQuad', 'diagnose', 'insufficient'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const PD_SKILLS: Record<string, string> = {
  areaFromDiag: 'Area S = d1 d2 / 2 from two perpendicular diagonals (kite, rhombus or irregular)',
  splitTriangles: 'Split along a diagonal into two triangles: the formula comes from base times height',
  applies: 'Does the formula apply? Only if the diagonals are perpendicular',
  rhombusArea: 'Area of a rhombus from its diagonals',
  missingDiag: 'A missing diagonal from the area and the other diagonal',
  coordDiag: 'Area of a quadrilateral on a grid from its two diagonals',
  kiteArea: 'Area of a kite from its diagonals',
  checkClaim: 'Judge a claimed area: right, forgot the half, or the diagonals are not perpendicular',
  bisect: 'Perpendicular diagonals need not bisect each other',
  compareQuad: 'Compare the areas of two quadrilaterals from their diagonals',
  squareDiag: 'Area of a square from its diagonal, and the diagonal from the area',
  decimalDiag: 'Area with decimal diagonals',
  sailCost: 'A shade sail: fabric by area (half the product of the diagonals) plus cables along both diagonals, with the two prices',
  coordMissing: 'The missing vertex that gives a stated area, on a grid',
  composite: 'The rhombus joined by the midpoints of a rectangle, and the four corners',
  algebraDiag: 'Area of a quadrilateral with diagonals written with x',
  counterQuad: 'Which quadrilateral does not fit the formula (decided from coordinates)',
  diagnose: 'Find the mistake in a quadrilateral area',
  insufficient: 'Not enough information: no right angle stated for the diagonals',
};

const unitsOf = (random: () => number): { u: string; u2: string } => {
  const u = pick(random, UNIT_PAIRS);
  return { u, u2: U.sq(u) };
};

const turnAny = (random: () => number): number => Math.floor(random() * 360);

interface DiagSpec {
  l: number;
  r: number;
  u: number;
  d: number;
}

interface DiagNames {
  A: string;
  B: string;
  C: string;
  D: string;
  O: string;
}

const diagNames = (random: () => number): DiagNames => {
  const [A, B, C, D] = vertexNames(random, 4);
  return { A, B, C, D, O: 'O' };
};

/** Diagonal AC runs left to right (l left of the crossing O, r right of it); BD runs up (u) and down (d). */
function diagRaw(n: DiagNames, s: DiagSpec): Raw {
  return { [n.A]: [-s.l, 0], [n.B]: [0, s.u], [n.C]: [s.r, 0], [n.D]: [0, -s.d], [n.O]: [0, 0] };
}

/** Both diagonal labels, except one whose midpoint is the crossing (no free spot for it): the text states those. */
function diagGiven(n: DiagNames, s: DiagSpec): SideMark[] {
  const sides: SideMark[] = [];
  if (s.l !== s.r) sides.push(given(n.A, n.C, s.l + s.r));
  if (s.u !== s.d) sides.push(given(n.B, n.D, s.u + s.d));
  return sides;
}

interface DiagOptions {
  labels?: 'both' | 'none' | 'first' | 'second';
  d1Asked?: boolean;
  d2Asked?: boolean;
  ticks?: boolean;
  measures?: Parameters<typeof figureOf>[2]['measures'];
  turn?: number | false;
  notToScale?: boolean;
  angles?: AngleMark[];
  extraSides?: SideMark[];
}

function diagFigure(random: () => number, n: DiagNames, s: DiagSpec, options: DiagOptions) {
  const d1 = s.l + s.r;
  const d2 = s.u + s.d;
  const sides: SideMark[] = [];
  const labels = options.labels ?? 'both';
  // A diagonal whose midpoint is the crossing point has no free spot for its label (the other diagonal runs through it): the text states it.
  const d1Clear = s.l !== s.r;
  const d2Clear = s.u !== s.d;
  if (options.d1Asked) {
    if (d1Clear) sides.push(asked(n.A, n.C));
  } else if (d1Clear && (labels === 'both' || labels === 'first')) sides.push(given(n.A, n.C, d1));
  if (options.d2Asked) {
    if (d2Clear) sides.push(asked(n.B, n.D));
  } else if (d2Clear && (labels === 'both' || labels === 'second')) sides.push(given(n.B, n.D, d2));
  sides.push(...(options.extraSides ?? []));
  return figureOf(random, diagRaw(n, s), {
    outline: [n.A, n.B, n.C, n.D],
    segments: [{ a: n.A, b: n.C, dashed: true }, { a: n.B, b: n.D, dashed: true }],
    sides,
    angles: options.angles ?? [rightAt(n.O, n.C, n.B)],
    measures: options.measures,
    notToScale: options.notToScale,
    summary: SUMMARY('diagonals'),
  }, { turn: options.turn ?? turnAny(random) });
}

const kindOf = (random: () => number): 'kite' | 'rhombus' | 'irregular' => pick(random, ['kite', 'rhombus', 'irregular']);

/** Diagonal parts for a kite (AC bisected by BD), a rhombus (both bisected) or an irregular quadrilateral (neither). */
function specOf(random: () => number, kind: 'kite' | 'rhombus' | 'irregular', big = 12): DiagSpec {
  if (kind === 'rhombus') {
    const l = ri(random, 2, Math.floor(big / 2));
    const u = ri(random, 2, Math.floor(big / 2));
    return { l, r: l, u, d: u };
  }
  if (kind === 'kite') {
    const l = ri(random, 2, Math.floor(big / 2));
    const u = ri(random, 2, Math.floor(big / 2));
    return { l, r: l, u, d: u + ri(random, 1, 4) };
  }
  const l = ri(random, 2, Math.floor(big / 2));
  const u = ri(random, 2, Math.floor(big / 2));
  return { l, r: l + ri(random, 1, 3), u, d: u + ri(random, 1, 3) };
}

// --- basic -----------------------------------------------------------------------------------------------------------------

function areaFromDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random));
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const { u, u2 } = unitsOf(random);
    const value = rat(d1 * d2, 2);
    const figure = diagFigure(random, n, s, { measures: [area('ask', value, [[n.A, n.B, n.C, n.D]])] });
    return make(ctx, 'areaFromDiag', {
      promptKey: Q('areaFromDiag'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('areaFromDiag'),
      explanationValues: { d1, d2, product: d1 * d2, value: num(value), u2 },
      steps: [display(`${d1} × ${d2} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[d1 * d2, K('trap.forgotHalf')], [d1 + d2, K('trap.addedDiagonals')], [rat(d1 + d2, 2), K('trap.averagedDiagonals')]]),
      answerText: num(value),
    });
  });
}

function splitTriangles(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, pick(random, ['kite', 'irregular'] as const));
    const d1 = s.l + s.r;
    const upper = chance(random);
    const part = upper ? s.u : s.d;
    const { u, u2 } = unitsOf(random);
    const value = rat(d1 * part, 2);
    const tri = upper ? [n.A, n.B, n.C] : [n.A, n.D, n.C];
    const extra: SideMark[] = [given(n.O, upper ? n.B : n.D, part)];
    const figure = diagFigure(random, n, s, { labels: 'first', extraSides: extra, measures: [area('ask', value, [tri])] });
    return make(ctx, 'splitTriangles', {
      promptKey: Q('splitTriangles'),
      promptValues: { tri: tri.join(''), base: `${n.A}${n.C}`, height: `${n.O}${upper ? n.B : n.D}`, len1: d1, lenH: part, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('splitTriangles'),
      explanationValues: { d1, part, value: num(value), whole: num(rat(d1 * (s.u + s.d), 2)), u2 },
      steps: [display(`${d1} × ${part} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[d1 * part, K('trap.forgotHalf')], [rat(d1 * (s.u + s.d), 2), K('trap.wholeQuad')], [d1 + part, K('trap.addedDiagonals')]]),
      answerText: num(value),
    });
  });
}

/** Diagonals that cross at an angle `phi` (not a right angle): the quadrilateral is built from the angle. */
function slantedRaw(n: DiagNames, s: DiagSpec, phi: number): Raw {
  const rad = (phi * Math.PI) / 180;
  return { [n.A]: [-s.l, 0], [n.B]: [s.u * Math.cos(rad), s.u * Math.sin(rad)], [n.C]: [s.r, 0], [n.D]: [-s.d * Math.cos(rad), -s.d * Math.sin(rad)], [n.O]: [0, 0] };
}

function applies(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random), 10);
    const perpendicular = chance(random);
    const phi = pick(random, [55, 60, 65, 70, 110, 115, 120, 125]);
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const mark: AngleMark = perpendicular ? rightAt(n.O, n.C, n.B) : { at: n.O, from: n.C, to: n.B, value: phi, label: `${phi}°` };
    const raw = perpendicular ? diagRaw(n, s) : slantedRaw(n, s, phi);
    const figure = figureOf(random, raw, {
      outline: [n.A, n.B, n.C, n.D],
      segments: [{ a: n.A, b: n.C, dashed: true }, { a: n.B, b: n.D, dashed: true }],
      sides: diagGiven(n, s),
      angles: [mark],
      summary: SUMMARY('diagonals'),
    }, { turn: turnAny(random) });
    const picked = yesNoChoice(perpendicular, perpendicular ? 'trap.appliesButSaidNo' : 'trap.appliesSaidYes');
    return make(ctx, 'applies', {
      promptKey: Q('applies'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2 },
      poly: figure,
      response: picked.response,
      explanationKey: X(perpendicular ? 'appliesYes' : 'appliesNo'),
      explanationValues: { phi, d1, d2, value: num(rat(d1 * d2, 2)) },
      traps: picked.traps,
      answerText: perpendicular ? 'yes' : 'no',
    });
  });
}

function yesNoChoice(yes: boolean, whyKey: string) {
  return {
    response: {
      type: 'choice' as const,
      options: [
        { id: 'yes', labelKey: K('common.yes') },
        { id: 'no', labelKey: K('common.no') },
      ],
      correctIds: [yes ? 'yes' : 'no'],
    },
    traps: [{ answer: yes ? 'no' : 'yes', messageKey: K(whyKey) }],
  };
}

function rhombusArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, 'rhombus');
    const d1 = 2 * s.l;
    const d2 = 2 * s.u;
    const { u, u2 } = unitsOf(random);
    const value = rat(d1 * d2, 2);
    // Both diagonals of a rhombus cross at their common midpoint, so only one is labelled on the figure; the other is in the text.
    const figure = diagFigure(random, n, s, {
      labels: 'first',
      extraSides: [{ a: n.A, b: n.B, ticks: 1 }, { a: n.B, b: n.C, ticks: 1 }, { a: n.C, b: n.D, ticks: 1 }, { a: n.D, b: n.A, ticks: 1 }],
      measures: [area('ask', value, [[n.A, n.B, n.C, n.D]])],
    });
    return make(ctx, 'rhombusArea', {
      promptKey: Q('rhombusArea'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('rhombusArea'),
      explanationValues: { d1, d2, value: num(value), u2 },
      steps: [display(`${d1} × ${d2} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[d1 * d2, K('trap.forgotHalf')], [s.l * s.u, K('trap.halfDiagonalsOnly')], [d1 + d2, K('trap.addedDiagonals')]]),
      answerText: num(value),
    });
  });
}

function missingDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random));
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const { u, u2 } = unitsOf(random);
    const S = rat(d1 * d2, 2);
    const askSecond = chance(random);
    const known = askSecond ? d1 : d2;
    const wanted = askSecond ? d2 : d1;
    const figure = diagFigure(random, n, s, { labels: askSecond ? 'first' : 'second', d1Asked: !askSecond, d2Asked: askSecond, measures: [length('ask', askSecond ? n.B : n.A, askSecond ? n.D : n.C, wanted), area('given', S, [[n.A, n.B, n.C, n.D]])] });
    return make(ctx, 'missingDiag', {
      promptKey: Q('missingDiag'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, S: num(S), known, knownName: askSecond ? `${n.A}${n.C}` : `${n.B}${n.D}`, wantedName: askSecond ? `${n.B}${n.D}` : `${n.A}${n.C}`, u, u2 },
      poly: figure,
      response: answer(wanted),
      explanationKey: X('missingDiag'),
      explanationValues: { S: num(S), known, double: d1 * d2, value: wanted },
      steps: [display(`${num(S)} × 2 = ${d1 * d2}`), display(`${d1 * d2} ÷ ${known} = ${wanted}`)],
      traps: traps(wanted, [[mul(S, rat(1, known)), K('trap.forgotDouble')], [sub(S, rat(known)), K('trap.subtractedSide')], [mul(S, rat(2)), K('trap.gaveProduct')]]),
      answerText: num(wanted),
    });
  });
}

function coordDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const kind = kindOf(random);
  const s = specOf(random, kind, 8);
  const cx = ri(random, -2, 2);
  const cy = ri(random, -2, 2);
  const names = vertexNames(random, 4);
  const verts = [pt(cx - s.l, cy), pt(cx, cy + s.u), pt(cx + s.r, cy), pt(cx, cy - s.d)];
  const d1 = s.l + s.r;
  const d2 = s.u + s.d;
  const value = rat(d1 * d2, 2);
  const plane = planeFor(
    { polygons: [{ vertices: verts, fill: true }], points: verts.map((v, i) => dot(names[i], v)), segments: [{ from: verts[0], to: verts[2], tone: 'accent' }, { from: verts[1], to: verts[3], tone: 'accent' }] },
    undefined,
    { grid: 'full', summary: 'shapes' },
  );
  return make(ctx, 'coordDiag', {
    promptKey: Q('coordDiag'),
    promptValues: { list: verts.map((v, i) => `${names[i]}${ptText(v)}`).join(', '), d1: `${names[0]}${names[2]}`, d2: `${names[1]}${names[3]}` },
    plane,
    response: answer(value),
    explanationKey: X('coordDiag'),
    explanationValues: { d1, d2, value: num(value) },
    steps: [display(`${d1} × ${d2} ÷ 2 = ${num(value)}`)],
    traps: traps(value, [[d1 * d2, K('trap.forgotHalf')], [d1 + d2, K('trap.addedDiagonals')]]),
    answerText: num(value),
  });
}

// --- intermediate -------------------------------------------------------------------------------------------------------------

function kiteArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, 'kite');
    const d1 = 2 * s.l;
    const d2 = s.u + s.d;
    const { u, u2 } = unitsOf(random);
    const value = rat(d1 * d2, 2);
    const figure = diagFigure(random, n, s, {
      extraSides: [{ a: n.A, b: n.B, ticks: 1 }, { a: n.B, b: n.C, ticks: 1 }, { a: n.C, b: n.D, ticks: 2 }, { a: n.D, b: n.A, ticks: 2 }],
      measures: [area('ask', value, [[n.A, n.B, n.C, n.D]])],
    });
    return make(ctx, 'kiteArea', {
      promptKey: Q('kiteArea'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('kiteArea'),
      explanationValues: { d1, d2, value: num(value), u2 },
      steps: [display(`${d1} × ${d2} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[d1 * d2, K('trap.forgotHalf')], [d1 + d2, K('trap.addedDiagonals')]]),
      answerText: num(value),
    });
  });
}

function checkClaim(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random), 10);
    const kind = pick(random, ['right', 'noHalf', 'notPerp'] as const);
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const phi = pick(random, [55, 60, 65, 70, 110, 115, 120]);
    const claim = kind === 'noHalf' ? d1 * d2 : d1 * d2 * 0.5;
    const { u2 } = unitsOf(random);
    const perpendicular = kind !== 'notPerp';
    const mark: AngleMark = perpendicular ? rightAt(n.O, n.C, n.B) : { at: n.O, from: n.C, to: n.B, value: phi, label: `${phi}°` };
    const figure = figureOf(random, perpendicular ? diagRaw(n, s) : slantedRaw(n, s, phi), {
      outline: [n.A, n.B, n.C, n.D],
      segments: [{ a: n.A, b: n.C, dashed: true }, { a: n.B, b: n.D, dashed: true }],
      sides: diagGiven(n, s),
      angles: [mark],
      summary: SUMMARY('diagonals'),
    }, { turn: turnAny(random) });
    const claims = (['right', 'noHalf', 'notPerp'] as const).map((id) => ({ id, labelKey: K(`pd.opt.claim.${id}`), holds: id === kind, why: id === kind ? undefined : K('trap.diagnoseOther'), whyValues: { claim: num(claim) } }));
    const picked = claimChoice(claims, random);
    return make(ctx, 'checkClaim', {
      promptKey: Q('checkClaim'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, claim: num(claim), u2, len1: d1, len2: d2, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}` },
      poly: figure,
      response: picked.response,
      explanationKey: X(`claim.${kind}`),
      explanationValues: { d1, d2, claim: num(claim), right: num(d1 * d2 * 0.5), phi, u2 },
      traps: picked.traps,
      answerText: kind,
    });
  });
}

function bisect(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, 'irregular', 10);
    if (s.l === s.r || s.u === s.d) throw new Error('want diagonals that do not bisect each other');
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const { u, u2 } = unitsOf(random);
    const figure = diagFigure(random, n, s, { measures: [area('given', rat(d1 * d2, 2), [[n.A, n.B, n.C, n.D]])] });
    const picked = yesNoChoice(true, 'trap.bisectNeeded');
    return make(ctx, 'bisect', {
      promptKey: Q('bisect'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, u, u2 },
      poly: figure,
      response: picked.response,
      explanationKey: X('bisect'),
      explanationValues: { value: num(rat(d1 * d2, 2)), l: s.l, r: s.r, u: s.u, d: s.d, u2 },
      traps: picked.traps,
      answerText: 'yes',
    });
  });
}

function compareQuad(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const first: [number, number] = [ri(random, 3, 14), ri(random, 2, 12)];
    let second: [number, number] = [ri(random, 3, 14), ri(random, 2, 12)];
    if (chance(random, 0.35)) {
      const product = first[0] * first[1];
      const same: [number, number][] = [];
      for (let x = 2; x <= 18; x += 1) for (let y = 2; y <= 18; y += 1) if (x * y === product && !(x === first[0] && y === first[1])) same.push([x, y]);
      if (same.length > 0) second = pick(random, same);
    }
    if (first[0] === second[0] && first[1] === second[1]) continue;
    const a1 = first[0] * first[1];
    const a2 = second[0] * second[1];
    const verdict = a1 > a2 ? 'first' : a1 < a2 ? 'second' : 'equal';
    const { u } = unitsOf(random);
    const shapes = pick(random, ['kitesPair', 'rhombusPair'] as const);
    const options: Option[] = (['first', 'second', 'equal'] as const).map((id) => ({ id, labelKey: K(`common.${id}Quad`), right: id === verdict, why: id === verdict ? undefined : K('trap.compareProducts') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'compareQuad', {
      promptKey: Q(shapes === 'kitesPair' ? 'compareKites' : 'compareRhombuses'),
      promptValues: { a1: first[0], b1: first[1], a2: second[0], b2: second[1], u },
      response: picked.response,
      explanationKey: X('compareQuad'),
      explanationValues: { s1: num(rat(a1, 2)), s2: num(rat(a2, 2)) },
      steps: [display(`${first[0]} × ${first[1]} ÷ 2 = ${num(rat(a1, 2))}`), display(`${second[0]} × ${second[1]} ÷ 2 = ${num(rat(a2, 2))}`)],
      traps: picked.traps,
      answerText: verdict,
    });
  }
  throw new Error('no comparison found');
}

function squareDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const half = ri(random, 2, 6);
    const s: DiagSpec = { l: half, r: half, u: half, d: half };
    const dd = 2 * half;
    const S = rat(dd * dd, 2);
    const { u, u2 } = unitsOf(random);
    const fromArea = chance(random);
    const extra: SideMark[] = [{ a: n.A, b: n.O, ticks: 1 }, { a: n.O, b: n.C, ticks: 1 }, { a: n.B, b: n.O, ticks: 1 }, { a: n.O, b: n.D, ticks: 1 }];
    const figure = diagFigure(random, n, s, {
      labels: fromArea ? 'none' : 'first',
      extraSides: extra,
      measures: fromArea ? [length('ask', n.A, n.C, dd), area('given', S, [[n.A, n.B, n.C, n.D]])] : [area('ask', S, [[n.A, n.B, n.C, n.D]])],
    });
    return make(ctx, 'squareDiag', {
      promptKey: Q(fromArea ? 'squareFromArea' : 'squareDiag'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d: dd, S: num(S), u, u2 },
      poly: figure,
      response: answer(fromArea ? dd : S),
      explanationKey: X(fromArea ? 'squareFromArea' : 'squareDiag'),
      explanationValues: { d: dd, S: num(S), sq: dd * dd },
      steps: [display(fromArea ? `${num(S)} × 2 = ${dd * dd}` : `${dd} × ${dd} ÷ 2 = ${num(S)}`)],
      traps: traps(fromArea ? dd : S, fromArea ? [[S, K('trap.repeatedGiven')], [mul(S, rat(1, 2)), K('trap.halvedArea')]] : [[dd * dd, K('trap.forgotHalf')], [2 * dd, K('trap.addedDiagonals')]]),
      answerText: num(fromArea ? dd : S),
    });
  });
}

function decimalDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const d1 = rat(ri(random, 7, 21), 2);
    const d2 = rat(ri(random, 5, 15), 2);
    if (d1.d === 1 && d2.d === 1) throw new Error('want a decimal');
    // Parts in halves so the picture can be built from exact coordinates.
    const total1 = d1.n / d1.d;
    const total2 = d2.n / d2.d;
    const l = Math.round(total1 * 2 * (0.3 + 0.4 * random())) / 2;
    const u = Math.round(total2 * 2 * (0.3 + 0.4 * random())) / 2;
    const s: DiagSpec = { l, r: total1 - l, u, d: total2 - u };
    if (l <= 0 || s.r <= 0 || u <= 0 || s.d <= 0) throw new Error('bad parts');
    const { u: unit, u2 } = unitsOf(random);
    const value = mul(mul(d1, d2), rat(1, 2));
    const figure = diagFigure(random, n, s, { measures: [area('ask', value, [[n.A, n.B, n.C, n.D]])] });
    return make(ctx, 'decimalDiag', {
      promptKey: Q('decimalDiag'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: num(d1), len2: num(d2), u: unit, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('decimalDiag'),
      explanationValues: { d1: num(d1), d2: num(d2), product: num(mul(d1, d2)), value: num(value), u2 },
      steps: [display(`${num(d1)} × ${num(d2)} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[mul(d1, d2), K('trap.forgotHalf')], [add(d1, d2), K('trap.addedDiagonals')]]),
      answerText: num(value),
    });
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------------

function coordMissing(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const l = ri(random, 2, 4);
  const r = ri(random, 2, 4);
  const u = ri(random, 1, 3);
  const extra = ri(random, 1, 4);
  const d = u + extra;
  const cx = ri(random, -2, 1);
  const cy = ri(random, -1, 2);
  const names = vertexNames(random, 4);
  const A = pt(cx - l, cy);
  const B = pt(cx, cy + u);
  const C = pt(cx + r, cy);
  const D = pt(cx, cy - d);
  const S = rat((l + r) * (u + d), 2);
  const plane = planeFor(
    { points: [dot(names[0], A), dot(names[1], B), dot(names[2], C)], segments: [{ from: A, to: B, tone: 'main' }, { from: B, to: C, tone: 'main' }, { from: A, to: C, tone: 'alt' }] },
    { points: [dot(names[3], D, { tone: 'accent' })], polygons: [{ vertices: [A, B, C, D] }] },
    { alsoFit: [D], summary: 'shapes' },
  );
  return make(ctx, 'coordMissing', {
    promptKey: Q('coordMissing'),
    promptValues: { A: `${names[0]}${ptText(A)}`, B: `${names[1]}${ptText(B)}`, C: `${names[2]}${ptText(C)}`, D: names[3], S: num(S), d1: `${names[0]}${names[2]}`, d2: `${names[1]}${names[3]}` },
    plane,
    response: { type: 'points', mode: 'one', rule: { kind: 'is', points: [D] }, example: [D], tap: true },
    explanationKey: X('coordMissing'),
    explanationValues: { S: num(S), d1: l + r, d2: u + d, D: ptText(D) },
    steps: [display(`${num(S)} × 2 ÷ ${l + r} = ${u + d}`)],
    traps: [],
    answerText: ptText(D),
  });
}

function composite(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const W = ri(random, 6, 12);
    const H = ri(random, 4, 10);
    const corners = chance(random);
    const [A, B, C, D, P, Qn, Rr, S] = vertexNames(random, 8);
    const raw: Raw = { [A]: [0, 0], [B]: [W, 0], [C]: [W, H], [D]: [0, H], [P]: [W / 2, 0], [Qn]: [W, H / 2], [Rr]: [W / 2, H], [S]: [0, H / 2] };
    const { u, u2 } = unitsOf(random);
    const rhombus = rat(W * H, 2);
    const value = corners ? rat(W * H, 2) : rhombus;
    const region = corners ? { add: [[A, P, S], [P, B, Qn], [Qn, C, Rr], [Rr, D, S]] } : { add: [[P, Qn, Rr, S]] };
    const figure = figureOf(random, raw, {
      outline: [A, B, C, D],
      segments: [{ a: P, b: Qn }, { a: Qn, b: Rr }, { a: Rr, b: S }, { a: S, b: P }],
      unnamed: [P, Qn, Rr, S],
      sides: [given(A, B, W), given(B, C, H), { a: A, b: P, ticks: 1 }, { a: P, b: B, ticks: 1 }, { a: B, b: Qn, ticks: 2 }, { a: Qn, b: C, ticks: 2 }],
      measures: [area('ask', value, region.add)],
      summary: SUMMARY('midpointRhombus'),
    }, { turn: false, mirror: false });
    return make(ctx, 'composite', {
      promptKey: Q(corners ? 'compositeCorners' : 'compositeRhombus'),
      promptValues: { rect: `${A}${B}${C}${D}`, W, H, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X(corners ? 'compositeCorners' : 'compositeRhombus'),
      explanationValues: { W, H, whole: W * H, value: num(value), u2 },
      steps: [display(corners ? `${W} × ${H} − ${W} × ${H} ÷ 2 = ${num(value)}` : `${W} × ${H} ÷ 2 = ${num(value)}`)],
      traps: traps(value, corners ? [[W * H, K('trap.wholeRectangle')], [rat(W * H, 4), K('trap.oneCorner')]] : [[W * H, K('trap.wholeRectangle')], [rat(W * H, 4), K('trap.halfAgain')]]),
      answerText: num(value),
    });
  });
}

function algebraDiag(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['twoX', 'constant', 'smallDiagonal'] as const);
    const a = ri(random, 2, 6);
    const spec =
      kind === 'twoX'
        ? { d1: '2x', d2: `x + ${a}`, target: `x^2 + ${a}x`, noHalf: `2x^2 + ${2 * a}x`, sum: `3x + ${a}` }
        : kind === 'constant'
          ? { d1: '6', d2: `x + ${a}`, target: `3x + ${3 * a}`, noHalf: `6x + ${6 * a}`, sum: `x + ${a + 6}` }
          : { d1: `x + ${a}`, d2: '2', target: `x + ${a}`, noHalf: `2x + ${2 * a}`, sum: `x + ${a + 2}` };
    const n = diagNames(random);
    const s: DiagSpec = { l: 2, r: 5, u: 2, d: 4 };
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: spec.target }, example: spec.target };
    const figure = figureOf(random, diagRaw(n, s), {
      outline: [n.A, n.B, n.C, n.D],
      segments: [{ a: n.A, b: n.C, dashed: true }, { a: n.B, b: n.D, dashed: true }],
      sides: [named(n.A, n.C, spec.d1), named(n.B, n.D, spec.d2)],
      angles: [rightAt(n.O, n.C, n.B)],
      notToScale: true,
      summary: SUMMARY('diagonals'),
    }, { turn: turnAny(random) });
    const { u } = unitsOf(random);
    return make(ctx, 'algebraDiag', {
      promptKey: Q('algebraDiag'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, u },
      poly: figure,
      response,
      explanationKey: X('algebraDiag'),
      explanationValues: { d1: spec.d1, d2: spec.d2, value: shown(spec.target) },
      traps: [
        { answer: spec.noHalf, messageKey: K('trap.forgotHalfExpr'), values: { expr: shown(spec.noHalf) } },
        { answer: spec.sum, messageKey: K('trap.addedLegsExpr'), values: { expr: shown(spec.sum) } },
      ],
      answerText: shown(spec.target),
    });
  });
}

const listText = (quad: XY[]): string => quad.map(([x, y]) => `(${x}, ${y})`).join(' ');

function isConvex(quad: XY[]): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const [x1, y1] = quad[i];
    const [x2, y2] = quad[(i + 1) % 4];
    const [x3, y3] = quad[(i + 2) % 4];
    const cross = (x2 - x1) * (y3 - y2) - (y2 - y1) * (x3 - x2);
    if (cross === 0) return false;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

function counterQuad(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const fitting: XY[][] = [];
    for (let i = 0; i < 3; i += 1) {
      const s = specOf(random, pick(random, ['kite', 'rhombus', 'irregular'] as const), 8);
      const q = diagonalQuad(s.l, s.r, s.u, s.d);
      const turn = ri(random, 0, 3);
      const dx = ri(random, -3, 3);
      const dy = ri(random, -3, 3);
      // Rotate by a quarter turn and move: the diagonals stay perpendicular.
      const moved = q.pts.map(([x, y]): XY => {
        let p: XY = [x, y];
        for (let k = 0; k < turn; k += 1) p = [-p[1], p[0]];
        return [p[0] + dx, p[1] + dy];
      });
      fitting.push(moved);
    }
    // One that does not fit: a parallelogram that is not a rhombus, or a general convex quadrilateral.
    let odd: XY[] | null = null;
    for (let attempt = 0; attempt < 100 && !odd; attempt += 1) {
      const w = ri(random, 3, 7);
      const h = ri(random, 2, 5);
      const sh = ri(random, 0, 3);
      const candidate: XY[] = [[0, 0], [w, 0], [w + sh, h], [sh, h]];
      if (isConvex(candidate) && !halfProductFits(candidate)) odd = candidate.map(([x, y]): XY => [x + ri(random, -3, 3), y + ri(random, -3, 3)]);
    }
    if (!odd) throw new Error('no non-fitting quadrilateral');
    for (const quad of fitting) if (!halfProductFits(quad) || !isConvex(quad)) throw new Error('a fitting quadrilateral does not fit');
    if (halfProductFits(odd)) throw new Error('the odd one fits');
    const all = [...fitting, odd];
    const labels = all.map(listText);
    if (new Set(labels).size !== labels.length) throw new Error('two options look alike');
    const options: Option[] = all.map((quad, i) => ({ id: labels[i], right: quad === odd, why: quad === odd ? undefined : K('trap.counterFits') }));
    const picked = choiceOf(options, random);
    const oddArea = polygonArea(odd);
    const d1 = [odd[2][0] - odd[0][0], odd[2][1] - odd[0][1]];
    const d2 = [odd[3][0] - odd[1][0], odd[3][1] - odd[1][1]];
    return make(ctx, 'counterQuad', {
      promptKey: Q('counterQuad'),
      response: picked.response,
      explanationKey: X('counterQuad'),
      explanationValues: { quad: listText(odd), area: oddArea, d1: `(${d1[0]}, ${d1[1]})`, d2: `(${d2[0]}, ${d2[1]})`, dot: d1[0] * d2[0] + d1[1] * d2[1] },
      traps: picked.traps,
      answerText: listText(odd),
    });
  });
}

function diagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random), 10);
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const { u, u2 } = unitsOf(random);
    const methods = { right: rat(d1 * d2, 2), noHalf: rat(d1 * d2), addedDiagonals: rat(d1 + d2), halfSum: rat(d1 + d2, 2) } as const;
    const kind = pick(random, ['right', 'noHalf', 'addedDiagonals', 'halfSum'] as const);
    const claim = methods[kind];
    const matching = (Object.keys(methods) as (keyof typeof methods)[]).filter((name) => eq(methods[name], claim));
    if (matching.length !== 1) throw new Error('the claim fits more than one method');
    const claims = (['right', 'noHalf', 'addedDiagonals', 'halfSum'] as const).map((id) => ({ id, labelKey: K(`pd.opt.diag.${id}`), holds: id === kind, why: id === kind ? undefined : K('trap.diagnoseOther'), whyValues: { claim: num(claim) } }));
    const picked = claimChoice(claims, random);
    const figure = diagFigure(random, n, s, { measures: [area('given', methods.right, [[n.A, n.B, n.C, n.D]])] });
    return make(ctx, 'diagnose', {
      promptKey: Q('diagnose'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, claim: num(claim), u, u2 },
      poly: figure,
      response: picked.response,
      explanationKey: X(`diag.${kind}`),
      explanationValues: { d1, d2, claim: num(claim), right: num(methods.right) },
      traps: picked.traps,
      answerText: kind,
    });
  });
}

function insufficient(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, 'irregular', 10);
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const stated = chance(random);
    const phi = pick(random, [65, 70, 110, 115]);
    const { u, u2 } = unitsOf(random);
    // Not to scale: the picture must not decide the right angle. The right angle is a stated fact or it is missing.
    const raw = stated ? diagRaw(n, s) : slantedRaw(n, s, phi);
    const figure = figureOf(random, raw, {
      outline: [n.A, n.B, n.C, n.D],
      segments: [{ a: n.A, b: n.C, dashed: true }, { a: n.B, b: n.D, dashed: true }],
      sides: diagGiven(n, s),
      angles: stated ? [rightAt(n.O, n.C, n.B)] : [],
      notToScale: true,
      summary: SUMMARY('diagonals'),
    }, { turn: turnAny(random) });
    const picked = yesNoChoice(stated, stated ? 'trap.insufficientSaidNo' : 'trap.insufficientSaidYes');
    return make(ctx, 'insufficient', {
      promptKey: Q('insufficient'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, len1: d1, len2: d2, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, u, u2 },
      poly: figure,
      response: picked.response,
      explanationKey: X(stated ? 'insufficientYes' : 'insufficientNo'),
      explanationValues: { d1, d2, value: num(rat(d1 * d2, 2)), u2 },
      traps: picked.traps,
      answerText: stated ? 'yes' : 'no',
    });
  });
}

/** A shade sail (textbook ch. 33, the sail on four poles): fabric priced per m² and cables along both diagonals priced per metre. */
function sailCost(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const n = diagNames(random);
    const s = specOf(random, kindOf(random), 14);
    const d1 = s.l + s.r;
    const d2 = s.u + s.d;
    const fabric = rat(d1 * d2, 2);
    const pFabric = pick(random, [20, 30, 40, 50]);
    const pCable = pick(random, [10, 15, 20, 25, 30, 40, 50]);
    const sail = (d1 * d2 * pFabric) / 2;
    const cables = (d1 + d2) * pCable;
    const value = sail + cables;
    const figure = diagFigure(random, n, s, { measures: [area('given', fabric, [[n.A, n.B, n.C, n.D]])] });
    return make(ctx, 'sailCost', {
      promptKey: K('cost.q.sailCost'),
      promptValues: { name: `${n.A}${n.B}${n.C}${n.D}`, d1: `${n.A}${n.C}`, d2: `${n.B}${n.D}`, len1: d1, len2: d2, pFabric, pCable },
      poly: figure,
      response: answer(value),
      explanationKey: K('cost.x.sailCost'),
      explanationValues: { d1, d2, area: num(fabric), pFabric, sail, cables, pCable, len: d1 + d2, value },
      steps: [display(`${d1} × ${d2} ÷ 2 = ${num(fabric)}`), display(`${num(fabric)} × ${pFabric} = ${sail}`), display(`(${d1} + ${d2}) × ${pCable} = ${cables}`), display(`${sail} + ${cables} = ${value}`)],
      traps: traps(value, [
        [sail, K('cost.trap.sailOnly')],
        [cables, K('cost.trap.cablesOnly')],
        [d1 * d2 * pFabric + cables, K('cost.trap.forgotHalf')],
        [(d1 * d2 * pCable) / 2 + (d1 + d2) * pFabric, K('cost.trap.swappedPrices')],
      ]),
      answerText: String(value),
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  sailCost,
  areaFromDiag,
  splitTriangles,
  applies,
  rhombusArea,
  missingDiag,
  coordDiag,
  kiteArea,
  checkClaim,
  bisect,
  compareQuad,
  squareDiag,
  decimalDiag,
  coordMissing,
  composite,
  algebraDiag,
  counterQuad,
  diagnose,
  insufficient,
};

export const diagUnit = defineAlgUnit({
  id: 'paDiag',
  prefix: 'areaUnit.pd',
  unit: 'paDiag',
  families: PD_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const diagActivity = diagUnit.activity;
