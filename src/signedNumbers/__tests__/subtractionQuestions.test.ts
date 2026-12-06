import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { abs, add, eq, formatRational, neg, parseRational, rat, sign, sub, type Rational } from '../rational';
import { parseAbbreviated, sumOf } from '../expression';
import { possibleSigns, type Fact } from '../reasoning';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import {
  FLUENCY_FAMILIES,
  SUBTRACTION_FAMILIES,
  buildSubtractionQuestion,
  generateSubtractionQuestions,
  signVerdict,
  subtractionActivity,
} from '../units/subtractionQuestions';
import { missingCopy } from './copy';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
const PER_FAMILY = 200;

const built = (family: string, difficulty: (typeof LEVELS)[number], seed: number): SignedQuestion =>
  buildSubtractionQuestion({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${family}-${difficulty}-${seed}` });

const SAMPLES: SignedQuestion[] = LEVELS.flatMap((difficulty) =>
  SUBTRACTION_FAMILIES[difficulty].flatMap((family) => Array.from({ length: PER_FAMILY }, (_, seed) => built(family, difficulty, seed))),
);
const of = (family: string): SignedQuestion[] => SAMPLES.filter((q) => q.family === family);
const num = (text: string): Rational => {
  const value = parseRational(text.trim());
  if (!value) throw new Error(`cannot parse ${text}`);
  return value;
};

describe('session generation', () => {
  it('is deterministic per seed and has the requested lengths', () => {
    for (const difficulty of LEVELS) {
      for (const count of [5, 10, 20]) {
        const a = generateSubtractionQuestions({ difficulty, count, seed: 99 });
        const b = generateSubtractionQuestions({ difficulty, count, seed: 99 });
        expect(a).toHaveLength(count);
        expect(a.map((q) => q.payload)).toEqual(b.map((q) => q.payload));
      }
    }
    const x = generateSubtractionQuestions({ difficulty: 'basic', count: 20, seed: 1 }).map((q) => q.payload);
    const y = generateSubtractionQuestions({ difficulty: 'basic', count: 20, seed: 2 }).map((q) => q.payload);
    expect(x).not.toEqual(y);
  });

  it('is wired as a fluency activity', () => {
    expect(subtractionActivity.id).toBe('signedSubtraction');
    expect(subtractionActivity.i18nPrefix).toBe('signedFoundation.subtraction');
    expect(subtractionActivity.capabilities.supportsChallenge).toBe(true);
    expect(subtractionActivity.capabilities.rulesVersion).toBe(1);
  });

  it('cycles through every family of a tier first (a 20-question session shows them all)', () => {
    for (const difficulty of LEVELS) {
      const families = SUBTRACTION_FAMILIES[difficulty];
      for (let seed = 0; seed < 30; seed += 1) {
        const session = generateSubtractionQuestions({ difficulty, count: 20, seed }).map((q) => (q.payload as SignedQuestion).family);
        for (const family of families) expect(session, `${difficulty} seed ${seed}`).toContain(family);
        expect(new Set(session.slice(0, families.length)).size).toBe(families.length);
      }
    }
  });

  it('keeps challenge mode to quick direct numeric differences only', () => {
    for (const difficulty of LEVELS) {
      const session = generateSubtractionQuestions({ difficulty, count: 20, seed: 5, mode: 'challenge' }).map((q) => q.payload as SignedQuestion);
      for (const q of session) {
        expect(FLUENCY_FAMILIES).toContain(q.family);
        expect(q.response.type).toBe('numeric');
        expect(q.line).toBeUndefined();
        expect(q.counters).toBeUndefined();
      }
    }
  });

  it('spreads families across tiers and uses many response types', () => {
    for (const difficulty of LEVELS) expect(SUBTRACTION_FAMILIES[difficulty].length).toBeGreaterThanOrEqual(9);
    const types = new Set(SAMPLES.map((q) => q.response.type));
    for (const type of ['numeric', 'choice', 'place', 'signs']) expect(types.has(type as never)).toBe(true);
  });
});

describe('soundness over many seeds', () => {
  it('every question is sound, graded right on its canonical answer, plain data, unit subtraction', () => {
    expect(SAMPLES.length).toBeGreaterThanOrEqual(LEVELS.length * 9 * PER_FAMILY);
    for (const q of SAMPLES) {
      assertQuestionIsSound(q);
      expect(q.unit).toBe('subtraction');
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      expect(q.answerText.length).toBeGreaterThan(0);
    }
  });

  it('options are distinct and traps are wrong answers (and never the correct one)', () => {
    for (const q of SAMPLES) {
      const r = q.response;
      if (r.type === 'choice') {
        const ids = r.options.map((o) => o.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(r.options.length).toBeGreaterThanOrEqual(['missingOperation', 'missingBracketSign'].includes(q.family) ? 2 : 3);
        expect(r.correctIds).toHaveLength(1);
      }
      for (const trap of q.traps ?? []) {
        expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.answer}`).toBe(false);
        expect(findMisconception(q, trap.answer)?.key, q.id).toBe(trap.messageKey);
      }
    }
  });

  it('never shows the answer in the prompt or expression of a numeric question', () => {
    for (const q of SAMPLES.filter((s) => s.response.type === 'numeric' && s.family !== 'oppositeStep' && s.family !== 'missingTerm')) {
      expect(q.expression?.endsWith(`= ${q.answerText}`) ?? false, q.id).toBe(false);
    }
  });

  it('every copy key a question references exists in Hebrew and English', () => {
    const keys = new Set<string>();
    for (const q of SAMPLES) {
      keys.add(q.promptKey);
      keys.add(q.explanationKey);
      for (const trap of q.traps ?? []) keys.add(trap.messageKey);
      if (q.response.type === 'choice') for (const o of q.response.options) if (o.labelKey) keys.add(o.labelKey);
    }
    for (const base of ['gameName', 'gameDescription', 'intro', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) keys.add(`signedFoundation.subtraction.${base}`);
    for (const base of ['gameName', 'gameDescription', 'idea']) keys.add(`signedFoundation.lesson.subtraction.${base}`);
    expect(missingCopy(keys)).toEqual([]);
  });
});

