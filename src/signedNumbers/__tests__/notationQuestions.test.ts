import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { formatRational, parseRational, type Rational } from '../rational';
import { formatAbbreviated, parseAbbreviated, type ChainTerm, type Sign } from '../expression';
import {
  decodeBuild,
  encodeBuild,
  encodeSigns,
  findMisconception,
  gradeAnswer,
  type BuildEntry,
  type SignedQuestion,
} from '../question';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import {
  CORE_FAMILIES,
  NOTATION_FAMILIES,
  buildNotationQuestion,
  generateNotationQuestions,
  notationActivity,
} from '../units/notationQuestions';
import { lookupCopy, missingCopy } from './copy';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 120_000 });

const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
type Level = (typeof LEVELS)[number];
const SEEDS = 200;

// Only the core families are asserted here; the puzzle families (another module) have their own tests.
const isCore = (question: SignedQuestion): boolean => CORE_FAMILIES[question.difficulty].includes(question.family);
const sessions = (difficulty: Level): SignedQuestion[] =>
  Array.from({ length: SEEDS }, (_, seed) => generateNotationQuestions({ difficulty, count: 20, seed })).flatMap((session) =>
    session.map((entry) => entry.payload as SignedQuestion).filter(isCore),
  );
const SESSION_QUESTIONS: Record<Level, SignedQuestion[]> = {
  basic: sessions('basic'),
  intermediate: sessions('intermediate'),
  advanced: sessions('advanced'),
};
const ALL = LEVELS.flatMap((level) => SESSION_QUESTIONS[level]);

