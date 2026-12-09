/**
 * G7A-06 (textbook gap, ch. 18 pp. 216-217) — substituting a COMPOUND
 * expression. "a + b = 3: find 2(a + b), (a + b) : 12, b + a − 10, −a − b."
 * Nothing is solved for a or b: the value of the whole sub-expression is
 * known, and the student replaces it as one block (and sees why an expression
 * that is not built from that block cannot be found).
 *
 * Every target carries its value from a closed formula AND is re-checked here
 * by evaluating the printed expression, with the exact engine, at several
 * pairs of numbers that satisfy the given. A target whose value changes
 * between pairs can never be generated; the "which can you find" choices are
 * decided the same way (the right one is constant on every pair, each wrong
 * one takes at least two different values).
 */
import { eq, formatRational, rat, sub, type Rational } from '../rational';
import { evaluate, isUndefined } from '../exprTree';
import { pickRandom, randomInt, type Random } from '../generatorKit';
import type { SignedQuestion, Trap } from '../question';
import { dedupeTraps, numeric, type Ctx } from './mulDivKit';
import { K, T, choiceOf, makeFor, pickMany, type Option } from './algKit';
import { book, fmt, par } from './algBook';

const make = makeFor('algSubstitution');
const C = (name: string): string => K(`compound.${name}`);

export type RelationId = 'sum' | 'diff' | 'prod' | 'quot';

interface Target {
  /** Trusted expression text (the engine grammar). */
  text: string;
  value: Rational;
  /** Worked lines, in the book's signs. The last line ends with the value. */
  lines: string[];
  trap?: { value: Rational; key: string };
}

interface Spec {
  rel: RelationId;
  u: string;
  v: string;
  /** The given value of the core expression (a whole number). */
  s: number;
  /** The core expression as trusted text: `a+b`, `a−b`, `ab`, `a÷b`. */
  core: string;
}

interface Maker {
  /** 1: a first look (one operation round the block); 2: reordering, signs, powers, fractions. */
  level: 1 | 2;
  make: (spec: Spec, random: Random) => Target | null;
}

const coreText = (rel: RelationId, u: string, v: string): string => ({ sum: `${u}+${v}`, diff: `${u}−${v}`, prod: `${u}${v}`, quot: `${u}÷${v}` })[rel];

/** Pairs of numbers that satisfy the given (exact rationals). */
export function samplePairs(rel: RelationId, u: string, v: string, s: number): Record<string, Rational>[] {
  const ts = [-4, -1, 0, 2, 5];
  const nonZero = [1, 2, -1, -3, 5];
  switch (rel) {
    case 'sum':
      return ts.map((t) => ({ [u]: rat(t), [v]: rat(s - t) }));
    case 'diff':
      return ts.map((t) => ({ [u]: rat(t + s), [v]: rat(t) }));
    case 'prod':
      return nonZero.map((t) => ({ [u]: rat(t), [v]: rat(s, t) }));
    case 'quot':
      return nonZero.map((t) => ({ [u]: rat(s * t), [v]: rat(t) }));
  }
}

/** The values an expression takes over the pairs (`null` where it is undefined). */
function valuesOver(text: string, spec: Spec): (Rational | null)[] {
  const node = T(text, [spec.u, spec.v]);
  return samplePairs(spec.rel, spec.u, spec.v, spec.s).map((env) => {
    const value = evaluate(node, env);
    return isUndefined(value) ? null : value;
  });
}

/** Constant over every pair: the value this returns, otherwise `null`. */
export function constantValue(text: string, spec: Spec): Rational | null {
  const values = valuesOver(text, spec);
  if (values.some((value) => value === null)) return null;
  const first = values[0]!;
  return values.every((value) => eq(value!, first)) ? first : null;
}

const L = (spec: Spec, text: string, ...rest: string[]): string => [book(text, [spec.u, spec.v]), ...rest].join(' = ');

// --- targets ----------------------------------------------------------------------------------------------------------------------

const times: Maker = {
  level: 1,
  make: (spec, random) => {
    const k = randomInt(random, 2, 6);
    const text = `${k}(${spec.core})`;
    return { text, value: rat(k * spec.s), lines: [L(spec, text, `${k} · ${par(spec.s)}`, fmt(k * spec.s))], trap: { value: rat(k + spec.s), key: 'plusInstead' } };
  },
};

