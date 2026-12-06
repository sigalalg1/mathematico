import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer as sharedCanonicalAnswer } from '../answers';
import {
  abs,
  add,
  cmp,
  distance,
  eq,
  formatRational,
  mul,
  neg,
  parseRational,
  rat,
  sameSet,
  sign,
  sortAscending,
  sub,
  type Rational,
} from '../rational';
import {
  inferStep,
  isConsistentLabelling,
  labeledIndices,
  tickAt,
  tickIndexOf,
  tickValues,
} from '../numberLineModel';
import {
  encodeOrder,
  encodePair,
  encodeSet,
  findMisconception,
  gradeAnswer,
  satisfiesPair,
  type LineSpec,
  type SignedQuestion,
} from '../question';
import { assertQuestionIsSound, SIGNED_DIFFICULTIES } from '../generatorKit';
import { FAMILIES, generateNumberLineQuestions, numberLineActivity } from '../units/numberLineQuestions';
import { lookupCopy, missingCopy } from './copy';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 60_000 });

const SEEDS = 300;
type Level = (typeof SIGNED_DIFFICULTIES)[number];

const sessions = new Map<string, SignedQuestion[]>();
function session(difficulty: Level, seed: number): SignedQuestion[] {
  const id = `${difficulty}:${seed}`;
  const cached =
    sessions.get(id) ?? generateNumberLineQuestions({ difficulty, count: 20, seed }).flatMap((entry) => (entry.payload ? [entry.payload] : []));
  sessions.set(id, cached);
  return cached;
}
const everything: SignedQuestion[] = SIGNED_DIFFICULTIES.flatMap((difficulty) =>
  Array.from({ length: SEEDS }, (_, seed) => session(difficulty, seed)).flat(),
);

const num = (text: string | undefined): Rational => {
  const value = parseRational(text ?? '');
  if (!value) throw new Error(`not a number: ${text}`);
  return value;
};
const pv = (q: SignedQuestion, name: string): Rational => num(q.promptValues?.[name] as string | undefined);
const pointsOf = (q: SignedQuestion) => q.line?.points ?? [];
const DOMAIN: Rational[] = Array.from({ length: 481 }, (_, i) => rat(i - 240, 20));

/** Which tick indices show a number (so would give away a value)? */
function shownIndices(line: LineSpec): number[] {
  const labelled = labeledIndices(line.scale, line.labels);
  const zero = tickIndexOf(line.scale, rat(0));
  if (zero !== null && (line.forceZeroLabel ?? true) && !labelled.includes(zero)) labelled.push(zero);
  return labelled;
}

/** The value of a tick read from two labelled ticks only (never from the scale's own step). */
function readFromLabels(line: LineSpec, value: Rational): Rational {
  const shown = shownIndices(line).filter((index) => line.labelOverrides?.[index] === undefined);
  expect(shown.length).toBeGreaterThanOrEqual(2);
  const [i, j] = [shown[0], shown[1]];
  const step = inferStep(tickAt(line.scale, i), i, tickAt(line.scale, j), j);
  expect(step).not.toBeNull();
  const p = tickIndexOf(line.scale, value);
  expect(p).not.toBeNull();
  return add(tickAt(line.scale, i), mul(step!, rat((p as number) - i)));
}

function expression(q: SignedQuestion): string[] {
  return (q.expression ?? '').split(/\s*[<□]\s*|\s+□\s+/).filter(Boolean);
}

