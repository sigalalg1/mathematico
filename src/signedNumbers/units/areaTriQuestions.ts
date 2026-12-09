/**
 * G7A-11, the height of a triangle and the area S = b h / 2 of any triangle.
 * The height is the perpendicular from a vertex to the line of the chosen
 * base (inside the triangle, or outside for an obtuse one); it is not a median
 * and not a slanted side. All three base-and-height pairs of one triangle give
 * the same area; moving the vertex along a line parallel to the base keeps the
 * area. Slanted sides come from whole-number right triangles, so a drawing
 * can state every side exactly without any square root.
 */
import { add, eq, mul, rat, sub, type Rational } from '../rational';
import { display } from '../exprTree';
import type { AlgExprResponse, SignedDifficulty, SignedQuestion } from '../question';
import { pt, ptText, type PointRule } from '../plane/planeModel';
import type { Raw } from '../polygons/polyBuild';
import type { AngleMark, Measure, SideMark } from '../polygons/polyModel';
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
  shuffle,
  sound,
  traps,
  vertexNames,
  type Ctx,
  type Option,
} from './areaKit';

const make = makeFor('paTri');
const Q = (name: string): string => K(`tri.q.${name}`);
const X = (name: string): string => K(`tri.x.${name}`);

export const TRI_FAMILIES: Record<SignedDifficulty, string[]> = {
  basic: ['heightPick', 'areaBH', 'slanted', 'decimalBH', 'whyFormula', 'baseOf'],
  intermediate: ['obtuseExternal', 'missingBH', 'heightYesNo', 'coordTriArea', 'compareTri', 'equalBH'],
  advanced: ['dragInvariant', 'constructApex', 'externalPick', 'algebraTri', 'diagnose', 'threeBases'],
};
export const FLUENCY_FAMILIES: string[] = [];

export const TRI_SKILLS: Record<string, string> = {
  heightPick: 'Find the height (the perpendicular) among a median, slanted segments and the height',
  areaBH: 'Area of a triangle from a base and its height, in any turned position',
  slanted: 'The slanted sides are not the height: all three sides given',
  decimalBH: 'Area with a decimal base and height',
  whyFormula: 'Why S = b h / 2: two copies make a parallelogram',
  baseOf: 'Which side a drawn height belongs to',
  obtuseExternal: 'The height of an obtuse triangle falls outside it, on the extension of the base',
  missingBH: 'A missing base or height from the area',
  heightYesNo: 'Can this segment be used as the height? Median and slanted segments are not heights',
  coordTriArea: 'Area of a triangle on a grid with a horizontal or vertical base',
  compareTri: 'Compare the areas of two triangles from bases and heights',
  equalBH: 'Triangles with the same base and the same height have equal areas',
  dragInvariant: 'Moving a vertex parallel to the base keeps the area but changes the perimeter',
  constructApex: 'Every apex that gives a triangle of a given area (a line, not a point)',
  externalPick: 'The height of an obtuse triangle to a chosen base',
  algebraTri: 'Area of a triangle with a base and a height written with x',
  diagnose: 'Find the mistake in a triangle area',
  threeBases: 'The same triangle, another base: the matching height from the area',
};

const unitsOf = (random: () => number): { u: string; u2: string } => {
  const u = pick(random, UNIT_PAIRS);
  return { u, u2: U.sq(u) };
};

/** Integer slanted sides: for each height h, the offsets o with sqrt(o² + h²) a whole number. */
const SLANT: Map<number, { o: number; s: number }[]> = (() => {
  const table = new Map<number, { o: number; s: number }[]>();
  for (let h = 3; h <= 12; h += 1) {
    const list: { o: number; s: number }[] = [];
    for (let o = 1; o <= 12; o += 1) {
      const s = Math.round(Math.sqrt(o * o + h * h));
      if (s * s === o * o + h * h) list.push({ o, s });
    }
    if (list.length > 0) table.set(h, list);
  }
  return table;
})();

const turnAny = (random: () => number): number => Math.floor(random() * 360);

interface TriShape {
  /** Names of A, B (the base), C (the apex) and F (the foot of the height). */
  A: string;
  B: string;
  C: string;
  F: string;
  b: number;
  /** The apex position along the base (outside 0..b for an obtuse triangle). */
  c: number;
  h: number;
  raw: Raw;
}

