import { builderFor, createG5Activity, decimalQuestion, entryFrom, pick, randomInt, type G5Builder, type RandomSource } from './common';
import { fmtUnits, placesOf, UNITS } from './dec';
import { columnsOf } from './visuals/columns';
import type { G5Difficulty, G5Visual } from './types';

/**
 * Book 14 B and D (printed pp. 151-195) and book 15 C (pp. 77-92): adding and subtracting decimals. Mental and
 * horizontal first (tenths, then hundredths, a whole number with a decimal), then the missing number, then in a column
 * with the points under each other. All values are exact thousandths.
 */

export type Op = '+' | '−';

export interface CalcSpec {
  a: number;
  b: number;
  op: Op;
  result: number;
}

export const MINUS = '−';
const pickOp = (random: RandomSource): Op => (random() < 0.5 ? '+' : MINUS);
const apply = (a: number, b: number, op: Op) => (op === '+' ? a + b : a - b);

/** The decimal places of a number written as a child would write it (2 -> 0 places, 0.7 -> 1). */
const own = (units: number) => placesOf(units);

export function generateCalc(difficulty: G5Difficulty, random: RandomSource): CalcSpec {
  const op = pickOp(random);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    let a: number;
    let b: number;
    if (difficulty === 'basic') {
      a = randomInt(random, 1, 29) * 100;
      b = random() < 0.2 ? randomInt(random, 1, 2) * UNITS : randomInt(random, 1, 19) * 100;
    } else if (difficulty === 'intermediate') {
      a = random() < 0.5 ? randomInt(random, 101, 1999) * 10 : randomInt(random, 11, 199) * 100;
      b = pick(random, [randomInt(random, 1, 9) * UNITS, randomInt(random, 1, 19) * 100, randomInt(random, 1, 99) * 10, randomInt(random, 1, 9) * 10]);
    } else {
      a = pick(random, [randomInt(random, 1000, 25000) * 10, randomInt(random, 100, 2000) * 100, randomInt(random, 2, 200) * UNITS]);
      b = pick(random, [randomInt(random, 11, 1500) * 10, randomInt(random, 11, 999) * 100, randomInt(random, 1, 99) * UNITS + randomInt(random, 1, 99) * 10]);
    }
    const result = apply(a, b, op);
    if (result <= 0 || b === 0 || result > 300 * UNITS) continue;
    if (op === '+' && a < b && random() < 0.5) [a, b] = [b, a];
    if (difficulty === 'intermediate' && own(a) < 1 && own(b) < 1) continue;
    return { a, b, op, result };
  }
  return { a: 1600, b: 300, op: MINUS, result: 1300 };
}

export function places(calc: CalcSpec): number {
  return Math.max(own(calc.a), own(calc.b), own(calc.result), 1);
}

export function showNumber(units: number, p: number): string {
  return fmtUnits(units, Math.max(p, own(units)));
}

/** The answer a child gets by lining the numbers up on the right instead of on the point (a classic slip). */
export function misalignedResult(calc: CalcSpec): number | null {
  const pa = own(calc.a);
  const pb = own(calc.b);
  if (pa === pb) return null;
  const rawA = calc.a / 10 ** (3 - pa);
  const rawB = calc.b / 10 ** (3 - pb);
  const raw = apply(rawA, rawB, calc.op);
  const p = Math.max(pa, pb);
  const value = raw * 10 ** (3 - p);
  return raw > 0 && Number.isInteger(value) ? value : null;
}

export function slipsFor(calc: CalcSpec, step: number): number[] {
  const out = [calc.result + step, calc.result - step, calc.result + step * 10, calc.result - step * 10];
  const mis = misalignedResult(calc);
  if (mis !== null) out.unshift(mis);
  // adding when the sign says subtract and the other way round
  out.push(apply(calc.a, calc.b, calc.op === '+' ? MINUS : '+'));
  return out.filter((value) => value > 0 && value !== calc.result);
}

export function calcBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const calc = generateCalc(difficulty, random);
    const p = places(calc);
    const step = 10 ** (3 - p);
    const aText = showNumber(calc.a, p);
    const bText = showNumber(calc.b, p);
    const whole = Math.floor(calc.a / UNITS);
    const visual: G5Visual = difficulty === 'basic' && calc.a < 3 * UNITS && own(calc.a) <= 1 ? { kind: 'grid', whole, shaded: (calc.a % UNITS) / 100, of: 10 } : { kind: 'none' };
    return decimalQuestion({
      id: `g5calc-${index}`,
      prompt: `${aText} ${calc.op} ${bText}`,
      answer: calc.result,
      places: p,
      wrong: slipsFor(calc, step),
      step,
      random,
      payload: { promptKey: 'grade5Dec.addSub.prompt.calc', math: `${aText} ${calc.op} ${bText} = ?`, visual, response: entryFrom(difficulty, 'intermediate'), explainKey: calc.op === '+' ? 'grade5Dec.addSub.explain.add' : 'grade5Dec.addSub.explain.sub' },
    });
  });
}