/** Independent statement of which numbers a numeric question accepts; null = not a plain numeric family. */
function expectedAccept(q: SignedQuestion): ((x: Rational) => boolean) | null {
  const f = q.family;
  const a = pointsOf(q)[0];
  const b = pointsOf(q)[1];
  if (/^(readValue\.(scaled|decimal)|scaleInfer\.value|decimalFractionLines\.read|verticalRead\.read)$/.test(f)) {
    const value = readFromLabels(q.line!, a.value);
    expect(eq(value, a.value)).toBe(true);
    return (x) => eq(x, value);
  }
  if (f === 'readValue.integer') return (x) => eq(x, a.value);
  if (f.startsWith('distance.')) {
    const d = abs(sub(a.value, b.value));
    return (x) => eq(x, d);
  }
  if (f === 'compare.between') {
    const [low, high] = expression(q).map(num);
    return (x) => cmp(x, low) > 0 && cmp(x, high) < 0;
  }
  if (f === 'between.number') return (x) => cmp(x, a.value) > 0 && cmp(x, b.value) < 0;
  if (f === 'between.count') {
    let n = 0;
    for (let k = -40; k <= 40; k += 1) if (cmp(rat(k), a.value) > 0 && cmp(rat(k), b.value) < 0) n += 1;
    return (x) => eq(x, rat(n));
  }
  if (f === 'missingLabel.scale') {
    const missing = Number(Object.keys(q.line!.labelOverrides!)[0]);
    const known = shownIndices(q.line!).filter((index) => index !== missing);
    const step = inferStep(tickAt(q.line!.scale, known[0]), known[0], tickAt(q.line!.scale, known[1]), known[1])!;
    const value = add(tickAt(q.line!.scale, known[0]), mul(step, rat(missing - known[0])));
    return (x) => eq(x, value);
  }
  if (f === 'scaleInfer.step') {
    const [i, j] = shownIndices(q.line!);
    const step = inferStep(tickAt(q.line!.scale, i), i, tickAt(q.line!.scale, j), j)!;
    return (x) => eq(x, step);
  }
  if (f === 'atDistance.direction') {
    const d = pv(q, 'distance');
    const target = q.promptKey.endsWith('Right') ? add(a.value, d) : sub(a.value, d);
    return (x) => eq(x, target);
  }
  if (f === 'atDistance.reverse') {
    const c = pv(q, 'center');
    const d = pv(q, 'distance');
    return (x) => eq(distance(x, c), d) && sign(x) === -sign(c);
  }
  if (f === 'alwaysTrue.counterexample') {
    if (q.promptKey.endsWith('counterAbs')) {
      const bound = pv(q, 'b');
      return (x) => cmp(x, bound) < 0 && !(cmp(abs(x), bound) < 0);
    }
    if (q.promptKey.endsWith('counterOpposite')) return (x) => !(sign(neg(x)) < 0);
    const n = pv(q, 'n');
    return (x) => cmp(x, n) < 0 && !(sign(x) < 0);
  }
  if (f === 'context.write') {
    const n = pv(q, 'n');
    const positive = /\.(above|credit|after)$/.test(q.promptKey);
    return (x) => eq(x, positive ? n : neg(n));
  }
  if (f === 'referencePoint.shift') {
    const answer = sub(pv(q, 'object'), pv(q, 'ref'));
    return (x) => eq(x, answer);
  }
  if (f === 'referencePoint.reverse') {
    const answer = add(pv(q, 'ref'), pv(q, 'relative'));
    return (x) => eq(x, answer);
  }
  return null;
}

/** Independent statement of the correct choice ids for choice / pickPoint questions. */
function expectedIds(q: SignedQuestion): string[] | null {
  const f = q.family;
  const pts = pointsOf(q);
  if (f === 'signIdentify.classify') {
    const value = num(q.expression);
    return [sign(value) > 0 ? 'positive' : sign(value) < 0 ? 'negative' : 'zero'];
  }
  if (f === 'signIdentify.pick') {
    const wantPositive = q.promptKey.endsWith('Positive');
    return pts.filter((p) => (wantPositive ? sign(p.value) > 0 : sign(p.value) < 0)).map((p) => p.id);
  }
  if (f === 'readValue.pick') return pts.filter((p) => eq(p.value, pv(q, 'value'))).map((p) => p.id);
  if (f === 'compare.symbol') {
    const [left, right] = (q.expression ?? '').split(' □ ').map(num);
    return [cmp(left, right) < 0 ? '<' : cmp(left, right) > 0 ? '>' : '='];
  }
  if (f === 'compare.greater' && q.response.type === 'choice') {
    const values = q.response.options.map((option) => num(option.id));
    const sorted = sortAscending(values);
    return [formatRational(q.promptKey.endsWith('Greater') ? sorted[1] : sorted[0])];
  }
  if (f === 'closerFarther.point') {
    const sorted = [...pts].sort((x, y) => cmp(abs(x.value), abs(y.value)));
    return [(q.promptKey.endsWith('closer') ? sorted[0] : sorted[sorted.length - 1]).id];
  }
  if (f === 'lettersOrder.extreme') {
    const sorted = [...pts].sort((x, y) => cmp(x.value, y.value));
    return [(q.promptKey.endsWith('Greatest') ? sorted[sorted.length - 1] : sorted[0]).id];
  }
  if (f === 'unmarkedZero.pick') return pts.filter((p) => sign(p.value) === 0).map((p) => p.id);
  if (f === 'validLine.check') {
    const line = q.line!;
    const labels = tickValues(line.scale).map((value, index) =>
      line.labelOverrides?.[index] !== undefined ? num(line.labelOverrides[index]) : value,
    );
    return [isConsistentLabelling(labels) ? 'yes' : 'no'];
  }
  if (f === 'context.compare') {
    const monday = pv(q, 'monday');
    const tuesday = pv(q, 'tuesday');
    const colder = q.promptKey.endsWith('Colder');
    return [(cmp(monday, tuesday) < 0) === colder ? 'monday' : 'tuesday'];
  }
  return null;
}