function triShape(random: () => number, b: number, c: number, h: number): TriShape {
  const [A, B, C, F] = vertexNames(random, 4);
  return { A, B, C, F, b, c, h, raw: { [A]: [0, 0], [B]: [b, 0], [C]: [c, h], [F]: [c, 0] } };
}

/** The dashed height C to F, its right angle, and the dashed extension of the base when F falls outside it. */
function heightParts(t: TriShape): { segments: { a: string; b: string; dashed: boolean }[]; angles: AngleMark[]; external: boolean } {
  const external = t.c < 0 || t.c > t.b;
  const segments = [{ a: t.C, b: t.F, dashed: true }, ...(external ? [{ a: t.c < 0 ? t.A : t.B, b: t.F, dashed: true }] : [])];
  // The right angle sits at the foot, between the height and the base line (towards A when the foot is left of the base).
  return { segments, angles: [rightAt(t.F, t.C, t.c < 0 ? t.A : t.B)], external };
}

function triFigure(random: () => number, t: TriShape, rest: { sides?: SideMark[]; measures?: Measure[]; turn?: number | false; notToScale?: boolean; unnamed?: string[] }) {
  const parts = heightParts(t);
  return figureOf(random, t.raw, { outline: [t.A, t.B, t.C], segments: parts.segments, angles: parts.angles, sides: rest.sides, measures: rest.measures, notToScale: rest.notToScale, unnamed: rest.unnamed, summary: SUMMARY(parts.external ? 'obtuseHeight' : 'triangleHeight') }, { turn: rest.turn ?? turnAny(random) });
}

const acuteC = (random: () => number, b: number): number => ri(random, 2, b - 2);
const externalC = (random: () => number, b: number): number => (chance(random) ? -ri(random, 2, 4) : b + ri(random, 2, 4));

// --- basic -----------------------------------------------------------------------------------------------------------------

function pickHeight(ctx: Ctx, external: boolean): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 7, 11);
    const h = ri(random, 4, 7);
    const c = external ? externalC(random, b) : acuteC(random, b);
    const [A, B, C] = vertexNames(random, 3);
    const letters = ['D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P'].filter((l) => ![A, B, C].includes(l));
    const [d1, d2, d3] = shuffle(letters, random).slice(0, 3);
    // Feet on the line AB: the height's foot x = c, the middle of AB (a median, when inside) and one slanted segment.
    const lo = external ? Math.min(0, c) : 0;
    const hi = external ? Math.max(b, c) : b;
    const median = b / 2;
    const others: number[] = [];
    const farFrom = (x: number, xs: number[]) => xs.every((y) => Math.abs(x - y) >= 2);
    if (!external && farFrom(median, [c])) others.push(median);
    for (let attempt = 0; attempt < 60 && others.length < 2; attempt += 1) {
      const x = ri(random, lo, hi);
      // Never on a corner of the triangle: a segment to a corner is a side.
      if (x !== 0 && x !== b && farFrom(x, [c, ...others])) others.push(x);
    }
    if (others.length < 2) throw new Error('no room for three feet');
    const feet = shuffle([c, ...others], random);
    const names = [d1, d2, d3];
    const raw: Raw = { [A]: [0, 0], [B]: [b, 0], [C]: [c, h] };
    names.forEach((name, i) => {
      raw[name] = [feet[i], 0];
    });
    const extension = external ? [{ a: c < 0 ? A : B, b: names[feet.indexOf(c)], dashed: true }] : [];
    const segments = [...names.map((name) => ({ a: C, b: name, dashed: true })), ...extension];
    const figure = figureOf(random, raw, { outline: [A, B, C], segments, summary: SUMMARY(external ? 'obtuseHeight' : 'triangleHeight') }, { turn: turnAny(random) });
    const options: Option[] = names.map((name, i) => ({
      id: `${C}${name}`,
      right: feet[i] === c,
      why: feet[i] === c ? undefined : K(feet[i] === median && !external ? 'trap.pickedMedian' : 'trap.pickedSlanted'),
    }));
    const picked = choiceOf(options, random);
    return make(ctx, 'heightPick', {
      promptKey: Q(external ? 'externalPick' : 'heightPick'),
      promptValues: { name: `${A}${B}${C}`, base: `${A}${B}`, apex: C },
      poly: figure,
      response: picked.response,
      explanationKey: X(external ? 'externalPick' : 'heightPick'),
      explanationValues: { right: `${C}${names[feet.indexOf(c)]}`, base: `${A}${B}` },
      traps: picked.traps,
      answerText: `${C}${names[feet.indexOf(c)]}`,
    });
  });
}