export const CALC_SKILL = 'g5DecAddSub';
export const calcActivity = createG5Activity(CALC_SKILL, `grade5Dec.addSub.skills.${CALC_SKILL}`, calcBuilder());

/* ------------------------------------------------------------------ missing number */

export type MissingForm = 'addRight' | 'addLeft' | 'subRight' | 'subLeft';

export interface MissingSpec {
  form: MissingForm;
  known: number;
  total: number;
  missing: number;
}

export function generateMissing(difficulty: G5Difficulty, random: RandomSource): MissingSpec {
  const form = pick(random, ['addRight', 'addLeft', 'subRight', 'subLeft'] as MissingForm[]);
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const small = difficulty === 'basic' ? randomInt(random, 1, 19) * 100 : difficulty === 'intermediate' ? randomInt(random, 1, 99) * 10 + randomInt(random, 0, 9) * 100 : pick(random, [randomInt(random, 1, 999) * 10, randomInt(random, 1, 99) * 10, randomInt(random, 2, 12) * UNITS + randomInt(random, 1, 99) * 10]);
    const known = difficulty === 'basic' ? randomInt(random, 1, 29) * 100 : difficulty === 'intermediate' ? randomInt(random, 1, 999) * 10 + (random() < 0.3 ? UNITS * randomInt(random, 1, 5) : 0) : pick(random, [randomInt(random, 100, 3000) * 10, randomInt(random, 1, 12) * UNITS, randomInt(random, 11, 1200) * 10]);
    if (small <= 0 || known <= 0) continue;
    // addition: known + missing = total. Subtraction: total - missing = known (subRight) or missing - known = small... built below.
    if (form === 'addRight' || form === 'addLeft') return { form, known, missing: small, total: known + small };
    if (form === 'subRight') return { form, known, missing: small, total: known + small }; // total - ? = known
    return { form, known, missing: known + small, total: small }; // ? - known = small
  }
  return { form, known: 400, missing: 190, total: 590 };
}

export function missingMath(spec: MissingSpec, p: number): string {
  const k = showNumber(spec.known, p);
  const t = showNumber(spec.total, p);
  switch (spec.form) {
    case 'addRight':
      return `${k} + ? = ${t}`;
    case 'addLeft':
      return `? + ${k} = ${t}`;
    case 'subRight':
      return `${t} − ? = ${k}`;
    default:
      return `? − ${k} = ${t}`;
  }
}

export function missingBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateMissing(difficulty, random);
    const p = Math.max(own(spec.known), own(spec.total), own(spec.missing), 1);
    const step = 10 ** (3 - p);
    const alt = spec.form === 'subLeft' ? spec.total - spec.known : spec.form === 'subRight' ? spec.total + spec.known : spec.total + spec.known;
    return decimalQuestion({
      id: `g5miss-${index}`,
      prompt: missingMath(spec, p),
      answer: spec.missing,
      places: p,
      wrong: [alt, spec.missing + step, spec.missing - step, spec.missing + step * 10, spec.missing - step * 10, spec.total + spec.known].filter((value) => value > 0 && value !== spec.missing),
      step,
      random,
      payload: { promptKey: 'grade5Dec.addSub.prompt.missing', math: missingMath(spec, p), visual: { kind: 'none' }, response: entryFrom(difficulty, 'intermediate'), explainKey: 'grade5Dec.addSub.explain.missing' },
    });
  });
}

export const MISSING_SKILL = 'g5DecMissing';
export const missingActivity = createG5Activity(MISSING_SKILL, `grade5Dec.addSub.skills.${MISSING_SKILL}`, missingBuilder());

/* ------------------------------------------------------------------ vertical (in a column) */

export interface ColumnWork {
  /** One entry per digit column of the padded numbers (left to right): carry into it, lend from it, borrow into it. */
  carry: boolean[];
  lends: boolean[];
  borrows: boolean[];
  wholeLen: number;
  fractionLen: number;
}

function digitsOf(units: number, wholeLen: number, fractionLen: number): number[] {
  const whole = String(Math.floor(units / UNITS)).padStart(wholeLen, '0');
  const fraction = String(units % UNITS).padStart(3, '0').slice(0, fractionLen);
  return [...whole, ...fraction].map(Number);
}

/** Works the column calculation digit by digit: which columns receive a carry, lend a one or borrow ten. */
export function columnWork(a: number, b: number, op: Op, resultText: string): ColumnWork {
  const { wholeLen, fractionLen } = columnsOf(showNumber(a, own(a)), showNumber(b, own(b)), resultText);
  const top = digitsOf(a, wholeLen, fractionLen);
  const bottom = digitsOf(b, wholeLen, fractionLen);
  const count = top.length;
  const carry = Array.from({ length: count }, () => false);
  const lends = carry.slice();
  const borrows = carry.slice();
  if (op === '+') {
    let c = 0;
    for (let i = count - 1; i >= 0; i -= 1) {
      c = top[i] + bottom[i] + c >= 10 ? 1 : 0;
      if (c && i > 0) carry[i - 1] = true;
    }
  } else {
    const work = top.slice();
    for (let i = count - 1; i >= 0; i -= 1) {
      if (work[i] < bottom[i]) {
        borrows[i] = true;
        work[i] += 10;
        if (i > 0) {
          lends[i - 1] = true;
          work[i - 1] -= 1;
        }
      }
    }
  }
  return { carry, lends, borrows, wholeLen, fractionLen };
}