describe('mathematical correctness (re-derived independently)', () => {
  it('the answer of a numeric difference is a - b for the operands shown (brute force parse)', () => {
    const parseOperands = (expression: string): [Rational, Rational] => {
      const bracketed = /^(.+)-\((.+)\)$/.exec(expression);
      if (bracketed) return [num(bracketed[1]), num(bracketed[2])];
      const at = expression.search(/(?<=[\d/])-(?=[\d.])/);
      return [num(expression.slice(0, at)), num(expression.slice(at + 1))];
    };
    for (const family of ['diffDirect', 'diffNegSubtrahend']) {
      for (const q of of(family)) {
        const [a, b] = parseOperands(q.expression!);
        const response = q.response;
        if (response.type !== 'numeric') throw new Error('numeric');
        expect(eq(response.example, sub(a, b)), q.id).toBe(true);
        expect(eq(response.example, add(a, neg(b))), q.id).toBe(true);
      }
    }
  });

  it('covers every sign combination, zero, equal operands and a negative subtrahend', () => {
    const operands = of('diffDirect').concat(of('diffNegSubtrahend')).map((q) => {
      const bracketed = /^(.+)-\((.+)\)$/.exec(q.expression!);
      if (bracketed) return { a: num(bracketed[1]), b: num(bracketed[2]) };
      const at = q.expression!.search(/(?<=[\d/])-(?=[\d.])/);
      return { a: num(q.expression!.slice(0, at)), b: num(q.expression!.slice(at + 1)) };
    });
    const has = (test: (a: Rational, b: Rational) => boolean) => operands.some(({ a, b }) => test(a, b));
    expect(has((a, b) => sign(a) > 0 && sign(b) > 0)).toBe(true);
    expect(has((a, b) => sign(a) > 0 && sign(b) < 0)).toBe(true);
    expect(has((a, b) => sign(a) < 0 && sign(b) > 0)).toBe(true);
    expect(has((a, b) => sign(a) < 0 && sign(b) < 0)).toBe(true);
    expect(has((a) => sign(a) === 0)).toBe(true);
    expect(has((_a, b) => sign(b) === 0)).toBe(true);
    expect(has((a, b) => eq(a, b))).toBe(true);
    // crossing zero, and the three worked examples' shapes
    expect(has((a, b) => sign(a) < 0 && sign(b) > 0 && sign(sub(a, b)) < 0)).toBe(true);
    expect(has((a, b) => sign(a) < 0 && sign(b) < 0 && sign(sub(a, b)) > 0)).toBe(true);
    expect(has((a, b) => sign(a) === 0 && sign(b) < 0)).toBe(true);
  });

  it('rational differences cover decimals, fractions and negative mixed numbers', () => {
    const texts = of('diffRational').map((q) => q.expression!);
    expect(texts.some((e) => /\d\.\d/.test(e))).toBe(true);
    expect(texts.some((e) => /\d\/\d/.test(e) && !/\d \d\/\d/.test(e))).toBe(true);
    expect(texts.some((e) => /-\d+ \d+\/\d+/.test(e))).toBe(true);
    for (const q of of('diffRational')) {
      const response = q.response;
      if (response.type !== 'numeric') throw new Error('numeric');
      // the answer is graded correct in decimal, fraction and mixed spellings
      for (const style of ['decimal', 'fraction', 'mixed'] as const) {
        const spelled = formatRational(response.example, style);
        if (style === 'decimal' && !/^-?\d+(\.\d+)?$/.test(spelled)) continue;
        expect(gradeAnswer(q, spelled), `${q.id} ${spelled}`).toBe(true);
      }
    }
  });

  it('subtraction/addition matching: exactly one option is equivalent in value', () => {
    for (const family of ['subToAdd', 'addToSub']) {
      for (const q of of(family)) {
        const given = evalBinary(q.expression!);
        if (q.response.type !== 'choice') throw new Error('choice');
        const equivalent = q.response.options.filter((o) => eq(evalBinary(o.label!), given));
        expect(equivalent.map((o) => o.id), q.id).toEqual(q.response.correctIds);
        // the correct one is exactly "add the opposite" / "subtract the opposite"
        const op = family === 'subToAdd' ? '+' : '-';
        expect(q.response.correctIds[0]).toContain(op);
      }
    }
  });

  it('missing minuend / subtrahend: substituting the answer makes the equation true', () => {
    const seen = new Set<string>();
    for (const q of of('missingTerm')) {
      const response = q.response;
      if (response.type !== 'numeric') throw new Error('numeric');
      const [lhs, rhs] = q.expression!.split(' = ');
      const answer = formatRational(response.example, 'fraction');
      const filled = lhs.replace(/(-?)□/, (_m, minus: string) => (minus && response.example.n < 0 ? `-(${answer})` : `${minus}${answer}`));
      expect(eq(evalBinary(filled), num(rhs)), `${q.id}: ${q.expression} with ${q.answerText}`).toBe(true);
      seen.add(lhs.startsWith('□') ? 'minuend' : 'subtrahend');
    }
    expect([...seen].sort()).toEqual(['minuend', 'subtrahend']);
  });

  it('missing operation / bracket sign: exactly one sign makes the equation true', () => {
    for (const q of of('missingOperation')) {
      const [lhs, rhs] = q.expression!.split(' = ');
      const works = (['+', '-'] as const).filter((op) => eq(evalBinary(lhs.replace(' □ ', op)), num(rhs)));
      expect(works, q.id).toEqual([q.answerText]);
    }
    for (const q of of('missingBracketSign')) {
      const [lhs, rhs] = q.expression!.split(' = ');
      const works = (['+', '-'] as const).filter((sgn) => eq(evalBracketSign(lhs.replace('□', sgn)), num(rhs)));
      expect(works, q.id).toEqual([q.answerText]);
    }
  });

  it('chains: the stated total is the exact signed sum, and every chain subtracts a negative somewhere', () => {
    for (const family of ['chainEval', 'chainGrouping']) {
      for (const q of of(family)) {
        const response = q.response;
        if (response.type !== 'numeric') throw new Error('numeric');
        const total = chainTotal(q.expression!);
        expect(eq(total, response.example), `${q.id}: ${q.expression}`).toBe(true);
        for (const trap of q.traps ?? []) expect(eq(num(trap.answer), response.example)).toBe(false);
      }
    }
    expect(of('chainEval').filter((q) => /-\(-/.test(q.expression!)).length).toBeGreaterThan(100);
    // grouping chains really contain a number and its opposite
    for (const q of of('chainGrouping')) {
      const terms = abbreviatedTerms(q.expression!);
      expect(terms.some((x, i) => terms.some((y, j) => i !== j && eq(x, neg(y)))), q.id).toBe(true);
    }
  });

  it('compare differences: the keyed relation is the exact relation, and equality appears', () => {
    const relations = new Set<string>();
    for (const q of of('compareDiffs')) {
      const [left, right] = q.expression!.split(' □ ');
      const l = evalBinary(left);
      const r = evalBinary(right);
      const expected = l.n * r.d < r.n * l.d ? '<' : l.n * r.d > r.n * l.d ? '>' : '=';
      expect(q.answerText, q.id).toBe(expected);
      relations.add(expected);
    }
    expect([...relations].sort()).toEqual(['<', '=', '>']);
  });

  it('order matters: swap, regroup and rewrite statements are decided by exact evaluation', () => {
    const variants = new Set<string>();
    for (const q of of('orderMatters')) {
      const [left, right] = q.expression!.split(' □ ');
      const l = evalGrouped(left);
      const r = evalGrouped(right);
      const expected = l.n * r.d < r.n * l.d ? '<' : l.n * r.d > r.n * l.d ? '>' : '=';
      expect(q.answerText, q.id).toBe(expected);
      variants.add(q.promptKey.split('.').pop()!);
    }
    expect([...variants].sort()).toEqual(['afterRewrite', 'group', 'swap']);
    // 5-3 vs 3-5 style: unequal unless the numbers are equal
    const swaps = of('orderMatters').filter((q) => q.promptKey.endsWith('swap'));
    expect(swaps.some((q) => q.answerText === '=')).toBe(true);
    expect(swaps.some((q) => q.answerText !== '=')).toBe(true);
  });

  it('rearrangements: the valid option keeps the value, every invalid one changes it', () => {
    let asked = 0;
    for (const q of of('invalidRearrange')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const original = sumOf(abbreviatedTerms(q.expression!));
      const findInvalid = q.promptKey.endsWith('rearrangeInvalid');
      const correct = q.response.correctIds[0];
      for (const option of q.response.options) {
        const same = eq(sumOf(abbreviatedTerms(option.id)), original);
        expect(same, `${q.id} ${option.id}`).toBe(findInvalid ? option.id !== correct : option.id === correct);
      }
      asked += findInvalid ? 1 : 0;
    }
    expect(asked).toBeGreaterThan(50);
    expect(of('invalidRearrange').length - asked).toBeGreaterThan(50);
  });

  it('infer the sign: the verdict matches an independent enumeration, with both determined and cannot-tell cases', () => {
    const verdicts = new Set<string>();
    for (const q of of('inferSign')) {
      const facts = q.promptValues!.facts as string;
      const expr = q.promptValues!.expr as string;
      const parsed = facts.split(', ').map(factOf);
      const outcomes = possibleSigns(['a', 'b'], parsed, (env) => exprValue(expr, env));
      const expected = outcomes.size === 1 ? [...outcomes][0] : 'unknown';
      expect(q.answerText, q.id).toBe(expected);
      verdicts.add(expected);
      if (outcomes.size > 1) {
        // "cannot tell" is only claimed when two different signs are really possible.
        expect(outcomes.size).toBeGreaterThanOrEqual(2);
      }
    }
    expect(verdicts.has('unknown')).toBe(true);
    expect(verdicts.has('negative')).toBe(true);
    expect(verdicts.has('positive')).toBe(true);
    // direct checks of the engine on hand-made cases
    const lt: Fact = { kind: 'less', left: 'a', right: 'b' };
    expect(signVerdict([lt], (e) => sub(e.a, e.b))).toBe('negative');
    expect(signVerdict([{ kind: 'sign', of: 'a', is: 'positive' }, { kind: 'sign', of: 'b', is: 'positive' }], (e) => sub(e.a, e.b))).toBe('unknown');
    expect(signVerdict([{ kind: 'sign', of: 'a', is: 'negative' }, { kind: 'sign', of: 'b', is: 'positive' }], (e) => sub(e.a, e.b))).toBe('negative');
    expect(signVerdict([{ kind: 'sign', of: 'a', is: 'positive' }, { kind: 'sign', of: 'b', is: 'negative' }], (e) => sub(e.a, e.b))).toBe('positive');
  });

  it('letters on a line: the keyed difference has the stated sign for every spacing consistent with the order', () => {
    for (const q of of('lettersLine')) {
      const points = q.line!.points!.filter((p) => p.id !== 'zero');
      const wantNegative = q.promptKey.endsWith('lettersNegative');
      const order = [...points].sort((p, r) => (p.value.n / p.value.d) - (r.value.n / r.value.d)).map((p) => p.id);
      const facts: Fact[] = [
        { kind: 'less', left: 'a', right: 'b' },
      ];
      void facts;
      if (q.response.type !== 'choice') throw new Error('choice');
      const choice = q.response;
      const negatives = choice.options.filter((o) => {
        const [x, y] = o.id.split('-');
        return order.indexOf(x) < order.indexOf(y);
      });
      expect(negatives.map((o) => o.id)).toEqual(wantNegative ? choice.correctIds : choice.options.filter((o) => !choice.correctIds.includes(o.id)).map((o) => o.id));
      // brute force over many spacings that keep the order: the sign never changes
      const [x, y] = choice.correctIds[0].split('-');
      for (const gaps of [[1, 1], [1, 5], [7, 2], [3, 3]]) {
        const value: Record<string, number> = { [order[0]]: 0, [order[1]]: gaps[0], [order[2]]: gaps[0] + gaps[1] };
        expect(value[x] - value[y] < 0).toBe(wantNegative);
      }
    }
    expect(of('lettersLine').some((q) => q.promptKey.endsWith('lettersNegative'))).toBe(true);
    expect(of('lettersLine').some((q) => q.promptKey.endsWith('lettersPositive'))).toBe(true);
  });

  it('directed difference vs distance: signed and unsigned answers differ exactly when a < b', () => {
    const kinds = new Set<string>();
    for (const q of of('directedVsDistance')) {
      const [a, b] = ['a', 'b'].map((name) => num(q.promptValues![name] as string));
      const response = q.response;
      if (response.type !== 'numeric') throw new Error('numeric');
      const directed = q.promptKey.endsWith('directed');
      expect(eq(response.example, directed ? sub(a, b) : abs(sub(a, b))), q.id).toBe(true);
      kinds.add(directed ? 'directed' : 'distance');
      if (!directed) expect(sign(response.example)).toBeGreaterThanOrEqual(0);
    }
    expect([...kinds].sort()).toEqual(['directed', 'distance']);
    // a negative directed difference (A left of B) and a positive one both occur
    const signs = new Set(of('directedVsDistance').filter((q) => q.promptKey.endsWith('directed')).map((q) => sign((q.response as { example: Rational }).example)));
    expect(signs.has(-1) && signs.has(1)).toBe(true);
  });

  it('error diagnosis: the shown answer matches exactly the keyed mistake and no other', () => {
    const mistakes: Record<string, (a: Rational, b: Rational) => Rational> = {
      added: (a, b) => add(a, b),
      swapped: (a, b) => sub(b, a),
      sizes: (a, b) => sub(abs(a), abs(b)),
      sizesAdded: (a, b) => neg(add(abs(a), abs(b))),
    };
    for (const q of of('errorDiagnosis')) {
      const [lhs, rhs] = q.expression!.split(' = ');
      const [a, b] = splitDifference(lhs);
      const shown = num(rhs);
      expect(eq(shown, sub(a, b))).toBe(false);
      const matching = Object.entries(mistakes).filter(([, fn]) => eq(fn(a, b), shown)).map(([id]) => id);
      expect(matching, q.id).toEqual([q.answerText]);
    }
  });

  it('counters: the picture shows the first number, and zero pairs needed are counted exactly', () => {
    for (const q of of('counterZeroPairs')) {
      const [a, b] = splitDifference(q.expression!);
      expect(q.counters).toEqual({ positive: Math.max(a.n, 0), negative: Math.max(-a.n, 0) });
      expect(eq((q.response as { example: Rational }).example, sub(a, b))).toBe(true);
    }
    const answers = new Set<number>();
    for (const q of of('zeroPairsNeeded')) {
      const [a, b] = splitDifference(q.expression!);
      const have = q.counters!;
      // brute force: the smallest k so that k extra pairs provide enough counters of the needed kind
      let k = 0;
      while ((b.n > 0 ? have.positive : have.negative) + k < Math.abs(b.n)) k += 1;
      expect((q.response as { example: Rational }).example.n).toBe(k);
      expect(have.positive - have.negative).toBe(a.n);
      answers.add(k);
    }
    expect(answers.has(0)).toBe(true);
    expect(answers.size).toBeGreaterThan(3);
  });

  it('line hops: the answer is a - b and the start point is a, within the line', () => {
    for (const q of of('lineHops')) {
      const [a, b] = splitDifference(q.expression!);
      const response = q.response;
      if (response.type !== 'place') throw new Error('place');
      expect(eq(response.target, sub(a, b))).toBe(true);
      expect(eq(q.line!.points![0].value, a)).toBe(true);
    }
  });

  it('move direction: right for a negative subtrahend, left for a positive one, still for zero', () => {
    for (const q of of('moveDirection')) {
      const b = num((q.promptValues!.b as string).replace(/[()]/g, ''));
      expect(q.answerText).toBe(sign(b) < 0 ? 'right' : sign(b) > 0 ? 'left' : 'stay');
    }
  });

  it('minus meanings: each answer follows from where the minus stands', () => {
    const roles = new Set<string>();
    for (const q of of('minusMeanings')) {
      const ordinal = q.promptKey.split('.').pop()!;
      const text = q.expression!;
      const positions = [...text.matchAll(/-/g)].map((m) => m.index!);
      const at = ordinal === 'only' ? 0 : ['first', 'second', 'third'].indexOf(ordinal);
      const index = positions[at];
      const before = text.slice(0, index);
      const next = text[index + 1];
      const role = index === 0 && next === '(' ? 'opposite' : index === 0 || before.endsWith('(') ? 'sign' : next === '(' && /\d$/.test(before) ? 'subtract' : 'subtract';
      expect(q.answerText, `${q.id} ${text} #${ordinal}`).toBe(role);
      roles.add(role);
    }
    expect([...roles].sort()).toEqual(['opposite', 'sign', 'subtract']);
  });

  it('contexts: change is final minus initial; expressions and initial states check out', () => {
    for (const q of of('contextChange')) {
      const [final, initial] = splitDifference(q.steps![0].split(' = ')[0]);
      expect(eq((q.response as { example: Rational }).example, sub(final, initial))).toBe(true);
      expect(eq(num(q.promptValues!.final as string), final)).toBe(true);
      expect(eq(num(q.promptValues!.initial as string), initial)).toBe(true);
    }
    for (const q of of('contextExpression')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const initial = num(q.promptValues!.initial as string);
      const final = num(q.promptValues!.final as string);
      const good = q.response.options.filter((o) => eq(evalBinary(o.id), sub(final, initial)));
      // the correct option is the only one whose value is the change, and it is final - initial
      expect(good.map((o) => o.id)).toEqual(q.response.correctIds);
      expect(q.response.correctIds[0]).toContain('-');
    }
    for (const q of of('contextInitial')) {
      const final = num(q.promptValues!.final as string);
      const change = num(q.promptValues!.change as string);
      const initial = (q.response as { example: Rational }).example;
      expect(eq(add(initial, change), final)).toBe(true);
    }
    expect(of('contextInitial').some((q) => sign(num(q.promptValues!.change as string)) < 0)).toBe(true);
    const scenarios = new Set(of('contextChange').map((q) => q.promptKey.split('.').pop()));
    expect([...scenarios].sort()).toEqual(['balance', 'elevation', 'temp']);
  });

  it('rewrite as addition: expected signs are the signs of the added terms, checked term by term', () => {
    for (const q of of('rewriteAsAddition')) {
      if (q.response.type !== 'signs') throw new Error('signs');
      const spec = q.response;
      spec.slots.forEach((slot, index) => {
        const match = /^(-|\+)?\(([+-]?)(.+)\)$/.exec(slot.shown)!;
        const op = match[1] ?? null;
        const operandNegative = match[2] === '-';
        const added = (op === '-') !== operandNegative ? '-' : '+';
        expect(spec.expected![index], `${q.id} ${slot.shown}`).toBe(added);
        expect(eq(abs(num(match[3])), slot.magnitude)).toBe(true);
      });
      // a correct total with wrong signs is still wrong: flipping two signs keeps nothing right by accident
      const wrong = spec.expected!.map((s) => (s === '+' ? '-' : '+')).join('');
      expect(gradeAnswer(q, wrong)).toBe(false);
    }
    expect(of('rewriteAsAddition').some((q) => (q.response as { expected: string[] }).expected.includes('+') && q.expression!.includes('-('))).toBe(true);
  });
});

// --- small independent evaluators used only by the tests -------------------------------------------

/** Evaluates `a-b`, `a+b`, `a-(-b)`, `-3+(-5)` etc.: two operands and a binary operator, or a bare number. */
function evalBinary(text: string): Rational {
  const t = text.trim();
  const direct = parseRational(t);
  if (direct) return direct;
  const bracket = /^(.+?)([+-])\((.+)\)$/.exec(t);
  if (bracket && parseRational(bracket[1]) && parseRational(bracket[3])) {
    const left = num(bracket[1]);
    const right = num(bracket[3]);
    return bracket[2] === '+' ? add(left, right) : sub(left, right);
  }
  const at = t.search(/(?<=[\d/])[+-](?=[\d.])/);
  const left = num(t.slice(0, at));
  const right = num(t.slice(at + 1));
  return t[at] === '+' ? add(left, right) : sub(left, right);
}

/** `a-b` or `a-(−b)` split into the two operands. */
function splitDifference(text: string): [Rational, Rational] {
  const bracketed = /^(.+?)-\((.+)\)$/.exec(text);
  if (bracketed) return [num(bracketed[1]), num(bracketed[2])];
  const at = text.search(/(?<=[\d/])-(?=[\d.])/);
  return [num(text.slice(0, at)), num(text.slice(at + 1))];
}

/** `8-(5-2)` with an equation-free grouping, `(8-5)-2`, `5-3`, or `-3+5`: strictly left to right with brackets. */
function evalGrouped(text: string): Rational {
  const t = text.trim();
  const inner = /^\((.+?)\)-(.+)$/.exec(t);
  if (inner) return sub(evalBinary(inner[1]), num(inner[2].replace(/[()]/g, '')));
  const right = /^(.+?)-\((.+)\)$/.exec(t);
  if (right && /[+-]/.test(right[2].slice(1))) return sub(num(right[1]), evalBinary(right[2]));
  return evalBinary(t);
}

/** `a-(b)+c-d` (partial or fully bracketed chain): evaluated term by term. */
function chainTotal(text: string): Rational {
  let total = rat(0);
  // Tokenise manually: sign, optional bracket, signed number.
  const tokens = text.match(/[+-]?\(?[+-]?[\d.]+(?:\/\d+)?\)?/g) ?? [];
  tokens.forEach((token, index) => {
    const bracket = /^([+-]?)\(([+-]?)(.+)\)$/.exec(token);
    let op: string;
    let value: Rational;
    if (bracket) {
      op = bracket[1] || '+';
      value = num(`${bracket[2]}${bracket[3]}`);
    } else {
      const plain = /^([+-]?)(.+)$/.exec(token)!;
      op = index === 0 ? '+' : plain[1] || '+';
      value = num(index === 0 ? token : plain[2]);
    }
    total = op === '-' ? sub(total, value) : add(total, value);
  });
  return total;
}

function abbreviatedTerms(chainText: string): Rational[] {
  // Turn bracketed operands into abbreviated terms first, using the chain tokeniser.
  const parsed = parseAbbreviated(chainText);
  if (parsed.ok) return parsed.terms;
  const tokens = chainText.match(/[+-]?\(?[+-]?[\d.]+(?:\/\d+)?\)?/g) ?? [];
  return tokens.map((token, index) => {
    const bracket = /^([+-]?)\(([+-]?)(.+)\)$/.exec(token);
    if (bracket) {
      const value = num(`${bracket[2]}${bracket[3]}`);
      return bracket[1] === '-' ? neg(value) : value;
    }
    const plain = /^([+-]?)(.+)$/.exec(token)!;
    const value = num(plain[2]);
    return index === 0 ? num(token) : plain[1] === '-' ? neg(value) : value;
  });
}

function factOf(text: string): Fact {
  const table: Record<string, Fact> = {
    'a < b': { kind: 'less', left: 'a', right: 'b' },
    'a > b': { kind: 'less', left: 'b', right: 'a' },
    'a > 0': { kind: 'sign', of: 'a', is: 'positive' },
    'a < 0': { kind: 'sign', of: 'a', is: 'negative' },
    'b > 0': { kind: 'sign', of: 'b', is: 'positive' },
    'b < 0': { kind: 'sign', of: 'b', is: 'negative' },
    '|a| < |b|': { kind: 'absLess', left: 'a', right: 'b' },
    '|b| < |a|': { kind: 'absLess', left: 'b', right: 'a' },
  };
  const fact = table[text];
  if (!fact) throw new Error(`unknown fact ${text}`);
  return fact;
}

function exprValue(text: string, env: Record<string, Rational>): Rational {
  if (text === 'a-b') return sub(env.a, env.b);
  if (text === 'b-a') return sub(env.b, env.a);
  if (text === 'a-(-b)') return sub(env.a, neg(env.b));
  throw new Error(`unknown expression ${text}`);
}

/** `a-(□m)` with the box replaced by a sign: `5-(+3)` or `5-(-3)`. */
function evalBracketSign(text: string): Rational {
  const match = /^(.+?)-\(([+-])(.+)\)$/.exec(text.trim())!;
  const operand = num(`${match[2]}${match[3]}`);
  return sub(num(match[1]), operand);
}