const heightPick = (ctx: Ctx): SignedQuestion => pickHeight(ctx, false);
const externalPick = (ctx: Ctx): SignedQuestion => pickHeight(ctx, true);

function areaBH(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 5, 12);
    const h = ri(random, 3, 8);
    const t = triShape(random, b, acuteC(random, b), h);
    const { u, u2 } = unitsOf(random);
    const value = rat(b * h, 2);
    const figure = triFigure(random, t, { sides: [given(t.A, t.B, b), given(t.C, t.F, h)], measures: [area('ask', value, [[t.A, t.B, t.C]])], turn: chance(random, 0.5) ? false : turnAny(random) });
    return make(ctx, 'areaBH', {
      promptKey: Q('areaBH'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, base: `${t.A}${t.B}`, height: `${t.C}${t.F}`, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('areaBH'),
      explanationValues: { b, h, product: b * h, value: num(value), u2 },
      steps: [display(`${b} × ${h} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[b * h, K('trap.forgotHalf')], [b + h, K('trap.addedLegs')]]),
      answerText: num(value),
    });
  });
}

function slanted(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const heights = [...SLANT.keys()];
    const h = pick(random, heights);
    const options = SLANT.get(h)!;
    const left = pick(random, options);
    const right = pick(random, options);
    const b = left.o + right.o;
    if (b > 16) throw new Error('too wide to draw');
    const t = triShape(random, b, left.o, h);
    const { u, u2 } = unitsOf(random);
    const value = rat(b * h, 2);
    const figure = triFigure(random, t, { sides: [given(t.A, t.B, b), given(t.C, t.F, h), given(t.A, t.C, left.s), given(t.B, t.C, right.s)], measures: [area('ask', value, [[t.A, t.B, t.C]])], turn: false });
    return make(ctx, 'slanted', {
      promptKey: Q('slanted'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, base: `${t.A}${t.B}`, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('slanted'),
      explanationValues: { b, h, s: left.s, value: num(value), u2 },
      steps: [display(`${b} × ${h} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[rat(b * left.s, 2), K('trap.usedSlanted')], [rat(b * right.s, 2), K('trap.usedSlanted')], [b * h, K('trap.forgotHalf')], [b + left.s + right.s, K('trap.perimForArea')]]),
      answerText: num(value),
    });
  });
}

