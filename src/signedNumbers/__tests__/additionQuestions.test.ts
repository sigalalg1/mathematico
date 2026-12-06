import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { abs, add, cmp, eq, formatRational, neg, parseRational, rat, sign, sub, ZERO, type Rational } from '../rational';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import {
  ADDITION_FAMILIES,
  CLAIMS,
  COMPARE_SCENARIOS,
  FLUENCY_FAMILIES,
  PREDICT_SCENARIOS,
  additionActivity,
  buildAdditionQuestion,
  claimVerdict,
  compareOutcome,
  generateAdditionQuestions,
  predictOutcome,
} from '../units/additionQuestions';
import { lookupCopy, missingCopy } from './copy';
import enAddition from '../../i18n/locales/en/fragments/signedFoundation.addition.json';
import heAddition from '../../i18n/locales/he/fragments/signedFoundation.addition.json';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
const SEEDS = 200;
const ALL_FAMILIES = [...new Set(Object.values(ADDITION_FAMILIES).flat())];

const build = (family: string, difficulty: (typeof LEVELS)[number], seed: number): SignedQuestion =>
  buildAdditionQuestion({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${family}-${seed}` });

const manyOf = (family: string, difficulty: (typeof LEVELS)[number], seeds = SEEDS): SignedQuestion[] =>
  Array.from({ length: seeds }, (_, seed) => build(family, difficulty, seed));

/** Independent evaluator for sums written like `-3+(5)+(-2)` or `(1+(-2))+3`: drop the brackets, split on `+`. */
function evalSum(expression: string): Rational {
  const terms = expression
    .replace(/[()]/g, '')
    .split('+')
    .map((part) => {
      const value = parseRational(part.trim());
      if (!value) throw new Error(`cannot parse "${part}" in ${expression}`);
      return value;
    });
  return terms.reduce((total, term) => add(total, term), ZERO);
}

const termsOf = (expression: string): Rational[] =>
  expression
    .replace(/[()]/g, '')
    .split('+')
    .map((part) => parseRational(part.trim())!);

describe('the family catalogue', () => {
  it('lists families per tier, all buildable, and fluency families are direct sums', () => {
    for (const level of LEVELS) {
      expect(ADDITION_FAMILIES[level].length).toBeGreaterThanOrEqual(8);
      expect(new Set(ADDITION_FAMILIES[level]).size).toBe(ADDITION_FAMILIES[level].length);
    }
    for (const family of ALL_FAMILIES) expect(() => build(family, 'basic', 1)).not.toThrow();
    expect(() => buildAdditionQuestion({ family: 'nope', difficulty: 'basic', random: () => 0.5, id: 'x' })).toThrow();
    expect(FLUENCY_FAMILIES.sort()).toEqual(['directSum', 'directSumRational']);
    for (const family of FLUENCY_FAMILIES) expect(ALL_FAMILIES).toContain(family);
  });

  it('spreads cognitive demand: basic has recognition/tokens/line, advanced has reasoning', () => {
    for (const family of ['lineMove', 'counterSum', 'zeroPairs', 'roleOfNumbers', 'ruleChoice']) expect(ADDITION_FAMILIES.basic).toContain(family);
    for (const family of ['directSumRational', 'missingAddend', 'multiTerm', 'contextResult', 'lineMoveParts']) expect(ADDITION_FAMILIES.intermediate).toContain(family);
    for (const family of ['predictSign', 'compareReason', 'groupedSum', 'alwaysSometimes', 'contextReverse']) expect(ADDITION_FAMILIES.advanced).toContain(family);
  });
});

describe('sessions', () => {
  it.each(LEVELS)('%s: deterministic per seed, and 5/10/20 questions long', (difficulty) => {
    for (const count of [5, 10, 20]) {
      const a = generateAdditionQuestions({ difficulty, count, seed: 42 });
      const b = generateAdditionQuestions({ difficulty, count, seed: 42 });
      expect(a).toHaveLength(count);
      expect(a.map((q) => q.payload)).toEqual(b.map((q) => q.payload));
    }
    const first = generateAdditionQuestions({ difficulty, count: 10, seed: 1 }).map((q) => q.payload!.answerText + q.payload!.expression);
    const second = generateAdditionQuestions({ difficulty, count: 10, seed: 2 }).map((q) => q.payload!.answerText + q.payload!.expression);
    expect(first).not.toEqual(second);
  });

  it.each(LEVELS)('%s: a 20-question session meets every family of the tier', (difficulty) => {
    for (let seed = 0; seed < 30; seed += 1) {
      const families = new Set(generateAdditionQuestions({ difficulty, count: 20, seed }).map((q) => q.payload!.family));
      for (const family of ADDITION_FAMILIES[difficulty]) expect(families.has(family), `${difficulty}/${family}/${seed}`).toBe(true);
    }
  });

  it.each(LEVELS)('%s: the timed challenge uses only quick direct numeric sums', (difficulty) => {
    for (let seed = 0; seed < 40; seed += 1) {
      for (const count of [10, 20]) {
        const questions = generateAdditionQuestions({ difficulty, count, seed, mode: 'challenge' });
        expect(questions).toHaveLength(count);
        for (const question of questions) {
          expect(FLUENCY_FAMILIES).toContain(question.payload!.family);
          expect(question.payload!.response.type).toBe('numeric');
          expect(question.payload!.unit).toBe('addition');
        }
      }
    }
  });

  it('declares the activity with fluency enabled', () => {
    expect(additionActivity.id).toBe('signedAddition');
    expect(additionActivity.i18nPrefix).toBe('signedFoundation.addition');
    expect(additionActivity.capabilities.supportsChallenge).toBe(true);
    expect(additionActivity.capabilities.challengeQuestionCounts).toEqual([10, 20]);
    const practice = additionActivity.generateQuestions({ difficultyId: 'advanced', count: 10, mode: 'practice' } as never);
    expect(practice).toHaveLength(10);
  });
});

describe.each(LEVELS)('soundness and grading at the %s level', (difficulty) => {
  for (const family of ADDITION_FAMILIES[difficulty]) {
    it(`${family}: ${SEEDS} seeds are sound, answered by canonicalAnswer, and traps are wrong`, () => {
      for (const question of manyOf(family, difficulty)) {
        expect(question.unit).toBe('addition');
        expect(question.family).toBe(family);
        expect(question.difficulty).toBe(difficulty);
        assertQuestionIsSound(question);
        expect(gradeAnswer(question, canonicalAnswer(question)), question.id).toBe(true);
        const response = question.response;
        if (response.type === 'choice') {
          const labels = response.options.map((option) => option.label ?? option.labelKey);
          expect(new Set(labels).size).toBe(labels.length);
          expect(response.correctIds).toHaveLength(1);
        }
        for (const trap of question.traps ?? []) {
          expect(gradeAnswer(question, trap.answer), `${question.id} trap ${trap.answer}`).toBe(false);
          if (response.type === 'choice') expect(response.options.map((o) => o.id)).toContain(trap.answer);
          expect(findMisconception(question, trap.answer)?.key).toBe(trap.messageKey);
        }
        // The prompt never contains the answer in the question text (numeric questions only).
        if (response.type === 'numeric' && question.expression && !question.expression.includes('□')) expect(question.expression).not.toMatch(new RegExp(`=\\s*${question.answerText.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`));
      }
    });
  }

  it('every other family also stays sound at this level (robust to mixed review use)', () => {
    for (const family of ALL_FAMILIES) {
      for (const question of manyOf(family, difficulty, 40)) {
        assertQuestionIsSound(question);
        expect(gradeAnswer(question, canonicalAnswer(question))).toBe(true);
      }
    }
  });
});

describe('copy', () => {
  it('every key a question references exists in Hebrew and English', () => {
    const keys = new Set<string>();
    for (const family of ALL_FAMILIES) {
      for (const level of LEVELS) {
        for (const question of manyOf(family, level, 120)) {
          keys.add(question.promptKey);
          keys.add(question.explanationKey);
          for (const trap of question.traps ?? []) keys.add(trap.messageKey);
          if (question.response.type === 'choice') for (const option of question.response.options) if (option.labelKey) keys.add(option.labelKey);
        }
      }
    }
    expect(missingCopy(keys)).toEqual([]);
  });

  it('has every key of the Hebrew fragment in English and vice versa, plus the registry keys and the lesson copy', () => {
    const flatten = (value: unknown, path: string[] = []): string[] =>
      typeof value === 'string' ? [path.join('.')] : Object.entries(value as object).flatMap(([name, child]) => flatten(child, [...path, name]));
    expect(flatten(heAddition).sort()).toEqual(flatten(enAddition).sort());
    for (const language of ['he', 'en'] as const) {
      for (const name of ['gameName', 'intro']) expect(lookupCopy(language, `signedFoundation.addition.${name}`)).toBeTruthy();
      for (const level of LEVELS) expect(lookupCopy(language, `signedFoundation.addition.difficulty.${level}`)).toBeTruthy();
      for (const name of ['gameName', 'gameDescription', 'idea']) expect(lookupCopy(language, `signedFoundation.lesson.addition.${name}`)).toBeTruthy();
    }
  });

  it('keeps raw maths out of Hebrew sentences (interpolations carry them)', () => {
    const he = JSON.stringify(heAddition.signedFoundation.addition.explain);
    expect(he).not.toMatch(/\d+\+\(/);
  });
});

describe('coverage of the chapter, asserted from generated data', () => {
  const direct = LEVELS.flatMap((level) => manyOf('directSum', level));
  const pairOf = (q: SignedQuestion) => termsOf(q.expression!);

  it('direct sums cover every sign combination, zero on either side, and cancellation', () => {
    const seen = new Set<string>();
    for (const question of direct) {
      const [a, b] = pairOf(question);
      const total = add(a, b);
      expect(eq(total, rat(parseRational(question.answerText)!.n, parseRational(question.answerText)!.d))).toBe(true);
      if (sign(a) > 0 && sign(b) > 0) seen.add('++');
      if (sign(a) < 0 && sign(b) < 0) seen.add('--');
      if (sign(a) > 0 && sign(b) < 0) seen.add('+-');
      if (sign(a) < 0 && sign(b) > 0) seen.add('-+');
      if (sign(a) === 0) seen.add('zeroFirst');
      if (sign(b) === 0) seen.add('zeroSecond');
      if (sign(a) !== 0 && sign(total) === 0) seen.add('cancel');
    }
    expect([...seen].sort()).toEqual(['++', '+-', '--', '-+', 'cancel', 'zeroFirst', 'zeroSecond'].sort());
  });

  it('every numeric sum is re-derived independently from the printed expression', () => {
    for (const family of ['directSum', 'directSumRational', 'multiTerm', 'groupedSum', 'counterSum']) {
      for (const level of LEVELS) {
        for (const question of manyOf(family, level, 120)) {
          const printed = evalSum(question.expression!);
          const accepted = question.response.type === 'numeric' ? question.response.example : null;
          expect(eq(printed, accepted!), `${question.expression} -> ${question.answerText}`).toBe(true);
        }
      }
    }
  });

  it('direct sums include integers, exact fractions, decimals and negative mixed numbers', () => {
    const rational = LEVELS.flatMap((level) => manyOf('directSumRational', level, 300));
    expect(rational.some((q) => /\d+\/\d+/.test(q.expression!) && !/\d \d+\/\d+/.test(q.expression!))).toBe(true);
    expect(rational.some((q) => /\d\.\d/.test(q.expression!))).toBe(true);
    expect(rational.some((q) => /-\d+ \d+\/\d+/.test(q.expression!))).toBe(true);
    expect(rational.some((q) => /\(-\d+ \d+\/\d+\)/.test(q.expression!))).toBe(true);
    expect(rational.some((q) => /\d\.\d\d(?!\d)/.test(q.expression!) && q.difficulty === 'advanced')).toBe(true);
    // unlike denominators appear in the advanced tier
    expect(manyOf('directSumRational', 'advanced', 300).some((q) => new Set((q.expression!.match(/\/(\d+)/g) ?? [])).size >= 2)).toBe(true);
    // a rational answer is graded in any equivalent form
    const mixed = rational.find((q) => q.response.type === 'numeric' && q.response.style === 'mixed' && q.response.example.d !== 1)!;
    const value = (mixed.response as { example: Rational }).example;
    expect(gradeAnswer(mixed, `${value.n}/${value.d}`)).toBe(true);
    expect(gradeAnswer(mixed, formatRational(neg(value), 'mixed'))).toBe(false);
  });

  it('the number line covers zero, crossing zero, and fractions/decimals on suitable scales', () => {
    const basic = manyOf('lineMove', 'basic', 300);
    const parts = manyOf('lineMoveParts', 'intermediate', 300);
    const startOf = (q: SignedQuestion) => q.line!.points![0].value;
    const targetOf = (q: SignedQuestion) => (q.response.type === 'place' ? q.response.target : ZERO);
    expect(basic.every((q) => q.response.type === 'place' && (q.line!.reveal ?? []).some((r) => r.kind === 'hop'))).toBe(true);
    expect(basic.some((q) => sign(startOf(q)) * sign(targetOf(q)) < 0)).toBe(true);
    expect(basic.some((q) => sign(startOf(q)) === 0)).toBe(true);
    expect(basic.some((q) => sign(targetOf(q)) === 0)).toBe(true);
    expect(basic.some((q) => (q.line!.reveal ?? []).some((r) => r.kind === 'hop' && eq(r.from, r.to)))).toBe(true);
    expect(parts.some((q) => startOf(q).d !== 1)).toBe(true);
    expect(parts.some((q) => (q.response as { snap: Rational }).snap.d === 10)).toBe(true);
    expect(parts.some((q) => (q.response as { snap: Rational }).snap.d === 4)).toBe(true);
    expect(parts.some((q) => sign(startOf(q)) * sign(targetOf(q)) < 0)).toBe(true);
    // the placed answer is the exact sum of start and movement, graded exactly
    for (const question of [...basic, ...parts]) {
      const [start, move] = termsOf(question.expression!);
      const target = targetOf(question);
      expect(eq(add(start, move), target)).toBe(true);
      expect(gradeAnswer(question, formatRational(target, (question.response as { style: 'auto' }).style))).toBe(true);
      expect(gradeAnswer(question, formatRational(add(target, rat(1, (question.response as { snap: Rational }).snap.d)), 'decimal'))).toBe(false);
    }
  });

  it('shows the missing change on a line between two points, and graded as end - start', () => {
    for (const question of manyOf('lineMissingMove', 'intermediate', 150)) {
      const [start, end] = question.expression!.split('=')[0].split('+□')[0] ? [parseRational(question.expression!.split('+□=')[0])!, parseRational(question.expression!.split('+□=')[1])!] : [ZERO, ZERO];
      expect(gradeAnswer(question, formatRational(sub(end, start), 'decimal'))).toBe(true);
      expect(gradeAnswer(question, formatRational(neg(sub(end, start)), 'decimal'))).toBe(false);
      expect(question.line!.points).toHaveLength(2);
    }
  });

  it('counters show same-sign sums, opposite-sign sums with zero pairs, and stay small', () => {
    const questions = manyOf('counterSum', 'basic', 300);
    expect(questions.every((q) => q.counters && q.counters.positive + q.counters.negative <= 14)).toBe(true);
    expect(questions.some((q) => q.counters!.positive > 0 && q.counters!.negative === 0)).toBe(true);
    expect(questions.some((q) => q.counters!.negative > 0 && q.counters!.positive === 0)).toBe(true);
    expect(questions.some((q) => q.counters!.positive > 0 && q.counters!.negative > 0 && q.counters!.positive !== q.counters!.negative)).toBe(true);
    expect(questions.some((q) => q.counters!.positive > 0 && q.counters!.positive === q.counters!.negative)).toBe(true);
    for (const question of questions) {
      const { positive, negative } = question.counters!;
      expect(gradeAnswer(question, String(positive - negative))).toBe(true);
    }
    for (const question of manyOf('zeroPairs', 'basic', 200)) {
      const { positive, negative } = question.counters!;
      expect(gradeAnswer(question, String(Math.min(positive, negative)))).toBe(true);
      expect(gradeAnswer(question, String(positive + negative))).toBe(false);
    }
  });

  it('rule questions: same signs, different signs and equal magnitudes each occur and are decided by the data', () => {
    const questions = manyOf('ruleChoice', 'intermediate', 300);
    const answers = new Set(questions.map((q) => (q.response as { correctIds: string[] }).correctIds[0]));
    expect([...answers].sort()).toEqual(['different', 'opposites', 'same']);
    for (const question of questions) {
      const [a, b] = termsOf(question.expression!);
      const expected = sign(a) === sign(b) ? 'same' : eq(abs(a), abs(b)) ? 'opposites' : 'different';
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([expected]);
    }
  });

  it('sign decider keeps magnitude apart from numerical order', () => {
    const questions = manyOf('signDecider', 'basic', 300);
    let conflicting = 0;
    for (const question of questions) {
      const [a, b] = termsOf(question.expression!);
      const bigger = eq(abs(a), abs(b)) ? 'equal' : cmp(abs(a), abs(b)) > 0 ? formatRational(a) : formatRational(b);
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([bigger]);
      if (bigger !== 'equal' && (cmp(a, b) > 0) !== (cmp(abs(a), abs(b)) > 0)) {
        conflicting += 1;
        expect(question.traps?.some((trap) => trap.messageKey.endsWith('orderNotMagnitude'))).toBe(true);
      }
    }
    expect(conflicting).toBeGreaterThan(20);
  });

  it('sign of a sum is decided exactly, including zero', () => {
    const questions = LEVELS.flatMap((level) => manyOf('signOfSum', level, 150));
    const seen = new Set<string>();
    for (const question of questions) {
      const total = evalSum(question.expression!);
      const expected = sign(total) > 0 ? 'positive' : sign(total) < 0 ? 'negative' : 'zero';
      seen.add(expected);
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([expected]);
    }
    expect(seen.size).toBe(3);
  });

  it('missing addend, missing sign and law questions are checked by substitution', () => {
    for (const level of LEVELS) {
      for (const question of manyOf('missingAddend', level, 150)) {
        const [left, right] = question.expression!.split('=');
        const result = parseRational(right)!;
        const missing = parseRational(canonicalAnswer(question))!;
        const known = left.includes('□+') ? parseRational(left.replace('□+', '').replace(/[()]/g, ''))! : parseRational(left.replace('+□', ''))!;
        expect(eq(add(known, missing), result), question.expression!).toBe(true);
      }
    }
    for (const question of manyOf('missingSign', 'intermediate', 200)) {
      const answer = canonicalAnswer(question);
      const filled = (sgn: string) => question.expression!.replace('□', sgn === '-' ? '-' : '');
      const [left, right] = filled(answer).split('=');
      expect(eq(evalSum(left), parseRational(right)!)).toBe(true);
      const other = filled(answer === '+' ? '-' : '+').split('=');
      expect(eq(evalSum(other[0]), parseRational(other[1])!)).toBe(false);
    }
    for (const question of manyOf('lawMissing', 'intermediate', 200)) {
      const [left, right] = question.expression!.split('=');
      const filled = right.replace('□', `(${canonicalAnswer(question)})`);
      expect(eq(evalSum(left), evalSum(filled)), question.expression!).toBe(true);
    }
  });

  it('compares sums without calculating, and the answer matches the real sums', () => {
    const questions = LEVELS.flatMap((level) => manyOf('compareSums', level, 150));
    const seen = new Set<string>();
    for (const question of questions) {
      const [left, right] = question.expression!.split(' □ ');
      const expected = cmp(evalSum(left), evalSum(right));
      seen.add(String(expected));
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([expected < 0 ? '<' : expected > 0 ? '>' : '=']);
    }
    expect(seen.size).toBe(3);
  });

  it('multi-term sums have 3-6 terms, and grouped sums hide an opposite pair', () => {
    const lengths = new Set<number>();
    for (const level of ['intermediate', 'advanced'] as const) for (const q of manyOf('multiTerm', level, 150)) lengths.add(termsOf(q.expression!).length);
    for (const q of manyOf('groupedSum', 'advanced', 150)) {
      const terms = termsOf(q.expression!);
      lengths.add(terms.length);
      expect(terms.some((a, i) => terms.some((b, j) => i !== j && eq(add(a, b), ZERO)))).toBe(true);
    }
    expect([...lengths].sort()).toEqual([3, 4, 5, 6]);
  });

  it('cancelling-pair questions have exactly one pair that sums to zero', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (const question of manyOf('findCancelPair', level, 200)) {
        const terms = termsOf(question.expression!);
        let zeroPairs = 0;
        for (let i = 0; i < terms.length; i += 1) for (let j = i + 1; j < terms.length; j += 1) if (eq(add(terms[i], terms[j]), ZERO)) zeroPairs += 1;
        expect(zeroPairs).toBe(1);
        const correct = (question.response as { correctIds: string[] }).correctIds[0];
        const [x, y] = correct.split(', ').map((part) => parseRational(part)!);
        expect(eq(add(x, y), ZERO)).toBe(true);
      }
    }
  });

  it('rearrangement questions: the right option has the same terms and sum; the others change a sign', () => {
    for (const question of manyOf('lawChoice', 'intermediate', 300)) {
      const original = evalSum(question.expression!);
      const response = question.response as { options: { id: string }[]; correctIds: string[] };
      const sorted = (text: string) => termsOf(text).map((v) => formatRational(v)).sort().join(',');
      for (const option of response.options) {
        const same = option.id === response.correctIds[0];
        expect(eq(evalSum(option.id), original), option.id).toBe(same);
        expect(sorted(option.id) === sorted(question.expression!)).toBe(same);
      }
    }
  });

  it('stories: all four contexts, both directions, results with units, and both reverse questions', () => {
    const contexts = new Set<string>();
    const directions = new Set<string>();
    for (const family of ['contextResult', 'contextMatch', 'contextInterpret']) {
      for (const question of manyOf(family, 'intermediate', 150)) {
        const [, , kind, context, direction] = question.promptKey.split('.').slice(-5).length === 5 ? question.promptKey.split('.').slice(-5) : [];
        contexts.add(context);
        directions.add(direction);
        expect(kind).toBeTruthy();
      }
    }
    expect([...contexts].sort()).toEqual(['altitude', 'bank', 'temp', 'walk']);
    expect([...directions].sort()).toEqual(['gain', 'loss']);
    const crossing = manyOf('contextResult', 'intermediate', 300).filter((q) => (q.explanationKey.endsWith('.neg') && q.promptValues && !String(q.promptValues.start).startsWith('-')));
    expect(crossing.length).toBeGreaterThan(5);
    const reverse = manyOf('contextReverse', 'advanced', 300);
    expect(reverse.some((q) => q.promptKey.includes('reverseChange'))).toBe(true);
    expect(reverse.some((q) => q.promptKey.includes('reverseStart'))).toBe(true);
    for (const question of reverse) {
      const parts = question.expression!.split('=');
      const end = parseRational(parts[1])!;
      const answer = parseRational(canonicalAnswer(question))!;
      if (parts[0].startsWith('□+')) expect(eq(add(answer, parseRational(parts[0].slice(2).replace(/[()]/g, ''))!), end)).toBe(true);
      else expect(eq(add(parseRational(parts[0].replace('+□', ''))!, answer), end)).toBe(true);
    }
    for (const question of manyOf('contextResult', 'intermediate', 150)) {
      // result = start + change, re-derived from the signed story numbers in the explanation
      const values = question.explanationValues as Record<string, string>;
      expect(eq(add(parseRational(values.start)!, parseRational(values.change)!), parseRational(values.answer)!)).toBe(true);
      expect(question.explanationKey).toContain(`.${sign(parseRational(values.answer)!) > 0 ? 'pos' : sign(parseRational(values.answer)!) < 0 ? 'neg' : 'zero'}`);
    }
  });

  it('story expression matching keeps one option with the right signs', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (const question of manyOf('contextMatch', level, 200)) {
        const values = question.explanationValues as Record<string, string>;
        const response = question.response as { options: { id: string }[]; correctIds: string[] };
        const matching = response.options.filter((option) => eq(evalSum(option.id), parseRational(values.answer)!));
        expect(matching.map((option) => option.id)).toEqual(response.correctIds);
      }
    }
  });

  it('roles of the numbers: start, movement and result are three different numbers', () => {
    const asked = new Set<string>();
    for (const question of manyOf('roleOfNumbers', 'basic', 200)) {
      const [left, right] = question.expression!.split(' = ');
      const [a, b] = termsOf(left);
      const r = parseRational(right)!;
      expect(eq(add(a, b), r)).toBe(true);
      const role = question.promptKey.split('.').pop()!;
      asked.add(role);
      const wanted = role === 'start' ? a : role === 'movement' ? b : r;
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([formatRational(wanted)]);
    }
    expect([...asked].sort()).toEqual(['movement', 'result', 'start']);
  });

  it('move direction follows the sign of the second number', () => {
    const answers = new Set<string>();
    for (const question of manyOf('moveDirection', 'basic', 200)) {
      const [, b] = termsOf(question.expression!);
      const expected = sign(b) > 0 ? 'right' : sign(b) < 0 ? 'left' : 'stay';
      answers.add(expected);
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([expected]);
    }
    expect(answers.size).toBe(3);
  });

  it('missing-number and sign puzzles never ask for an unsolvable or ambiguous thing', () => {
    for (const question of manyOf('errorDiagnosis', 'advanced', 300)) {
      const [left, wrong] = question.expression!.split(' = ');
      const correct = evalSum(left);
      expect(eq(correct, parseRational(wrong)!)).toBe(false);
      const response = question.response as { correctIds: string[]; options: { id: string }[] };
      expect(response.options).toHaveLength(3);
      expect(response.correctIds[0]).not.toBe('correctAlready');
    }
  });
});

/** An independent check of a "what do the facts tell us" question: try many numbers instead of trusting possibleSigns. */
describe('reasoning without full calculation', () => {
  const values: Rational[] = [];
  for (let n = -12; n <= 12; n += 1) values.push(rat(n, 3));
  type Env = Record<string, Rational>;
  const holds = (fact: { kind: string; of?: string; is?: string; left?: string; right?: string }, env: Env): boolean => {
    if (fact.kind === 'sign') {
      const s = sign(env[fact.of!]);
      return fact.is === 'positive' ? s > 0 : fact.is === 'negative' ? s < 0 : s === 0;
    }
    if (fact.kind === 'less') return cmp(env[fact.left!], env[fact.right!]) < 0;
    if (fact.kind === 'absLess') return cmp(abs(env[fact.left!]), abs(env[fact.right!])) < 0;
    return eq(abs(env[fact.left!]), abs(env[fact.right!]));
  };
  const envs = (names: string[]): Env[] =>
    names.reduce<Env[]>((all, name) => all.flatMap((env) => values.map((value) => ({ ...env, [name]: value }))), [{}]);

  it('predict-the-sign answers agree with a wider brute-force search; "cannot determine" is a real answer', () => {
    const outcomes = new Set<string>();
    for (const scenario of PREDICT_SCENARIOS) {
      const seen = new Set<string>();
      for (const env of envs(scenario.names)) {
        if (!scenario.facts.every((fact) => holds(fact, env))) continue;
        const total = scenario.names.reduce((sum, name) => add(sum, env[name]), ZERO);
        seen.add(sign(total) > 0 ? 'positive' : sign(total) < 0 ? 'negative' : 'zero');
      }
      expect(seen.size, scenario.id).toBeGreaterThan(0);
      const expected = seen.size === 1 ? [...seen][0] : 'cannot';
      expect(predictOutcome(scenario), scenario.id).toBe(expected);
      outcomes.add(expected);
    }
    expect([...outcomes].sort()).toEqual(['cannot', 'negative', 'positive', 'zero']);
    const questions = manyOf('predictSign', 'advanced', 200);
    for (const question of questions) {
      const scenario = PREDICT_SCENARIOS.find((candidate) => question.promptKey.endsWith(`.${candidate.id}`))!;
      expect((question.response as { correctIds: string[] }).correctIds).toEqual([predictOutcome(scenario)]);
    }
    expect(new Set(questions.map((q) => (q.response as { correctIds: string[] }).correctIds[0])).size).toBe(4);
  });

  it('compare-without-calculating answers agree with brute force, including "cannot determine"', () => {
    const outcomes = new Set<string>();
    for (const scenario of COMPARE_SCENARIOS) {
      const seen = new Set<string>();
      for (const env of envs(scenario.names)) {
        if (!scenario.facts.every((fact) => holds(fact, env))) continue;
        const [left, right] = scenario.value(env);
        seen.add(cmp(left, right) < 0 ? '<' : cmp(left, right) > 0 ? '>' : '=');
      }
      const expected = seen.size === 1 ? [...seen][0] : 'cannot';
      expect(compareOutcome(scenario), scenario.id).toBe(expected);
      outcomes.add(expected);
    }
    expect([...outcomes].sort()).toEqual(['<', '=', '>', 'cannot']);
  });

  it('always/sometimes/never verdicts agree with brute force over a wider range, and all three verdicts occur', () => {
    const verdicts = new Set<string>();
    const wide: Rational[] = [];
    for (let n = -20; n <= 20; n += 1) wide.push(rat(n, 4));
    for (const claim of CLAIMS) {
      let applicable = 0;
      let holding = 0;
      for (const a of wide) for (const b of wide) if (claim.pre(a, b)) {
        applicable += 1;
        if (claim.holds(a, b)) holding += 1;
      }
      const expected = holding === applicable ? 'always' : holding === 0 ? 'never' : 'sometimes';
      expect(claimVerdict(claim), claim.id).toBe(expected);
      verdicts.add(expected);
    }
    expect([...verdicts].sort()).toEqual(['always', 'never', 'sometimes']);
  });

  it('open placement accepts exactly the points that fit, and rejects the rest', () => {
    for (const question of manyOf('openPlaceSum', 'advanced', 150)) {
      const a = parseRational(String(question.promptValues!.a))!;
      const want = question.promptKey.split('.').pop()!;
      for (let n = -9; n <= 9; n += 1) {
        const total = add(a, rat(n));
        const fits = want === 'positive' ? sign(total) > 0 : want === 'negative' ? sign(total) < 0 : sign(total) === 0;
        expect(gradeAnswer(question, String(n)), `${want} a=${formatRational(a)} B=${n}`).toBe(fits);
      }
    }
  });

  it('error diagnosis names the real mistake', () => {
    for (const question of manyOf('errorDiagnosis', 'advanced', 300)) {
      const [left, wrongText] = question.expression!.split(' = ');
      const [a, b] = termsOf(left);
      const wrong = parseRational(wrongText)!;
      const kind = (question.response as { correctIds: string[] }).correctIds[0];
      const gap = abs(sub(abs(a), abs(b)));
      const magnitudes = add(abs(a), abs(b));
      const [larger, smaller] = cmp(abs(a), abs(b)) > 0 ? [a, b] : [b, a];
      const expected: Record<string, Rational> = {
        added: sign(larger) > 0 ? magnitudes : neg(magnitudes),
        smallerSign: sign(smaller) > 0 ? gap : neg(gap),
        subtracted: sign(a) > 0 ? gap : neg(gap),
        droppedSign: magnitudes,
      };
      expect(eq(expected[kind], wrong), `${left} = ${wrongText} (${kind})`).toBe(true);
    }
  });
});