function over(requireDivisor: boolean): Maker {
  return {
    level: requireDivisor ? 1 : 2,
    make: (spec, random) => {
      const options = requireDivisor ? [2, 3, 4, 5, 6, 10, 12].filter((d) => spec.s % d === 0) : [2, 3, 4, 5, 6, 8, 12];
      if (options.length === 0) return null;
      const d = pickRandom(random, options);
      const value = rat(spec.s, d);
      const text = `(${spec.core})÷${d}`;
      return { text, value, lines: [L(spec, text, `${par(spec.s)} : ${d}`, fmt(value))], trap: { value: rat(d, spec.s), key: 'swapped' } };
    },
  };
}

const distributed: Maker = {
  level: 1,
  make: (spec, random) => {
    const k = randomInt(random, 2, 6);
    const op = spec.rel === 'sum' ? '+' : '−';
    const text = `${k}${spec.u}${op}${k}${spec.v}`;
    return {
      text,
      value: rat(k * spec.s),
      lines: [L(spec, text, `${k}(${spec.u} ${op} ${spec.v})`, `${k} · ${par(spec.s)}`, fmt(k * spec.s))],
      trap: { value: rat(k + spec.s), key: 'plusInstead' },
    };
  },
};

const power: Maker = {
  level: 2,
  make: (spec, random) => {
    const e = Math.abs(spec.s) <= 4 && random() < 0.4 ? 3 : 2;
    if (Math.abs(spec.s) > 9) return null;
    const value = rat(spec.s ** e);
    const text = `(${spec.core})^${e}`;
    return { text, value, lines: [L(spec, text, `${par(spec.s)}^${e}`, fmt(value))], trap: { value: rat(e * spec.s), key: 'powerAsTimes' } };
  },
};

/** `b + a − 10`: the same block written in the other order, then one more step. */
const reordered: Maker = {
  level: 1,
  make: (spec, random) => {
    const k = randomInt(random, 2, 12);
    const plus = random() < 0.3;
    const text = `${spec.v}+${spec.u}${plus ? '+' : '−'}${k}`;
    const value = rat(plus ? spec.s + k : spec.s - k);
    return {
      text,
      value,
      lines: [`${spec.v} + ${spec.u} = ${spec.u} + ${spec.v} = ${fmt(spec.s)}`, L(spec, text, `${par(spec.s)} ${plus ? '+' : '−'} ${k}`, fmt(value))],
      trap: { value: rat(spec.s), key: 'unfinished' },
    };
  },
};

/** `−a − b` is the opposite of `a + b`. */
const oppositeSum: Maker = {
  level: 2,
  make: (spec) => {
    const text = `−${spec.u}−${spec.v}`;
    return { text, value: rat(-spec.s), lines: [L(spec, text, `−(${spec.u} + ${spec.v})`, `−${par(spec.s)}`, fmt(-spec.s))], trap: { value: rat(spec.s), key: 'signLost' } };
  },
};

/** `b − a` (and `−a + b`) is the opposite of `a − b`. */
const oppositeDiff: Maker = {
  level: 2,
  make: (spec, random) => {
    const text = random() < 0.5 ? `${spec.v}−${spec.u}` : `−${spec.u}+${spec.v}`;
    return { text, value: rat(-spec.s), lines: [L(spec, text, `−(${spec.u} − ${spec.v})`, `−${par(spec.s)}`, fmt(-spec.s))], trap: { value: rat(spec.s), key: 'signLost' } };
  },
};

const minusBlock: Maker = {
  level: 2,
  make: (spec, random) => {
    const k = randomInt(random, 10, 30);
    const m = randomInt(random, 2, 6);
    if (spec.rel === 'sum') {
      const text = `${k}−${m}(${spec.core})`;
      return {
        text,
        value: rat(k - m * spec.s),
        lines: [L(spec, text, `${k} − ${m} · ${par(spec.s)}`, `${k} − ${par(m * spec.s)}`, fmt(k - m * spec.s))],
        trap: { value: rat((k - m) * spec.s), key: 'orderOfOps' },
      };
    }
    const text = `${k}−(${spec.core})`;
    return { text, value: rat(k - spec.s), lines: [L(spec, text, `${k} − ${par(spec.s)}`, fmt(k - spec.s))], trap: { value: rat(k + spec.s), key: 'minusBlock' } };
  },
};