function decimalBH(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = rat(ri(random, 9, 23), 2);
    const h = rat(ri(random, 5, 13), 2);
    if (b.d === 1 && h.d === 1) throw new Error('want a decimal');
    const t = triShape(random, b.n / b.d, 0.5 + ri(random, 2, Math.floor(b.n / b.d) - 2), h.n / h.d);
    const { u, u2 } = unitsOf(random);
    const value = mul(mul(b, h), rat(1, 2));
    const figure = triFigure(random, t, { sides: [given(t.A, t.B, b), given(t.C, t.F, h)], measures: [area('ask', value, [[t.A, t.B, t.C]])], turn: false });
    return make(ctx, 'decimalBH', {
      promptKey: Q('decimalBH'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('decimalBH'),
      explanationValues: { b: num(b), h: num(h), product: num(mul(b, h)), value: num(value), u2 },
      steps: [display(`${num(b)} × ${num(h)} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[mul(b, h), K('trap.forgotHalf')], [add(b, h), K('trap.addedLegs')]]),
      answerText: num(value),
    });
  });
}

function whyFormula(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 5, 11);
    const h = ri(random, 3, 7);
    const t = triShape(random, b, acuteC(random, b), h);
    const figure = triFigure(random, t, { sides: [named(t.A, t.B, 'b'), named(t.C, t.F, 'h')], measures: [], turn: false });
    const options: Option[] = [
      { id: 'b × h ÷ 2', right: true },
      { id: 'b × h', right: false, why: K('trap.formulaNoHalf') },
      { id: 'b + h', right: false, why: K('trap.formulaSum') },
      { id: '(b + h) ÷ 2', right: false, why: K('trap.formulaAverage') },
    ];
    const picked = choiceOf(options, random);
    return make(ctx, 'whyFormula', {
      promptKey: Q('whyFormula'),
      promptValues: { name: `${t.A}${t.B}${t.C}` },
      poly: figure,
      response: picked.response,
      explanationKey: X('whyFormula'),
      explanationValues: {},
      traps: picked.traps,
      answerText: 'b × h ÷ 2',
    });
  });
}

function baseOf(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 6, 10);
    const h = ri(random, 4, 7);
    const c = chance(random) ? acuteC(random, b) : externalC(random, b);
    const t = triShape(random, b, c, h);
    const figure = triFigure(random, t, { sides: [], turn: turnAny(random) });
    const sidesOf: [string, string][] = [[t.A, t.B], [t.B, t.C], [t.A, t.C]];
    const options: Option[] = sidesOf.map(([p, q], i) => ({ id: `${p}${q}`, right: i === 0, why: K('trap.wrongBase') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'baseOf', {
      promptKey: Q('baseOf'),
      promptValues: { height: `${t.C}${t.F}`, name: `${t.A}${t.B}${t.C}` },
      poly: figure,
      response: picked.response,
      explanationKey: X('baseOf'),
      explanationValues: { base: `${t.A}${t.B}`, height: `${t.C}${t.F}` },
      traps: picked.traps,
      answerText: `${t.A}${t.B}`,
    });
  });
}

// --- intermediate -------------------------------------------------------------------------------------------------------------

function obtuseExternal(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 4, 8);
    const h = ri(random, 3, 7);
    const t = triShape(random, b, externalC(random, b), h);
    const { u, u2 } = unitsOf(random);
    const value = rat(b * h, 2);
    const figure = triFigure(random, t, { sides: [given(t.A, t.B, b), given(t.C, t.F, h)], measures: [area('ask', value, [[t.A, t.B, t.C]])], turn: false });
    const longer = Math.abs(t.c < 0 ? t.c : t.c - b) + b;
    return make(ctx, 'obtuseExternal', {
      promptKey: Q('obtuseExternal'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, base: `${t.A}${t.B}`, height: `${t.C}${t.F}`, u, u2 },
      poly: figure,
      response: answer(value),
      explanationKey: X('obtuseExternal'),
      explanationValues: { b, h, value: num(value), u2, foot: t.F },
      steps: [display(`${b} × ${h} ÷ 2 = ${num(value)}`)],
      traps: traps(value, [[b * h, K('trap.forgotHalf')], [rat(longer * h, 2), K('trap.usedExtension')], [b + h, K('trap.addedLegs')]]),
      answerText: num(value),
    });
  });
}

function missingBH(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 4, 11);
    const h = ri(random, 3, 8);
    const external = chance(random, 0.4);
    const t = triShape(random, b, external ? externalC(random, b) : acuteC(random, b), h);
    const askHeight = chance(random);
    const { u, u2 } = unitsOf(random);
    const S = rat(b * h, 2);
    const knownValue = askHeight ? b : h;
    const wanted = askHeight ? h : b;
    const sides = askHeight ? [given(t.A, t.B, b), asked(t.C, t.F)] : [asked(t.A, t.B), given(t.C, t.F, h)];
    const measures = [askHeight ? length('ask', t.C, t.F, h) : length('ask', t.A, t.B, b), area('given', S, [[t.A, t.B, t.C]])];
    const figure = triFigure(random, t, { sides, measures, turn: false });
    return make(ctx, 'missingBH', {
      promptKey: Q(askHeight ? 'missingHeight' : 'missingBase'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, S: num(S), known: knownValue, u, u2 },
      poly: figure,
      response: answer(wanted),
      explanationKey: X(askHeight ? 'missingHeight' : 'missingBase'),
      explanationValues: { S: num(S), known: knownValue, double: b * h, value: wanted },
      steps: [display(`${num(S)} × 2 = ${b * h}`), display(`${b * h} ÷ ${knownValue} = ${wanted}`)],
      traps: traps(wanted, [[mul(S, rat(1, knownValue)), K('trap.forgotDouble')], [sub(S, rat(knownValue)), K('trap.subtractedSide')], [mul(S, rat(2)), K('trap.gaveProduct')]]),
      answerText: num(wanted),
    });
  });
}

function heightYesNo(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 7, 11);
    const h = ri(random, 4, 7);
    const yes = chance(random);
    const median = !yes && chance(random);
    const d = median ? b / 2 : ri(random, 2, b - 2);
    if (yes && Math.abs(d - b / 2) < 1e-9) throw new Error('keep the height apart from a median');
    const theta = yes ? 90 : pick(random, [50, 55, 60, 65, 70, 75, 105, 110, 115, 120]);
    const [A, B, C, D] = vertexNames(random, 4);
    const rad = (theta * Math.PI) / 180;
    const raw: Raw = { [A]: [0, 0], [B]: [b, 0], [C]: [d + h * Math.cos(rad), h * Math.sin(rad)], [D]: [d, 0] };
    const mark: AngleMark = yes ? rightAt(D, C, B) : { at: D, from: C, to: B, value: theta, label: `${theta}°` };
    const figure = figureOf(random, raw, {
      outline: [A, B, C],
      segments: [{ a: C, b: D, dashed: true }],
      sides: median ? [{ a: A, b: D, ticks: 1 }, { a: D, b: B, ticks: 1 }] : [],
      angles: [mark],
      summary: SUMMARY('triangleSegment'),
    }, { turn: false, mirror: false });
    const wrongReason = median ? 'trap.heightPickedYesMedian' : 'trap.heightPickedYesSlanted';
    const picked = yesNoChoice(yes, yes ? 'trap.heightPickedNoButRight' : wrongReason);
    return make(ctx, 'heightYesNo', {
      promptKey: Q('heightYesNo'),
      promptValues: { name: `${A}${B}${C}`, seg: `${C}${D}`, base: `${A}${B}` },
      poly: figure,
      response: picked.response,
      explanationKey: X(yes ? 'heightYes' : median ? 'heightNoMedian' : 'heightNoSlanted'),
      explanationValues: { seg: `${C}${D}`, theta },
      traps: picked.traps,
      answerText: yes ? 'yes' : 'no',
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

function coordTriArea(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const horizontal = chance(random);
  const L = ri(random, 3, 7);
  const dist = ri(random, 2, 6);
  const sign = chance(random) ? 1 : -1;
  const x0 = ri(random, -3, 1);
  const y0 = ri(random, -3, 1);
  const along = ri(random, -2, L + 1);
  const P = horizontal ? pt(x0, y0) : pt(y0, x0);
  const Qp = horizontal ? pt(x0 + L, y0) : pt(y0, x0 + L);
  const Rp = horizontal ? pt(x0 + along, y0 + sign * dist) : pt(y0 + sign * dist, x0 + along);
  const foot = horizontal ? pt(Rp.x.n, y0) : pt(y0, Rp.y.n);
  const names = vertexNames(random, 3);
  const value = rat(L * dist, 2);
  const verts = [P, Qp, Rp];
  const plane = planeFor({ polygons: [{ vertices: verts, fill: true }], points: verts.map((v, i) => dot(names[i], v)) }, { segments: [{ from: Rp, to: foot, tone: 'accent' }] }, { grid: 'full', summary: 'shapes' });
  return make(ctx, 'coordTriArea', {
    promptKey: Q('coordTriArea'),
    promptValues: { list: verts.map((v, i) => `${names[i]}${ptText(v)}`).join(', '), base: `${names[0]}${names[1]}` },
    plane,
    response: answer(value),
    explanationKey: X('coordTriArea'),
    explanationValues: { L, dist, value: num(value), foot: ptText(foot) },
    steps: [display(`${L} × ${dist} ÷ 2 = ${num(value)}`)],
    traps: traps(value, [[L * dist, K('trap.forgotHalf')], [L + dist, K('trap.addedLegs')]]),
    answerText: num(value),
  });
}

function compareTri(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const first: [number, number] = [ri(random, 3, 14), ri(random, 2, 9)];
    let second: [number, number] = [ri(random, 3, 14), ri(random, 2, 9)];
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
    const options: Option[] = (['first', 'second', 'equal'] as const).map((id) => ({ id, labelKey: K(`common.${id}`), right: id === verdict, why: id === verdict ? undefined : K('trap.compareProducts') }));
    const picked = choiceOf(options, random);
    return make(ctx, 'compareTri', {
      promptKey: Q('compareTri'),
      promptValues: { b1: first[0], h1: first[1], b2: second[0], h2: second[1], u },
      response: picked.response,
      explanationKey: X('compareTri'),
      explanationValues: { s1: num(rat(a1, 2)), s2: num(rat(a2, 2)) },
      steps: [display(`${first[0]} × ${first[1]} ÷ 2 = ${num(rat(a1, 2))}`), display(`${second[0]} × ${second[1]} ÷ 2 = ${num(rat(a2, 2))}`)],
      traps: picked.traps,
      answerText: verdict,
    });
  }
  throw new Error('no comparison found');
}

function equalBH(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 6, 11);
    const h1 = ri(random, 3, 7);
    const same = chance(random, 0.6);
    const h2 = same ? h1 : h1 + (chance(random) ? 1 : -1) * ri(random, 1, 2);
    if (h2 < 2) throw new Error('too flat');
    const c1 = ri(random, 1, b - 1);
    const c2 = ri(random, 1, b - 1);
    if (Math.abs(c1 - c2) < 3) throw new Error('apexes too close');
    const [A, B, C, D, F, G] = vertexNames(random, 6);
    const raw: Raw = { [A]: [0, 0], [B]: [b, 0], [C]: [c1, h1], [D]: [c2, h2], [F]: [c1, 0], [G]: [c2, 0] };
    const s1 = rat(b * h1, 2);
    const s2 = rat(b * h2, 2);
    const verdict = eq(s1, s2) ? 'equal' : s1.n * s2.d > s2.n * s1.d ? 'first' : 'second';
    const names = { first: `${A}${B}${C}`, second: `${A}${B}${D}` };
    const options: Option[] = [
      { id: 'equal', labelKey: K('tri.opt.equal'), right: verdict === 'equal', why: K('trap.equalButDiffers') },
      { id: 'first', labelKey: K('tri.opt.larger'), labelValues: { name: names.first }, right: verdict === 'first', why: K('trap.equalBHPickedLarger') },
      { id: 'second', labelKey: K('tri.opt.larger'), labelValues: { name: names.second }, right: verdict === 'second', why: K('trap.equalBHPickedLarger') },
    ];
    const picked = choiceOf(options, random);
    const figure = figureOf(random, raw, {
      outline: [A, B, C],
      segments: [{ a: A, b: D }, { a: B, b: D }, { a: C, b: F, dashed: true }, { a: D, b: G, dashed: true }],
      unnamed: [F, G],
      sides: [given(A, B, b), given(C, F, h1), given(D, G, h2)],
      angles: [rightAt(F, C, B), rightAt(G, D, B)],
      measures: [area('given', s1, [[A, B, C]]), area('given', s2, [[A, B, D]])],
      summary: SUMMARY('twoTriangles'),
    }, { turn: false, mirror: false });
    return make(ctx, 'equalBH', {
      promptKey: Q('equalBH'),
      promptValues: { first: names.first, second: names.second, base: `${A}${B}` },
      poly: figure,
      response: picked.response,
      explanationKey: X(verdict === 'equal' ? 'equalBHSame' : 'equalBHDiffers'),
      explanationValues: { b, h1, h2, s1: num(s1), s2: num(s2) },
      steps: [display(`${b} × ${h1} ÷ 2 = ${num(s1)}`), display(`${b} × ${h2} ÷ 2 = ${num(s2)}`)],
      traps: picked.traps,
      answerText: verdict,
    });
  });
}

// --- advanced ------------------------------------------------------------------------------------------------------------------

function dragInvariant(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const b = ri(random, 6, 10);
    const h = ri(random, 3, 6);
    const c1 = ri(random, 1, b - 1);
    const c2 = ri(random, -3, b + 3);
    if (Math.abs(c1 - c2) < 3) throw new Error('apexes too close');
    const perimeterOf = (c: number) => b + Math.hypot(c, h) + Math.hypot(b - c, h);
    if (Math.abs(perimeterOf(c1) - perimeterOf(c2)) < 0.25) throw new Error('perimeters too alike');
    const [A, B, C, D] = vertexNames(random, 4);
    const raw: Raw = { [A]: [0, 0], [B]: [b, 0], [C]: [c1, h], [D]: [c2, h] };
    const S = rat(b * h, 2);
    const options: Option[] = [
      { id: 'area', labelKey: K('tri.opt.area'), right: true },
      { id: 'perimeter', labelKey: K('tri.opt.perimeter'), right: false, why: K('trap.dragPerimeter') },
      { id: 'both', labelKey: K('tri.opt.bothSame'), right: false, why: K('trap.dragBoth') },
      { id: 'neither', labelKey: K('tri.opt.neither'), right: false, why: K('trap.dragNeither') },
    ];
    const picked = choiceOf(options, random);
    const figure = figureOf(random, raw, {
      outline: [A, B, C],
      segments: [{ a: A, b: D }, { a: B, b: D }, { a: C, b: D, dashed: true }],
      sides: [given(A, B, b)],
      measures: [area('given', S, [[A, B, C]]), area('given', S, [[A, B, D]])],
      summary: SUMMARY('twoTriangles'),
    }, { turn: false, mirror: false });
    return make(ctx, 'dragInvariant', {
      promptKey: Q('dragInvariant'),
      promptValues: { apex: C, moved: D, base: `${A}${B}`, line: `${C}${D}` },
      poly: figure,
      response: picked.response,
      explanationKey: X('dragInvariant'),
      explanationValues: { b, h, S: num(S) },
      traps: picked.traps,
      answerText: 'area',
    });
  });
}

function constructApex(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const L = ri(random, 2, 6);
  const h = ri(random, 2, 5);
  const x1 = ri(random, -4, 0);
  const y0 = ri(random, -2, 2);
  const A = pt(x1, y0);
  const B = pt(x1 + L, y0);
  const S = rat(L * h, 2);
  const names = vertexNames(random, 3);
  const isHigh: PointRule = { kind: 'yEquals', value: rat(y0 + h) };
  const isLow: PointRule = { kind: 'yEquals', value: rat(y0 - h) };
  // "At height h above or below the line": no `or` rule exists, so it is "not (neither)".
  const rule: PointRule = { kind: 'not', of: { kind: 'all', of: [{ kind: 'not', of: isHigh }, { kind: 'not', of: isLow }] } };
  const example = pt(x1 + ri(random, 0, L), y0 + h);
  const plane = planeFor({ points: [dot(names[0], A), dot(names[1], B)], segments: [{ from: A, to: B, tone: 'main' }] }, { points: [dot(names[2], example, { tone: 'accent' })] }, { alsoFit: [pt(x1, y0 + h), pt(x1, y0 - h)], summary: 'shapes', minIntervals: 8 });
  return make(ctx, 'constructApex', {
    promptKey: Q('constructApex'),
    promptValues: { A: `${names[0]}${ptText(A)}`, B: `${names[1]}${ptText(B)}`, C: names[2], S: num(S) },
    plane,
    response: { type: 'points', mode: 'one', rule, example: [example], tap: true },
    explanationKey: X('constructApex'),
    explanationValues: { L, h, S: num(S), y1: y0 + h, y2: y0 - h },
    steps: [display(`${num(S)} × 2 ÷ ${L} = ${h}`)],
    traps: [],
    answerText: ptText(example),
  });
}

function algebraTri(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const kind = pick(random, ['twoX', 'constant', 'smallHeight'] as const);
    const a = ri(random, 2, 6);
    const spec =
      kind === 'twoX'
        ? { base: '2x', height: `x + ${a}`, target: `x^2 + ${a}x`, noHalf: `2x^2 + ${2 * a}x`, sum: `3x + ${a}` }
        : kind === 'constant'
          ? { base: '6', height: `x + ${a}`, target: `3x + ${3 * a}`, noHalf: `6x + ${6 * a}`, sum: `x + ${a + 6}` }
          : { base: `x + ${a}`, height: '2', target: `x + ${a}`, noHalf: `2x + ${2 * a}`, sum: `x + ${a + 2}` };
    const t = triShape(random, 6, 2, 4);
    const response: AlgExprResponse = { type: 'algExpr', vars: ['x'], accept: { kind: 'equivalent', to: spec.target }, example: spec.target };
    const figure = triFigure(random, t, { sides: [named(t.A, t.B, spec.base), named(t.C, t.F, spec.height)] as ReturnType<typeof given>[], notToScale: true, turn: false });
    const { u } = unitsOf(random);
    return make(ctx, 'algebraTri', {
      promptKey: Q('algebraTri'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, u },
      poly: figure,
      response,
      explanationKey: X('algebraTri'),
      explanationValues: { base: spec.base, height: spec.height, value: shown(spec.target) },
      traps: [
        { answer: spec.noHalf, messageKey: K('trap.forgotHalfExpr'), values: { expr: shown(spec.noHalf) } },
        { answer: spec.sum, messageKey: K('trap.addedLegsExpr'), values: { expr: shown(spec.sum) } },
      ],
      answerText: shown(spec.target),
    });
  });
}

function diagnose(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const h = pick(random, [...SLANT.keys()]);
    const list = SLANT.get(h)!;
    const left = pick(random, list);
    const right = pick(random, list);
    const b = left.o + right.o;
    if (b > 16) throw new Error('too wide to draw');
    const t = triShape(random, b, left.o, h);
    const { u, u2 } = unitsOf(random);
    const methods = { right: rat(b * h, 2), noHalf: rat(b * h), usedSlanted: rat(b * left.s, 2), sumBH: rat(b + h) } as const;
    const kind = pick(random, ['right', 'noHalf', 'usedSlanted', 'sumBH'] as const);
    const claim: Rational = methods[kind];
    const matching = (Object.keys(methods) as (keyof typeof methods)[]).filter((name) => eq(methods[name], claim));
    if (matching.length !== 1) throw new Error('the claim fits more than one method');
    const claims = (['right', 'noHalf', 'usedSlanted', 'sumBH'] as const).map((id) => ({ id, labelKey: K(`tri.opt.diag.${id}`), holds: id === kind, why: id === kind ? undefined : K('trap.diagnoseOther'), whyValues: { claim: num(claim) } }));
    const picked = claimChoice(claims, random);
    const figure = triFigure(random, t, { sides: [given(t.A, t.B, b), given(t.C, t.F, h), given(t.A, t.C, left.s), given(t.B, t.C, right.s)], measures: [area('given', methods.right, [[t.A, t.B, t.C]])], turn: false });
    return make(ctx, 'diagnose', {
      promptKey: Q('diagnose'),
      promptValues: { name: `${t.A}${t.B}${t.C}`, claim: num(claim), u, u2 },
      poly: figure,
      response: picked.response,
      explanationKey: X(`diag.${kind}`),
      explanationValues: { b, h, s: left.s, claim: num(claim), right: num(methods.right) },
      traps: picked.traps,
      answerText: kind,
    });
  });
}

function threeBases(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  return sound(() => {
    const a = ri(random, 6, 12);
    const h1 = ri(random, 3, 9);
    const twice = a * h1;
    const options: number[] = [];
    for (let c = 4; c <= 15; c += 1) if (c !== a && twice % c === 0 && twice / c >= 2) options.push(c);
    if (options.length === 0) throw new Error('no second base');
    const c = pick(random, options);
    const h2 = twice / c;
    const [A, B, C, F, G] = vertexNames(random, 5);
    // A sketch of an acute triangle: the altitudes from C to AB and from B to AC both fall inside it.
    const raw: Raw = { [A]: [0, 0], [B]: [7, 0], [C]: [3, 5] };
    const dx = 3;
    const dy = 5;
    const t = (7 * dx) / (dx * dx + dy * dy);
    raw[F] = [3, 0];
    raw[G] = [t * dx, t * dy];
    const { u, u2 } = unitsOf(random);
    const figure = figureOf(random, raw, {
      outline: [A, B, C],
      segments: [{ a: C, b: F, dashed: true }, { a: B, b: G, dashed: true }],
      sides: [given(A, B, a), given(C, F, h1), given(A, C, c), asked(B, G)],
      angles: [rightAt(F, C, B), rightAt(G, B, C)],
      notToScale: true,
      summary: SUMMARY('twoHeights'),
    }, { turn: false, mirror: false });
    return make(ctx, 'threeBases', {
      promptKey: Q('threeBases'),
      promptValues: { name: `${A}${B}${C}`, a, h1, c, base1: `${A}${B}`, base2: `${A}${C}`, u, u2 },
      poly: figure,
      response: answer(h2),
      explanationKey: X('threeBases'),
      explanationValues: { a, h1, c, h2, double: twice },
      steps: [display(`${a} × ${h1} = ${twice}`), display(`${twice} ÷ ${c} = ${h2}`)],
      traps: traps(h2, [[h1, K('trap.sameHeight')], [rat(twice, 2 * c), K('trap.forgotDouble')], [twice, K('trap.gaveProduct')]]),
      answerText: num(h2),
    });
  });
}

const BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = {
  heightPick,
  areaBH,
  slanted,
  decimalBH,
  whyFormula,
  baseOf,
  obtuseExternal,
  missingBH,
  heightYesNo,
  coordTriArea,
  compareTri,
  equalBH,
  dragInvariant,
  constructApex,
  externalPick,
  algebraTri,
  diagnose,
  threeBases,
};

export const triAreaUnit = defineAlgUnit({
  id: 'paTri',
  prefix: 'areaUnit.tri',
  unit: 'paTri',
  families: TRI_FAMILIES,
  fluency: FLUENCY_FAMILIES,
  builders: BUILDERS,
});

export const triAreaActivity = triAreaUnit.activity;