export function regroupCount(work: ColumnWork): number {
  return work.carry.filter(Boolean).length + work.borrows.filter(Boolean).length;
}

export function hasChain(work: ColumnWork): boolean {
  return work.lends.some((lend, i) => lend && work.borrows[i]);
}

/** One mark per display column (the point column included). */
export function marksFor(work: ColumnWork, op: Op): string[] {
  const out: string[] = [];
  const digits = work.carry.length;
  for (let i = 0; i < digits; i += 1) {
    if (i === work.wholeLen && work.fractionLen > 0) out.push('');
    out.push(op === '+' ? (work.carry[i] ? '1' : '') : work.lends[i] ? '−1' : work.borrows[i] ? '+10' : '');
  }
  return out;
}

export interface VerticalSpec extends CalcSpec {
  work: ColumnWork;
}

export function generateVertical(difficulty: G5Difficulty, random: RandomSource): VerticalSpec {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const op = pickOp(random);
    let a: number;
    let b: number;
    if (difficulty === 'basic') {
      const p = pick(random, [1, 2]);
      const f = 10 ** (3 - p);
      a = randomInt(random, 1, 80) * UNITS + randomInt(random, 1, 10 ** p - 1) * f;
      b = randomInt(random, 1, 40) * UNITS + randomInt(random, 1, 10 ** p - 1) * f;
    } else if (difficulty === 'intermediate') {
      const p = pick(random, [1, 2, 2]);
      const f = 10 ** (3 - p);
      a = randomInt(random, 1, 90) * UNITS + randomInt(random, 1, 10 ** p - 1) * f;
      b = randomInt(random, 0, 60) * UNITS + randomInt(random, 1, 10 ** p - 1) * f;
    } else {
      const shapes: [number, number][] = [[2, 1], [1, 2], [2, 0], [0, 2], [3, 2], [2, 3]];
      const [pa, pb] = pick(random, shapes);
      const fa = 10 ** (3 - pa);
      const fb = 10 ** (3 - pb);
      a = randomInt(random, 1, 200) * UNITS + (pa > 0 ? randomInt(random, 1, 10 ** pa - 1) * fa : 0);
      b = randomInt(random, 0, 100) * UNITS + (pb > 0 ? randomInt(random, 1, 10 ** pb - 1) * fb : 0);
      if (pb === 0 && b === 0) b = UNITS * randomInt(random, 1, 9);
    }
    if (op === MINUS && a <= b) [a, b] = [b, a];
    const finalResult = apply(a, b, op);
    if (finalResult <= 0 || finalResult > 999 * UNITS) continue;
    const resultText = fmtUnits(finalResult, Math.max(own(finalResult), 0));
    const work = columnWork(a, b, op, resultText);
    const regroup = regroupCount(work);
    if (difficulty === 'basic' && regroup > 0) continue;
    if (difficulty !== 'basic' && regroup === 0) continue;
    if (difficulty === 'intermediate' && (hasChain(work) || regroup > 2)) continue;
    return { a, b, op, result: finalResult, work };
  }
  const a = 1460;
  const b = 390;
  return { a, b, op: '+', result: a + b, work: columnWork(a, b, '+', '1.85') };
}

export function verticalBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateVertical(difficulty, random);
    const p = Math.max(own(spec.result), 1);
    const topText = showNumber(spec.a, own(spec.a));
    const bottomText = showNumber(spec.b, own(spec.b));
    const marks = difficulty === 'hard' ? [] : marksFor(spec.work, spec.op);
    return decimalQuestion({
      id: `g5vert-${index}`,
      prompt: `${topText} ${spec.op} ${bottomText}`,
      answer: spec.result,
      places: Math.max(p, own(spec.a), own(spec.b)),
      wrong: slipsFor(spec, 10 ** (3 - Math.max(p, own(spec.a), own(spec.b)))),
      step: 10 ** (3 - Math.max(p, own(spec.a), own(spec.b))),
      random,
      payload: {
        promptKey: 'grade5Dec.addSub.prompt.vertical',
        visual: { kind: 'vertical', op: spec.op, top: topText, bottom: bottomText, result: null, resultShape: fmtUnits(spec.result, Math.max(p, own(spec.a), own(spec.b))), marks },
        response: entryFrom(difficulty, 'intermediate'),
        explainKey: spec.op === '+' ? 'grade5Dec.addSub.explain.verticalAdd' : 'grade5Dec.addSub.explain.verticalSub',
      },
    });
  });
}

export const VERTICAL_SKILL = 'g5DecVertical';
export const verticalActivity = createG5Activity(VERTICAL_SKILL, `grade5Dec.addSub.skills.${VERTICAL_SKILL}`, verticalBuilder());