const STATEMENT_TRUTH: Record<string, 'always' | 'sometimes' | 'never'> = {
  rightGreater: 'always',
  negLessPos: 'always',
  leftOfZero: 'always',
  transNegative: 'always',
  zeroPositive: 'never',
  negDigits: 'never',
  negGreaterPos: 'never',
  nearerSmaller: 'sometimes',
  greaterFarther: 'sometimes',
  oppositeNegative: 'sometimes',
  greaterThanOpposite: 'sometimes',
};

function canonicalAnswer(q: SignedQuestion): string {
  const spec = q.response;
  switch (spec.type) {
    case 'choice':
    case 'pickPoint':
      return spec.correctIds[0];
    case 'numeric':
      return formatRational(spec.example, spec.style);
    case 'place':
      return formatRational(spec.target, spec.style);
    case 'set':
      return encodeSet(spec.solutions, spec.style);
    case 'pair':
      return encodePair(spec.example[0], spec.example[1], spec.style);
    case 'order': {
      const sorted = [...spec.items].sort((x, y) => cmp(x.key, y.key));
      if (spec.direction === 'desc') sorted.reverse();
      return encodeOrder(sorted.map((item) => item.id));
    }
    case 'table':
      return '';
    default:
      return sharedCanonicalAnswer(q);
  }
}