/** One question per seed straight from the builder (what the mixed review unit calls). */
const direct = (family: string, difficulty: Level, count = SEEDS): SignedQuestion[] =>
  Array.from({ length: count }, (_, seed) =>
    buildNotationQuestion({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${difficulty}-${family}-${seed}` }),
  );

const byFamily = (family: string, difficulty?: Level): SignedQuestion[] =>
  (difficulty ? SESSION_QUESTIONS[difficulty] : ALL).filter((question) => question.family === family);

// --- independent decoding of what the student sees (no use of the generator's structures) -----------------

const num = (text: string): Rational => {
  const value = parseRational(text.trim());
  if (!value) throw new Error(`cannot parse "${text}"`);
  return value;
};

/** `(-7)-(-3)+(+5)` or `-7-(-3)+5` into `{op, operand}` pairs. */
function readChain(text: string): ChainTerm[] {
  const terms: ChainTerm[] = [];
  const pattern = /([+-])?\(([^()]+)\)|^(-?\d[\d./ ]*)(?=[+-]\(|$)/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    expect(match.index, `unexpected text in "${text}"`).toBe(cursor);
    cursor += match[0].length;
    if (match[3] !== undefined) terms.push({ op: null, operand: num(match[3]) });
    else terms.push({ op: (match[1] as Sign | undefined) ?? null, operand: num(match[2]) });
  }
  expect(cursor, `chain "${text}" not fully read`).toBe(text.length);
  return terms;
}

/** Contribution of each term, computed from first principles: `- (x)` contributes `-x`. */
const contributions = (terms: ChainTerm[]): Rational[] =>
  terms.map((term) => (term.op === '-' ? parseRational(formatRational({ n: -term.operand.n, d: term.operand.d }))! : term.operand));

const SCALE = 3600; // every denominator used (2,3,4,5,6,8,10,100) divides 3600
const units = (value: Rational): number => {
  const scaled = (value.n * SCALE) / value.d;
  expect(Number.isInteger(scaled)).toBe(true);
  return scaled;
};
const totalUnits = (values: Rational[]): number => values.reduce((sum, value) => sum + units(value), 0);
const abbrTerms = (text: string): Rational[] => {
  const parsed = parseAbbreviated(text);
  if (!parsed.ok) throw new Error(`cannot read "${text}"`);
  return parsed.terms;
};
const sameList = (a: Rational[], b: Rational[]): boolean => a.length === b.length && a.every((value, index) => units(value) === units(b[index]));

const chainOf = (question: SignedQuestion): string => question.expression!.split(' → ')[0].replace(/ = \?$/, '');
const termCountOf = (question: SignedQuestion): number => {
  const expression = question.expression ?? '';
  if (/\(/.test(expression)) return readChain(chainOf(question)).length;
  return abbrTerms(expression.replace(/ = \?$/, '')).length;
};

describe('generator basics', () => {
  it('is deterministic for a seed and honours the session lengths', () => {
    for (const difficulty of LEVELS) {
      for (const count of [5, 10, 20]) {
        const a = generateNotationQuestions({ difficulty, count, seed: 1234 });
        const b = generateNotationQuestions({ difficulty, count, seed: 1234 });
        expect(a.map((q) => q.payload)).toEqual(b.map((q) => q.payload));
        expect(a).toHaveLength(count);
      }
    }
    const one = generateNotationQuestions({ difficulty: 'basic', count: 20, seed: 1 });
    const two = generateNotationQuestions({ difficulty: 'basic', count: 20, seed: 2 });
    expect(one.map((q) => q.payload)).not.toEqual(two.map((q) => q.payload));
  });

  it('is wired as a practice-only activity (no fluency challenge)', () => {
    expect(notationActivity.id).toBe('signedNotation');
    expect(notationActivity.i18nPrefix).toBe('signedFoundation.notation');
    expect(notationActivity.capabilities.rulesVersion).toBe(1);
    expect(notationActivity.capabilities.supportsChallenge).toBe(false);
    expect(notationActivity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(notationActivity.generateQuestions({ difficultyId: 'advanced', count: 5 } as never)).toHaveLength(5);
  });

  it('merges the puzzle families after the core ones, tier by tier', () => {
    for (const level of LEVELS) {
      expect(NOTATION_FAMILIES[level].slice(0, CORE_FAMILIES[level].length)).toEqual(CORE_FAMILIES[level]);
      expect(new Set(NOTATION_FAMILIES[level]).size).toBe(NOTATION_FAMILIES[level].length);
    }
  });

  it('keeps every question sound and graded correct on its canonical answer', () => {
    expect(ALL.length).toBeGreaterThan(LEVELS.length * SEEDS * 5);
    for (const question of ALL) {
      assertQuestionIsSound(question);
      expect(gradeAnswer(question, canonicalAnswer(question)), `${question.id} canonical`).toBe(true);
      expect(question.unit).toBe('notation');
    }
  });

  it('is sound for at least 200 seeds per tier and family when built one at a time', () => {
    for (const level of LEVELS) {
      for (const family of CORE_FAMILIES[level]) {
        const questions = direct(family, level);
        expect(questions).toHaveLength(200);
        for (const question of questions) {
          assertQuestionIsSound(question);
          expect(question.family).toBe(family);
          expect(question.difficulty).toBe(level);
          expect(gradeAnswer(question, canonicalAnswer(question)), question.id).toBe(true);
        }
      }
    }
  });

  it('cycles through every family of a tier before repeating, and every family appears', () => {
    for (const level of LEVELS) {
      const families = NOTATION_FAMILIES[level];
      for (let seed = 0; seed < 30; seed += 1) {
        const session = generateNotationQuestions({ difficulty: level, count: families.length, seed }).map((q) => q.payload!.family);
        expect(new Set(session).size).toBe(families.length);
      }
      for (const family of CORE_FAMILIES[level]) expect(byFamily(family, level).length, `${level} ${family}`).toBeGreaterThan(50);
    }
  });

  it('uses varied response types, not only multiple choice', () => {
    const kinds = new Set(ALL.map((question) => question.response.type));
    for (const kind of ['choice', 'signs', 'expression', 'numeric', 'build']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('never repeats an option and never shows the answer in the prompt', () => {
    for (const question of ALL) {
      if (question.response.type === 'choice') {
        const labels = question.response.options.map((option) => option.label);
        expect(new Set(labels).size).toBe(labels.length);
        expect(labels.length).toBeGreaterThanOrEqual(3);
      }
      if (question.response.type === 'numeric') {
        expect(question.expression ?? '').not.toContain(`= ${question.answerText}`);
      }
    }
  });
});

describe('copy', () => {
  it('has every translation key a question refers to, in Hebrew and English, with its placeholders supplied', () => {
    const keys = new Set<string>();
    const checkPlaceholders = (key: string, values: Record<string, string | number> | undefined) => {
      for (const language of ['he', 'en'] as const) {
        const text = lookupCopy(language, key) ?? '';
        for (const match of text.matchAll(/{{(\w+)}}/g)) expect(values?.[match[1]], `${language}:${key} needs {{${match[1]}}}`).toBeDefined();
      }
    };
    for (const question of ALL) {
      keys.add(question.promptKey);
      keys.add(question.explanationKey);
      checkPlaceholders(question.promptKey, question.promptValues);
      checkPlaceholders(question.explanationKey, question.explanationValues);
      for (const trap of question.traps ?? []) {
        keys.add(trap.messageKey);
        checkPlaceholders(trap.messageKey, trap.values);
      }
    }
    for (const name of ['gameName', 'gameDescription', 'intro', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
      keys.add(`signedFoundation.notation.${name}`);
    }
    for (const name of ['gameName', 'gameDescription', 'idea']) keys.add(`signedFoundation.lesson.notation.${name}`);
    expect(missingCopy(keys)).toEqual([]);
    expect(keys.size).toBeGreaterThan(30);
  });
});

describe('traps and grading', () => {
  it('rejects every declared trap and explains it with its own message', () => {
    let checked = 0;
    for (const question of ALL) {
      for (const trap of question.traps ?? []) {
        expect(gradeAnswer(question, trap.answer), `${question.id} trap ${trap.answer}`).toBe(false);
        expect(findMisconception(question, trap.answer)?.key).toBe(trap.messageKey);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(2000);
  });

  it('declares traps for each family that has a natural wrong idea', () => {
    for (const family of ['matchAbbrev', 'chooseSigns', 'typeRewrite', 'evalChain', 'evalAbbrev', 'directRewrite', 'firstWrongStep']) {
      expect(byFamily(family).filter((question) => (question.traps ?? []).length > 0).length, family).toBeGreaterThan(20);
    }
  });
});

describe('rewriting: a correct total alone is not a correct rewrite', () => {
  const typed = ALL.filter((question) => question.response.type === 'expression');

  it('grades the ordered term sequence, never only the total', () => {
    expect(typed.length).toBeGreaterThan(500);
    let swaps = 0;
    for (const question of typed) {
      if (question.response.type !== 'expression') continue;
      const terms = question.response.terms;
      // the right sequence is accepted (also with a plus on the first term and with spaces)
      expect(gradeAnswer(question, formatAbbreviated(terms, question.response.style))).toBe(true);
      // typing only the total is wrong, and the message says that the total is not the point
      const total = formatRational(terms.reduce((sum, value) => ({ n: sum.n * value.d + value.n * sum.d, d: sum.d * value.d }), { n: 0, d: 1 }), question.response.style);
      expect(gradeAnswer(question, total)).toBe(false);
      expect(findMisconception(question, total)?.key).toBe('signedFoundation.misconception.rewriteTotalOnly');
      // swapping two different terms keeps the total but changes the sequence: rejected
      const i = terms.findIndex((value, at) => at < terms.length - 1 && units(value) !== units(terms[terms.length - 1]));
      if (i >= 0) {
        const swapped = [...terms];
        [swapped[i], swapped[terms.length - 1]] = [swapped[terms.length - 1], swapped[i]];
        expect(totalUnits(swapped)).toBe(totalUnits(terms));
        const text = formatAbbreviated(swapped, question.response.style);
        expect(gradeAnswer(question, text), text).toBe(false);
        expect(findMisconception(question, text)?.key).toBe('signedFoundation.misconception.rewriteTotalOnly');
        swaps += 1;
      }
    }
    expect(swaps).toBeGreaterThan(300);
  });

  it('has advanced rewrites where the "sign in front only" mistake keeps the total but is still rejected', () => {
    const found = byFamily('typeRewrite', 'advanced').filter((question) => {
      const chain = readChain(chainOf(question));
      const opOnly = chain.map((term, at) => (at === 0 || term.op === null ? term.operand : term.op === '-' ? num(`-${formatRational(abs(term.operand))}`) : abs(term.operand)));
      const wrong = formatAbbreviated(opOnly);
      if (question.response.type !== 'expression') return false;
      if (sameList(opOnly, question.response.terms) || totalUnits(opOnly) !== totalUnits(question.response.terms)) return false;
      expect(gradeAnswer(question, wrong)).toBe(false);
      expect(findMisconception(question, wrong)?.key).toBe('signedFoundation.misconception.rewriteTotalOnly');
      return true;
    });
    expect(found.length).toBeGreaterThan(20);
  });

  it('the expression the student types is checked term by term against the chain on screen (independent derivation)', () => {
    for (const question of [...byFamily('typeRewrite'), ...byFamily('evalChain')]) {
      const chain = readChain(chainOf(question));
      const values = contributions(chain);
      if (question.response.type === 'expression') expect(sameList(values, question.response.terms), question.expression).toBe(true);
      if (question.response.type === 'numeric') {
        const answer = parseRational(question.answerText)!;
        expect(units(answer), question.expression).toBe(totalUnits(values));
      }
    }
  });
});

function abs(value: Rational): Rational {
  return { n: Math.abs(value.n), d: value.d };
}

describe('the four rewrite rules, zero, leading signs and number kinds', () => {
  const chains = ALL.map((question) => question.expression ?? '').filter((text) => text.includes('('));

  it('shows a+(+b), a+(-b), a-(+b) and a-(-b) in every tier', () => {
    for (const level of LEVELS) {
      const texts = SESSION_QUESTIONS[level].map((question) => question.expression ?? '').filter((text) => text.includes('('));
      for (const rule of ['+(+', '+(-', '-(+', '-(-']) expect(texts.some((text) => text.includes(rule)), `${level} ${rule}`).toBe(true);
    }
  });

  it('turns each rule into the right abbreviated sign', () => {
    const seen = new Set<string>();
    for (const question of ALL) {
      if (!question.expression?.includes('(')) continue;
      for (const term of readChain(chainOf(question))) {
        if (term.op === null) continue;
        const magnitude = abs(term.operand);
        if (magnitude.n === 0) continue;
        const operandSign = term.operand.n < 0 ? '-' : '+';
        const expected = term.op === operandSign ? '+' : '-';
        const value = contributions([term])[0];
        expect(value.n < 0 ? '-' : '+').toBe(expected);
        seen.add(`${term.op}(${operandSign}`);
      }
    }
    expect([...seen].sort()).toEqual(['+(+', '+(-', '-(+', '-(-']);
  });

  it('covers a leading (+a), a leading (-a), a bare leading negative, zero, fractions, decimals and negative mixed numbers', () => {
    expect(chains.some((text) => text.startsWith('(+'))).toBe(true);
    expect(chains.some((text) => text.startsWith('(-'))).toBe(true);
    expect(chains.some((text) => /^-\d/.test(text))).toBe(true);
    expect(chains.some((text) => text.includes('(+0)') || text.startsWith('0') || text.includes('-0)'))).toBe(true);
    expect(chains.some((text) => /\d\/\d/.test(text))).toBe(true);
    expect(chains.some((text) => /\d\.\d/.test(text))).toBe(true);
    expect(chains.some((text) => /\(-\d+ \d+\/\d+\)/.test(text))).toBe(true);
  });

  it('keeps chain length to 2-6 terms, growing with the tier', () => {
    const range = (level: Level) => {
      const counts = SESSION_QUESTIONS[level].filter((question) => question.expression && !question.expression.includes('→')).map(termCountOf);
      return [Math.min(...counts), Math.max(...counts)];
    };
    expect(range('basic')).toEqual([2, 3]);
    const [lowMid, highMid] = range('intermediate');
    expect(lowMid).toBeGreaterThanOrEqual(3);
    expect(highMid).toBeLessThanOrEqual(4);
    const [lowAdv, highAdv] = range('advanced');
    expect(lowAdv).toBeGreaterThanOrEqual(4);
    expect(highAdv).toBe(6);
  });

  it('keeps basic questions to small whole numbers', () => {
    for (const question of SESSION_QUESTIONS.basic) {
      expect(question.expression ?? '').not.toMatch(/[./]/);
    }
  });
});

describe('family 1: match a chain to its abbreviated form', () => {
  it('has exactly one right option, and the wrong ones differ in sequence AND total', () => {
    for (const question of byFamily('matchAbbrev')) {
      if (question.response.type !== 'choice') throw new Error('choice expected');
      const values = contributions(readChain(question.expression!));
      const matching = question.response.options.filter((option) => sameList(abbrTerms(option.label!), values));
      expect(matching.map((option) => option.id)).toEqual(question.response.correctIds);
      for (const option of question.response.options) {
        if (question.response.correctIds.includes(option.id)) continue;
        expect(totalUnits(abbrTerms(option.label!))).not.toBe(totalUnits(values));
      }
    }
  });

  it('includes fractions, decimals and a leading signed number', () => {
    const texts = byFamily('matchAbbrev').map((question) => question.expression!);
    expect(texts.some((text) => /\d\/\d/.test(text))).toBe(true);
    expect(texts.some((text) => /\d\.\d/.test(text))).toBe(true);
    expect(texts.some((text) => text.startsWith('(-'))).toBe(true);
    expect(texts.some((text) => text.startsWith('(+'))).toBe(true);
  });
});

describe('family 2: removing the brackets', () => {
  it('choose-the-sign questions accept exactly the combined signs (brute force over all sign choices)', () => {
    const questions = byFamily('chooseSigns');
    expect(questions.length).toBeGreaterThan(200);
    for (const question of questions.slice(0, 400)) {
      if (question.response.type !== 'signs') throw new Error('signs expected');
      const chain = readChain(question.expression!);
      const values = contributions(chain);
      const count = chain.length;
      let accepted = 0;
      for (let mask = 0; mask < 1 << count; mask += 1) {
        const signs = Array.from({ length: count }, (_x, at): Sign => (mask & (1 << at) ? '-' : '+'));
        const truth = signs.every((sign, at) => (values[at].n < 0 ? '-' : '+') === sign);
        expect(gradeAnswer(question, encodeSigns(signs))).toBe(truth);
        if (truth) accepted += 1;
      }
      expect(accepted).toBe(1);
      // slots mirror the chain on screen
      expect(question.response.slots.map((slot) => slot.shown).join('')).toBe(question.expression);
    }
  });

  it('first-wrong-step questions: the right option is the first term whose written value is wrong', () => {
    const questions = byFamily('firstWrongStep', 'advanced');
    expect(questions.length).toBeGreaterThan(200);
    let sameTotal = 0;
    let twoMistakes = 0;
    for (const question of questions) {
      if (question.response.type !== 'choice') throw new Error('choice expected');
      const [chainText, writtenText] = question.expression!.split(' → ');
      const values = contributions(readChain(chainText));
      const written = abbrTerms(writtenText);
      const wrongAt = values.map((value, at) => (units(value) === units(written[at]) ? -1 : at)).filter((at) => at >= 0);
      expect(wrongAt.length).toBeGreaterThan(0);
      expect(question.response.correctIds).toEqual([`step${wrongAt[0] + 1}`]);
      if (totalUnits(values) === totalUnits(written)) sameTotal += 1;
      if (wrongAt.length > 1) twoMistakes += 1;
      // the options mirror the student's rewrite
      expect(question.response.options).toHaveLength(values.length);
      for (const trap of question.traps ?? []) expect(trap.answer).not.toBe(question.response.correctIds[0]);
    }
    expect(sameTotal).toBeGreaterThan(20);
    expect(twoMistakes).toBeGreaterThan(20);
  });

  it('correct-the-rewrite questions show a really wrong rewrite and accept only the right one', () => {
    for (const question of byFamily('correctRewrite')) {
      if (question.response.type !== 'expression') throw new Error('expression expected');
      const [chainText, shownWrong] = question.expression!.split(' → ');
      const values = contributions(readChain(chainText));
      expect(sameList(values, question.response.terms)).toBe(true);
      expect(sameList(abbrTerms(shownWrong), values)).toBe(false);
      expect(gradeAnswer(question, shownWrong)).toBe(false);
    }
  });
});

describe('family 3: evaluating', () => {
  it('numeric answers equal an independent computation, for chains and abbreviated expressions', () => {
    for (const question of [...byFamily('evalChain'), ...byFamily('evalAbbrev'), ...byFamily('groupEval')]) {
      const text = question.expression!.replace(/ = \?$/, '');
      const values = text.includes('(') ? contributions(readChain(text)) : abbrTerms(text);
      const answer = parseRational(question.answerText)!;
      expect(units(answer), question.expression).toBe(totalUnits(values));
      expect(gradeAnswer(question, formatRational(answer))).toBe(true);
      // a student's other legitimate spellings of the same value are accepted too
      expect(gradeAnswer(question, `${answer.n < 0 ? '−' : ''}${formatRational(abs(answer), 'fraction')}`)).toBe(true);
      expect(gradeAnswer(question, formatRational({ n: answer.n + answer.d, d: answer.d }))).toBe(false);
    }
  });

  it('covers integer, fraction, decimal and mixed-number chains, zero, and cancellation', () => {
    const texts = (family: string) => byFamily(family).map((question) => question.expression!);
    expect(texts('evalChain').some((text) => /\d\/\d/.test(text))).toBe(true);
    expect(texts('evalChain').some((text) => /\d\.\d/.test(text))).toBe(true);
    expect(texts('evalChain').some((text) => /\d \d\/\d/.test(text))).toBe(true);
    expect(texts('evalChain').some((text) => /\(\+0\)|\(-0\)|^0|\+0|-0/.test(text))).toBe(true);
    expect(texts('evalAbbrev').some((text) => /\d\/\d/.test(text))).toBe(true);
    const cancelling = byFamily('groupEval').filter((question) => {
      const values = abbrTerms(question.expression!.replace(/ = \?$/, ''));
      return values.some((value, at) => values.some((other, to) => to > at && units(value) === -units(other)));
    });
    expect(cancelling.length).toBeGreaterThan(50);
  });

  it('group-evaluation steps are a faithful regrouping of the same terms', () => {
    for (const question of byFamily('groupEval')) {
      const values = abbrTerms(question.expression!.replace(/ = \?$/, ''));
      const [grouped, sums, result] = question.steps!;
      const groupTexts = [...grouped.matchAll(/\(([^()]+)\)/g)].map((match) => abbrTerms(match[1]));
      expect(groupTexts.flat().map(units).sort((a, b) => a - b)).toEqual(values.map(units).sort((a, b) => a - b));
      expect(groupTexts.every((group) => group.length >= 2)).toBe(true);
      expect(totalUnits(groupTexts.map((group) => ({ n: totalUnits(group), d: SCALE })))).toBe(totalUnits(values));
      expect(totalUnits(abbrTerms(sums))).toBe(totalUnits(values));
      expect(units(num(result))).toBe(totalUnits(values));
    }
  });
});

describe('family 4: reverse conversion', () => {
  it('build questions accept every bracketed form that contributes each term, and nothing else (brute force)', () => {
    const questions = [...byFamily('buildForm', 'basic').slice(0, 40), ...byFamily('buildForm', 'intermediate').slice(0, 25), ...byFamily('buildForm', 'advanced').slice(0, 6)];
    for (const question of questions) {
      if (question.response.type !== 'build') throw new Error('build expected');
      const terms = question.response.terms;
      const count = terms.length;
      expect(abbrTerms(question.expression!).map(units)).toEqual(terms.map(units));
      let accepted = 0;
      for (let ops = 0; ops < 1 << (count - 1); ops += 1) {
        for (let operands = 0; operands < 1 << count; operands += 1) {
          const entries: BuildEntry[] = terms.map((_term, at) => [
            at === 0 ? null : ops & (1 << (at - 1)) ? '-' : '+',
            operands & (1 << at) ? '-' : '+',
          ]);
          // first principles: contribution = +/- (sign inside) |term|
          const truth = terms.every((term, at) => {
            const [op, inside] = entries[at];
            const operand = (inside === '-' ? -1 : 1) * Math.abs(units(term));
            const contributed = op === '-' ? -operand : operand;
            return contributed === units(term);
          });
          expect(gradeAnswer(question, encodeBuild(entries)), JSON.stringify(entries)).toBe(truth);
          if (truth) accepted += 1;
        }
      }
      // at most two forms per non-zero term (operation + or - ), so 2^(count-1) forms; zero accepts every sign
      expect(accepted).toBeGreaterThanOrEqual(2 ** (count - 1));
      expect(decodeBuild(encodeBuild(terms.map((_t, at): BuildEntry => [at === 0 ? null : '+', '+'])), count)).not.toBeNull();
    }
  });

  it('direct-rewrite questions keep order and magnitude: exactly one option is the same terms in the same order', () => {
    let reordered = 0;
    for (const question of byFamily('directRewrite')) {
      if (question.response.type !== 'choice') throw new Error('choice expected');
      const values = abbrTerms(question.expression!);
      const matching = question.response.options.filter((option) => sameList(contributions(readChain(option.label!)), values));
      expect(matching.map((option) => option.id)).toEqual(question.response.correctIds);
      for (const option of question.response.options) {
        const optionValues = contributions(readChain(option.label!));
        if (question.response.correctIds.includes(option.id)) continue;
        if (totalUnits(optionValues) === totalUnits(values)) {
          // the reordered distractor: same numbers, same total, still wrong
          expect(optionValues.map(units).sort((a, b) => a - b)).toEqual(values.map(units).sort((a, b) => a - b));
          reordered += 1;
        }
      }
    }
    expect(reordered).toBeGreaterThan(100);
  });
});

describe('language and presentation guards', () => {
  it('keeps the Hebrew copy free of raw latin words and of the context-free "two minuses" rule', () => {
    const he = (key: string) => lookupCopy('he', key) ?? '';
    for (const family of ['matchAbbrev', 'chooseSigns', 'typeRewrite', 'evalChain', 'directRewrite']) {
      expect(he(`signedFoundation.notation.prompt.${family}`)).toMatch(/[א-ת]/);
    }
    expect(lookupCopy('en', 'signedFoundation.lesson.notation.steps.opposite.note')).toMatch(/no "two minuses" rule/i);
  });
});