const unfinished: Maker = {
  level: 1,
  make: (spec, random) => {
    const k = randomInt(random, 2, 9);
    const text = spec.rel === 'prod' ? `${spec.core}−${k}` : spec.rel === 'quot' ? `${spec.core}+${k}` : `${spec.core}+${k}`;
    const minus = spec.rel === 'prod';
    const value = rat(minus ? spec.s - k : spec.s + k);
    return { text, value, lines: [L(spec, text, `${par(spec.s)} ${minus ? '−' : '+'} ${k}`, fmt(value))], trap: { value: rat(spec.s), key: 'unfinished' } };
  },
};

const twiceProduct: Maker = {
  level: 2,
  make: (spec, random) => {
    const k = randomInt(random, 2, 6);
    const text = `${k}${spec.u}${spec.v}`;
    return { text, value: rat(k * spec.s), lines: [L(spec, text, `${k} · ${spec.u}${spec.v}`, `${k} · ${par(spec.s)}`, fmt(k * spec.s))], trap: { value: rat(k + spec.s), key: 'plusInstead' } };
  },
};

const squaredProduct: Maker = {
  level: 2,
  make: (spec, random) => {
    if (Math.abs(spec.s) > 9) return null;
    const k = randomInt(random, 2, 20);
    const text = `(${spec.core})^2−${k}`;
    const value = rat(spec.s * spec.s - k);
    return { text, value, lines: [L(spec, text, `${par(spec.s)}^2 − ${k}`, `${spec.s * spec.s} − ${k}`, fmt(value))], trap: { value: rat(2 * spec.s - k), key: 'powerAsTimes' } };
  },
};

const overProduct: Maker = {
  level: 2,
  make: (spec, random) => {
    const k = randomInt(random, 2, 12);
    const m = randomInt(random, 2, 9);
    const text = `${k}÷(${spec.core})+${m}`;
    const quotient = rat(k, spec.s);
    const value = rat(k + m * spec.s, spec.s);
    return { text, value, lines: [L(spec, text, `${k} : ${par(spec.s)} + ${m}`, `${fmt(quotient)} + ${m}`, fmt(value))] };
  },
};

const timesQuotient: Maker = {
  level: 2,
  make: (spec, random) => {
    const k = randomInt(random, 2, 5);
    const text = `−${k}(${spec.core})`;
    return { text, value: rat(-k * spec.s), lines: [L(spec, text, `−${k} · ${par(spec.s)}`, fmt(-k * spec.s))], trap: { value: rat(k * spec.s), key: 'signLost' } };
  },
};

const reciprocal: Maker = {
  level: 2,
  make: (spec) => {
    const text = `${spec.v}÷${spec.u}`;
    const value = rat(1, spec.s);
    return { text, value, lines: [L(spec, text, `1 : (${spec.u} : ${spec.v})`, `1 : ${par(spec.s)}`, fmt(value))], trap: { value: rat(spec.s), key: 'notReciprocal' } };
  },
};

const reciprocalMinus: Maker = {
  level: 2,
  make: (spec) => {
    const text = `${spec.v}÷${spec.u}−1`;
    const recip = rat(1, spec.s);
    const value = sub(recip, rat(1));
    return { text, value, lines: [L(spec, text, `1 : ${par(spec.s)} − 1`, `${fmt(recip)} − 1`, fmt(value))] };
  },
};

const MAKERS: Record<RelationId, Maker[]> = {
  sum: [times, over(true), over(false), distributed, reordered, oppositeSum, minusBlock, power],
  // `reordered` writes `b + a`, which is the given block only for a sum.
  diff: [times, over(true), over(false), distributed, oppositeDiff, minusBlock, power, unfinished],
  prod: [twiceProduct, unfinished, squaredProduct, overProduct],
  quot: [unfinished, timesQuotient, reciprocal, reciprocalMinus],
};

const LETTERS: Record<RelationId, [string, string][]> = {
  sum: [['a', 'b'], ['x', 'y'], ['m', 'n'], ['p', 'q']],
  diff: [['a', 'b'], ['x', 'y'], ['m', 'n'], ['p', 'q']],
  prod: [['n', 'p'], ['a', 'b'], ['x', 'y']],
  quot: [['k', 'm'], ['a', 'b'], ['x', 'y']],
};