describe('number line question generator', () => {
  it('is deterministic per seed and honours the session length', () => {
    for (const difficulty of SIGNED_DIFFICULTIES) {
      for (const count of [5, 10, 20]) {
        const first = generateNumberLineQuestions({ difficulty, count, seed: 77 });
        const second = generateNumberLineQuestions({ difficulty, count, seed: 77 });
        expect(first.map((e) => e.payload)).toEqual(second.map((e) => e.payload));
        expect(first).toHaveLength(count);
      }
      const a = generateNumberLineQuestions({ difficulty, count: 20, seed: 1 }).map((e) => e.payload);
      const b = generateNumberLineQuestions({ difficulty, count: 20, seed: 2 }).map((e) => e.payload);
      expect(a).not.toEqual(b);
    }
  });

  it('is exposed as the numberLineSkills activity', () => {
    expect(numberLineActivity.id).toBe('numberLineSkills');
    expect(numberLineActivity.i18nPrefix).toBe('signedFoundation.numberLine');
    expect(numberLineActivity.capabilities.rulesVersion).toBe(1);
  });

  it('only builds sound questions whose canonical answer is graded correct', () => {
    for (const q of everything) {
      assertQuestionIsSound(q);
      expect(gradeAnswer(q, canonicalAnswer(q)), `${q.family}: ${q.answerText}`).toBe(true);
      expect(q.difficulty).toMatch(/basic|intermediate|advanced/);
    }
  });

  it('keeps ticks, points and targets consistent with the line', () => {
    for (const q of everything) {
      if (!q.line) continue;
      for (const p of pointsOf(q)) expect(tickIndexOf(q.line.scale, p.value) === null && q.family !== 'between.count').toBe(false);
    }
  });

  it('recomputes the correct answer independently for numeric families (with brute force)', () => {
    let checked = 0;
    for (const q of everything) {
      if (q.response.type !== 'numeric') continue;
      const accept = expectedAccept(q);
      expect(accept, `no independent check for ${q.family}`).not.toBeNull();
      for (const x of DOMAIN) {
        expect(gradeAnswer(q, formatRational(x)), `${q.family} ${q.expression ?? ''} x=${formatRational(x)}`).toBe(accept!(x));
      }
      checked += 1;
    }
    expect(checked).toBeGreaterThan(1000);
  }, 120_000);

  it('recomputes choice and pickPoint answers independently', () => {
    for (const q of everything) {
      if (q.response.type !== 'choice' && q.response.type !== 'pickPoint') continue;
      if (q.family.startsWith('alwaysTrue')) {
        const id = q.promptKey.split('.').pop()!;
        const truth = STATEMENT_TRUTH[id];
        expect(truth, q.promptKey).toBeDefined();
        const want = q.family === 'alwaysTrue.statement' ? truth : truth === 'always' ? 'true' : 'false';
        expect(q.response.correctIds).toEqual([want]);
        continue;
      }
      const expected = expectedIds(q);
      expect(expected, `no independent check for ${q.family}`).not.toBeNull();
      expect([...q.response.correctIds].sort()).toEqual([...expected!].sort());
      expect(expected!.length).toBe(1);
    }
  });

  it('recomputes order answers from the item values', () => {
    for (const q of everything) {
      if (q.response.type !== 'order') continue;
      const spec = q.response;
      const keys = spec.items.map((item) => item.key);
      expect(new Set(keys.map((k) => formatRational(k))).size).toBe(keys.length);
      if (q.family === 'lettersOrder.order') {
        const byLetter = new Map(pointsOf(q).map((p) => [p.id, p.value]));
        for (const item of spec.items) expect(eq(item.key, byLetter.get(item.id)!)).toBe(true);
      } else {
        for (const item of spec.items) expect(eq(item.key, num(item.label))).toBe(true);
      }
      const expected = [...spec.items].sort((x, y) => cmp(x.key, y.key));
      if (q.promptKey.endsWith('Desc')) expected.reverse();
      expect(spec.direction).toBe(q.promptKey.endsWith('Desc') ? 'desc' : 'asc');
      expect(gradeAnswer(q, encodeOrder(expected.map((item) => item.id)))).toBe(true);
      expect(gradeAnswer(q, encodeOrder([...expected].reverse().map((item) => item.id)))).toBe(false);
    }
  });

  it('recomputes set and pair answers by brute force', () => {
    const integers = Array.from({ length: 41 }, (_, i) => rat(i - 20));
    let sets = 0;
    let pairs = 0;
    for (const q of everything) {
      if (q.response.type === 'set') {
        const c = pv(q, 'center');
        const d = pv(q, 'distance');
        const wanted = integers.filter(
          (x) =>
            eq(distance(x, c), d) &&
            (q.promptKey.endsWith('Positive') ? sign(x) > 0 : q.promptKey.endsWith('Negative') ? sign(x) < 0 : true),
        );
        expect(sameSet(q.response.solutions, wanted), q.promptKey).toBe(true);
        expect(gradeAnswer(q, encodeSet(wanted))).toBe(true);
        sets += 1;
      } else if (q.response.type === 'pair') {
        const d = pv(q, 'distance');
        const sideOk = (x: Rational) =>
          q.promptKey.endsWith('Positive') ? sign(x) > 0 : q.promptKey.endsWith('Negative') ? sign(x) < 0 : true;
        for (let x = -12; x <= 12; x += 1) {
          for (let y = -12; y <= 12; y += 1) {
            const want = x !== y && eq(distance(rat(x), rat(y)), d) && sideOk(rat(x)) && sideOk(rat(y));
            expect(satisfiesPair(rat(x), rat(y), q.response.relation)).toBe(want);
          }
        }
        pairs += 1;
      }
    }
    expect(sets).toBeGreaterThan(50);
    expect(pairs).toBeGreaterThan(50);
  });

  it('checks place questions against the grid of values a student can reach', () => {
    for (const q of everything) {
      if (q.response.type !== 'place') continue;
      const spec = q.response;
      const scale = q.line!.scale;
      const grid: Rational[] = [];
      for (let v = scale.min; cmp(v, scale.max) <= 0; v = add(v, spec.snap)) grid.push(v);
      if (spec.accept) {
        const reachable = grid.filter((v) => gradeAnswer(q, formatRational(v)));
        expect(reachable.length, q.promptKey).toBeGreaterThan(0);
        expect(gradeAnswer(q, formatRational(spec.target))).toBe(true);
        const expr = expression(q);
        if (q.promptKey.endsWith('placeBetween')) {
          const [low, high] = [num(expr[0]), num(expr[2] ?? expr[1])];
          for (const v of grid) expect(gradeAnswer(q, formatRational(v))).toBe(cmp(v, low) > 0 && cmp(v, high) < 0);
        } else if (q.promptKey.endsWith('placeAbsLess')) {
          const bound = pv(q, 'bound');
          for (const v of grid) expect(gradeAnswer(q, formatRational(v))).toBe(cmp(abs(v), bound) < 0);
        } else {
          const low = pv(q, 'low');
          for (const v of grid) expect(gradeAnswer(q, formatRational(v))).toBe(sign(v) < 0 && cmp(v, low) > 0);
        }
      } else {
        let target: Rational;
        if (q.family === 'unmarkedZero.place') target = rat(0);
        else if (q.family === 'context.place') target = /\.(above)$/.test(q.promptKey) ? pv(q, 'n') : neg(pv(q, 'n'));
        else target = pv(q, 'value');
        expect(eq(spec.target, target), q.family).toBe(true);
        if (cmp(spec.tolerance, rat(0)) === 0) expect(grid.some((v) => eq(v, target)), 'target reachable by snapping').toBe(true);
        else expect(grid.some((v) => cmp(abs(sub(v, target)), spec.tolerance) <= 0)).toBe(true);
        for (const v of grid) {
          expect(gradeAnswer(q, formatRational(v))).toBe(cmp(abs(sub(v, target)), spec.tolerance) <= 0);
        }
      }
    }
  });

  it('grades obviously wrong answers wrong and maps traps to their message', () => {
    let trapsSeen = 0;
    for (const q of everything) {
      expect(gradeAnswer(q, 'not an answer')).toBe(false);
      expect(gradeAnswer(q, '')).toBe(false);
      const spec = q.response;
      if (spec.type === 'choice') {
        for (const option of spec.options) expect(gradeAnswer(q, option.id)).toBe(spec.correctIds.includes(option.id));
      }
      if (spec.type === 'numeric') {
        const wrong = DOMAIN.find((x) => !gradeAnswer(q, formatRational(x)));
        expect(wrong).toBeDefined();
      }
      if (spec.type === 'set') {
        expect(gradeAnswer(q, encodeSet([rat(99)]))).toBe(false);
        if (spec.solutions.length > 0) {
          expect(gradeAnswer(q, 'none')).toBe(false);
          expect(gradeAnswer(q, encodeSet(spec.solutions.slice(1)))).toBe(false);
        } else expect(gradeAnswer(q, 'none')).toBe(true);
      }
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer), `${q.family} trap ${trap.answer} is graded correct`).toBe(false);
        expect(findMisconception(q, trap.answer)?.key).toBe(trap.messageKey);
        trapsSeen += 1;
      }
    }
    expect(trapsSeen).toBeGreaterThan(5000);
  });

  it('covers every declared family at the declared difficulties, and only those', () => {
    const seen = new Map<string, Set<string>>();
    for (const q of everything) {
      const info = FAMILIES.find((entry) => entry.family === q.family);
      expect(info, q.family).toBeDefined();
      expect(info!.response).toBe(q.response.type);
      expect(info!.difficulties).toContain(q.difficulty);
      const set = seen.get(q.family) ?? new Set<string>();
      set.add(q.difficulty);
      seen.set(q.family, set);
    }
    for (const info of FAMILIES) {
      expect([...(seen.get(info.family) ?? [])].sort()).toEqual([...info.difficulties].sort());
    }
    const stems = [
      'readValue', 'placePoint', 'approxPlace', 'signIdentify', 'compare', 'order', 'distance', 'missingLabel', 'scaleInfer',
      'validLine', 'unmarkedZero', 'lettersOrder', 'closerFarther', 'between', 'atDistance', 'alwaysTrue', 'context',
      'referencePoint', 'verticalRead', 'decimalFractionLines',
    ];
    for (const stem of stems) expect(FAMILIES.some((info) => info.family.startsWith(`${stem}.`)), stem).toBe(true);
    expect(FAMILIES.some((info) => info.response === 'pickPoint')).toBe(true);
    for (const kind of ['numeric', 'set', 'place', 'pickPoint', 'order', 'choice', 'pair']) {
      expect(FAMILIES.some((info) => info.response === kind), kind).toBe(true);
    }
  });

  it('puts at least 8 distinct families in every session of 20, and does not make everything multiple choice', () => {
    for (const difficulty of SIGNED_DIFFICULTIES) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const questions = session(difficulty, seed);
        expect(new Set(questions.map((q) => q.family)).size).toBeGreaterThanOrEqual(8);
        const choices = questions.filter((q) => q.response.type === 'choice').length;
        expect(choices).toBeLessThanOrEqual(13);
      }
    }
  });

  it('resolves every i18n key (and interpolation value) in English and Hebrew', () => {
    const keys = new Set<string>(['gameName', 'gameDescription', 'intro', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced'].map((k) => `signedFoundation.numberLine.${k}`));
    const checkPlaceholders = (key: string, values: Record<string, string | number> | undefined) => {
      for (const language of ['en', 'he'] as const) {
        const text = lookupCopy(language, key) ?? '';
        for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) {
          expect(Object.keys(values ?? {}), `${language}:${key} needs {{${match[1]}}}`).toContain(match[1]);
        }
      }
    };
    for (const q of everything) {
      keys.add(q.promptKey);
      keys.add(q.explanationKey);
      for (const trap of q.traps ?? []) keys.add(trap.messageKey);
      if (q.response.type === 'choice') for (const option of q.response.options) if (option.labelKey) keys.add(option.labelKey);
    }
    expect(missingCopy(keys)).toEqual([]);
    const seen = new Set<string>();
    for (const q of everything) {
      if (!seen.has(`p${q.promptKey}${Object.keys(q.promptValues ?? {})}`)) {
        seen.add(`p${q.promptKey}${Object.keys(q.promptValues ?? {})}`);
        checkPlaceholders(q.promptKey, q.promptValues);
      }
      if (!seen.has(`e${q.explanationKey}${Object.keys(q.explanationValues ?? {})}`)) {
        seen.add(`e${q.explanationKey}${Object.keys(q.explanationValues ?? {})}`);
        checkPlaceholders(q.explanationKey, q.explanationValues);
      }
      for (const trap of q.traps ?? []) checkPlaceholders(trap.messageKey, trap.values);
    }
  });

  it('never reveals the answer before the student submits', () => {
    for (const q of everything) {
      const line = q.line;
      const spec = q.response;
      if (spec.type === 'place' && line) {
        if (!spec.accept) expect(pointsOf(q).some((p) => eq(p.value, spec.target)), `${q.family} shows a point at the target`).toBe(false);
        if (q.difficulty !== 'basic' && !spec.accept) {
          const index = tickIndexOf(line.scale, spec.target);
          if (index !== null) expect(shownIndices(line), `${q.family}: target tick is labelled`).not.toContain(index);
        }
        expect(JSON.stringify(q.promptValues ?? {})).not.toMatch(/reveal/);
        expect(line.reveal?.length ?? 0).toBeGreaterThan(0);
      }
      if (q.family === 'unmarkedZero.place' || q.family === 'unmarkedZero.pick') {
        expect(line!.forceZeroLabel).toBe(false);
        const zero = tickIndexOf(line!.scale, rat(0))!;
        expect(shownIndices(line!)).not.toContain(zero);
        expect(Object.values(line!.labelOverrides ?? {})).not.toContain('0');
      }
      if (q.family.startsWith('lettersOrder')) {
        const index = tickIndexOf(line!.scale, rat(0))!;
        expect(shownIndices(line!).filter((i) => i !== index)).toEqual([]);
        expect(q.promptValues ?? {}).toEqual({});
      }
      if (q.family === 'missingLabel.scale') {
        const missing = Number(Object.keys(line!.labelOverrides!)[0]);
        expect(line!.labelOverrides![missing]).toBe('?');
      }
      if (/^(readValue\.(scaled|decimal)|scaleInfer\.value|decimalFractionLines\.read|verticalRead\.read)$/.test(q.family)) {
        const p = pointsOf(q)[0];
        const index = tickIndexOf(line!.scale, p.value)!;
        expect(shownIndices(line!), `${q.family}: point tick is labelled`).not.toContain(index);
        expect(q.promptValues?.value).toBeUndefined();
      }
      if (q.family === 'scaleInfer.step') expect(pointsOf(q)).toEqual([]);
      if (spec.type === 'numeric' || spec.type === 'pickPoint') {
        const answerText = formatRational(spec.type === 'numeric' ? spec.example : rat(12345, 7));
        expect(JSON.stringify(q.promptValues ?? {}).includes(`"${answerText}"`) && q.family.startsWith('readValue') && q.family !== 'readValue.pick').toBe(false);
      }
      for (const annotation of line?.reveal ?? []) expect(['span', 'marker', 'hop']).toContain(annotation.kind);
      // Labels shown on the line must not contradict the scale.
      if (line && !line.labelOverrides) {
        for (const index of labeledIndices(line.scale, line.labels)) expect(tickAt(line.scale, index)).toBeDefined();
      }
    }
  });

  it('never prints a negative zero', () => {
    const bad = /(^|[^\d.\w])[-−]0(?![.\d/])/;
    for (const q of everything) {
      expect(JSON.stringify(q), q.family).not.toMatch(bad);
      expect(q.answerText).not.toMatch(bad);
    }
    expect(formatRational(neg(rat(0)))).toBe('0');
  });
});