/** The given value: a whole number; nothing is asked at zero for a product or quotient. */
function givenValue(rel: RelationId, random: Random, advanced: boolean): number {
  const magnitude = rel === 'prod' || rel === 'quot' ? pickRandom(random, [2, 3, 4, 5, 6, 8, 10, 12]) : randomInt(random, 2, 12);
  return advanced && random() < 0.5 ? -magnitude : magnitude;
}

function newSpec(random: Random, rel: RelationId, advanced: boolean): Spec {
  const [u, v] = pickRandom(random, LETTERS[rel]);
  return { rel, u, v, s: givenValue(rel, random, advanced), core: coreText(rel, u, v) };
}

/** `a + b = 3` as it is printed. */
const givenText = (spec: Spec): string => `${book(spec.core, [spec.u, spec.v])} = ${fmt(spec.s)}`;

function pickTarget(spec: Spec, random: Random, level: 1 | 2): Target {
  const pool = MAKERS[spec.rel].filter((maker) => level === 2 || maker.level === 1);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const maker = pickRandom(random, pool);
    const target = maker.make(spec, random);
    if (!target) continue;
    // A closed formula is not trusted: the printed expression must take this value at every pair that fits the given.
    const found = constantValue(target.text, spec);
    if (!found || !eq(found, target.value)) throw new Error(`compound target ${target.text} is not constant ${fmt(target.value)} for ${givenText(spec)}`);
    return target;
  }
  throw new Error('compound: no target');
}

const answerStyle = (value: Rational) => (value.d === 1 ? 'auto' : 'fraction');

/** Trap answers are written in the response's number style, which is how typed answers are normalised before they are compared. */
const trapsOf = (target: Target): Trap[] => {
  const style = answerStyle(target.value);
  return target.trap ? dedupeTraps([{ answer: formatRational(target.trap.value, style), messageKey: C(`trap.${target.trap.key}`) }], [formatRational(target.value, style)]) : [];
};

// --- families ----------------------------------------------------------------------------------------------------------------------

export function compoundSub(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const advanced = difficulty === 'advanced';
  const rel = pickRandom(random, advanced ? (['sum', 'diff', 'prod', 'quot', 'sum', 'diff'] as RelationId[]) : (['sum', 'sum', 'diff', 'diff', 'prod', 'quot'] as RelationId[]));
  const spec = newSpec(random, rel, advanced);
  const target = pickTarget(spec, random, advanced ? 2 : 1);
  return make(ctx, 'compoundSub', {
    promptKey: C('q.sub'),
    promptValues: { u: spec.u, v: spec.v, given: givenText(spec) },
    expression: book(target.text, [spec.u, spec.v]),
    response: { ...numeric(target.value, answerStyle(target.value)) },
    explanationKey: C('x.sub'),
    explanationValues: { given: givenText(spec), answer: fmt(target.value) },
    steps: target.lines,
    traps: trapsOf(target),
    answerText: formatRational(target.value, 'fraction'),
  });
}

const NOT_CONSTANT: Record<RelationId, (u: string, v: string) => string[]> = {
  sum: (u, v) => [`${u}−${v}`, `${u}${v}`, `2${u}+${v}`, `${u}+2${v}`, `${u}^2+${v}`, `${u}${v}+${u}`],
  diff: (u, v) => [`${u}+${v}`, `${u}${v}`, `2${u}−${v}`, `${u}−2${v}`, `${u}^2−${v}`, `${u}${v}−${u}`],
  prod: (u, v) => [`${u}+${v}`, `${u}−${v}`, `${u}${v}+${u}`, `3${u}+${v}`],
  quot: (u, v) => [`${u}+${v}`, `${u}−${v}`, `${u}${v}`, `${u}÷${v}+${v}`],
};

/** Which expression can be found from the given alone. Only sum and difference (whole-number pairs), so the evidence is easy to read. */
export function knownValue(ctx: Ctx): SignedQuestion {
  const { random, difficulty } = ctx;
  const advanced = difficulty === 'advanced';
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const rel = pickRandom(random, ['sum', 'diff'] as RelationId[]);
    const spec = newSpec(random, rel, advanced);
    const vars = [spec.u, spec.v];
    const right = pickTarget(spec, random, advanced ? 2 : 1);
    const rightText = book(right.text, vars);
    // Wrong options: constant on no pair set (two different values exist among the pairs).
    const wrongs: { text: string; low: [Record<string, Rational>, Rational]; high: [Record<string, Rational>, Rational] }[] = [];
    for (const candidate of pickMany(NOT_CONSTANT[rel](spec.u, spec.v), 6, random)) {
      const values = valuesOver(candidate, spec);
      if (values.some((value) => value === null)) continue;
      const pairs = samplePairs(rel, spec.u, spec.v, spec.s);
      const second = values.findIndex((value) => !eq(value!, values[0]!));
      if (second < 0) continue;
      const shown = book(candidate, vars);
      if (shown === rightText || wrongs.some((entry) => entry.text === shown)) continue;
      wrongs.push({ text: shown, low: [pairs[0], values[0]!], high: [pairs[second], values[second]!] });
    }
    if (wrongs.length < 3) continue;
    const envText = (env: Record<string, Rational>) => `${spec.u} = ${fmt(env[spec.u])}, ${spec.v} = ${fmt(env[spec.v])}`;
    const options: Option[] = [
      { id: rightText, right: true },
      ...wrongs.slice(0, 3).map((wrong) => ({
        id: wrong.text,
        why: C('trap.notDetermined'),
        whyValues: { expr: wrong.text, one: envText(wrong.low[0]), r1: fmt(wrong.low[1]), two: envText(wrong.high[0]), r2: fmt(wrong.high[1]) },
      })),
    ];
    const { response, traps, answerText } = choiceOf(options, random);
    return make(ctx, 'knownValue', {
      promptKey: C('q.known'),
      promptValues: { u: spec.u, v: spec.v, given: givenText(spec) },
      response,
      explanationKey: C('x.known'),
      explanationValues: { answer: rightText, given: givenText(spec), result: fmt(right.value) },
      steps: right.lines,
      traps,
      answerText,
    });
  }
  throw new Error('knownValue: no options');
}

interface Story {
  id: string;
}
const STORIES: Story[] = [{ id: 'tickets' }, { id: 'pens' }, { id: 'boxes' }];

/** The book's family-tickets task (ch. 18 ex. 74): the price of a pair is known, so the price of several pairs is p times it. */
export function compoundStory(ctx: Ctx): SignedQuestion {
  const { random } = ctx;
  const story = pickRandom(random, STORIES);
  const [u, v] = pickRandom(random, [['b', 'k'], ['x', 'y'], ['a', 'c']] as [string, string][]);
  const spec: Spec = { rel: 'sum', u, v, s: pickRandom(random, [20, 30, 40, 50, 60, 80, 100, 120, 150]), core: `${u}+${v}` };
  const p = randomInt(random, 2, 6);
  const text = `${p}(${spec.core})`;
  const value = rat(p * spec.s);
  const found = constantValue(text, spec);
  if (!found || !eq(found, value)) throw new Error('compoundStory: not constant');
  const traps = dedupeTraps(
    [
      { answer: String(spec.s), messageKey: C('trap.storyOnce') },
      { answer: String(p + spec.s), messageKey: C('trap.plusInstead') },
    ],
    [String(p * spec.s)],
  );
  return make(ctx, 'compoundStory', {
    promptKey: C(`q.story.${story.id}`),
    promptValues: { u, v, given: givenText(spec), p },
    response: numeric(value, 'auto'),
    explanationKey: C('x.story'),
    explanationValues: { p, value: spec.s, answer: String(p * spec.s) },
    steps: [`${p}(${u} + ${v}) = ${p} · ${spec.s} = ${p * spec.s}`],
    traps,
    answerText: String(p * spec.s),
  });
}

export const COMPOUND_BUILDERS: Record<string, (ctx: Ctx) => SignedQuestion> = { compoundSub, knownValue, compoundStory };

export const COMPOUND_SKILLS: Record<string, string> = {
  compoundSub: 'Given a + b = 3 (or a − b, ab, a : b), find the value of 2(a + b), (a + b) : 12, b + a − 10, −a − b without finding a and b',
  knownValue: 'Which expression has a value that the given determines (and which changes with the numbers chosen)',
  compoundStory: 'A story where the price of a pair is given (b + k = 120) and several pairs are bought',
};

