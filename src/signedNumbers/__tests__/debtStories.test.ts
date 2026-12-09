import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { eq, formatRational, parseRational, rat, type Rational } from '../rational';
import { parseAbbreviated } from '../expression';
import { evaluate, isUndefined, parseExpr } from '../exprTree';
import { findMisconception, gradeAnswer, type SignedDifficulty, type SignedQuestion, type StoryLedger } from '../question';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { ADDITION_FAMILIES, buildAdditionQuestion, generateAdditionQuestions } from '../units/additionQuestions';
import { SUBTRACTION_FAMILIES, buildSubtractionQuestion, generateSubtractionQuestions } from '../units/subtractionQuestions';
import { MULTIPLICATION_FAMILIES, FLUENCY_FAMILIES as MUL_FLUENCY, buildMultiplicationQuestion, generateMultiplicationQuestions } from '../units/multiplicationQuestions';
import { DIVISION_FAMILIES, buildDivisionQuestion, generateDivisionQuestions } from '../units/divisionQuestions';
import { PRECEDENCE_FAMILIES, buildPrecedenceQuestion, generatePrecedenceQuestions } from '../units/precedenceQuestions';
import { generateReviewQuestions } from '../units/addSubReviewQuestions';
import { generateMulDivReviewQuestions } from '../units/mulDivReviewQuestions';
import { ALL_STORY_FAMILIES, STORY_FAMILIES, STORY_FAMILY_INFO, storyBuilders, type StoryUnit } from '../units/debtStoryQuestions';
import { lookupCopy, missingCopy } from './copy';

vi.setConfig({ testTimeout: 300_000 });

const LEVELS: SignedDifficulty[] = ['basic', 'intermediate', 'advanced'];
const UNITS: StoryUnit[] = ['addition', 'subtraction', 'multiplication', 'division', 'precedence'];
const SEEDS = 1500;

const BUILD: Record<StoryUnit, (input: { family: string; difficulty: SignedDifficulty; random: () => number; id: string }) => SignedQuestion> = {
  addition: buildAdditionQuestion,
  subtraction: buildSubtractionQuestion,
  multiplication: buildMultiplicationQuestion,
  division: buildDivisionQuestion,
  precedence: buildPrecedenceQuestion,
};

const make = (unit: StoryUnit, family: string, difficulty: SignedDifficulty, seed: number): SignedQuestion =>
  BUILD[unit]({ family, difficulty, random: createSeededRandom(seed * 7919 + 17), id: `story-${unit}-${family}-${difficulty}-${seed}` });

const num = (text: string | number | undefined): number => {
  const value = parseRational(String(text ?? ''));
  if (!value) throw new Error(`cannot parse ${String(text)}`);
  return value.n / value.d;
};
const last = (key: string): string => key.split('.').at(-1) ?? '';
const answerOf = (q: SignedQuestion): number => {
  if (q.response.type !== 'numeric') throw new Error('not numeric');
  return q.response.example.n / q.response.example.d;
};

// --- an independent recomputation of each story from what the student is shown --------------------------------------------------

function ledgerRows(ledger: StoryLedger | undefined): { deposit: boolean; amount: number }[] {
  if (!ledger) throw new Error('missing ledger');
  return ledger.rows.map((row) => ({ deposit: row[1].key?.endsWith('.deposit') === true, amount: num(row[2].text) }));
}
const runningBalances = (ledger: StoryLedger | undefined): number[] => {
  let total = 0;
  return ledgerRows(ledger).map((move) => (total += move.deposit ? move.amount : -move.amount));
};
const pv = (q: SignedQuestion, name: string): number => num(q.promptValues?.[name]);

const valueOfLabel = (label: string): number => {
  const parsed = parseExpr(label);
  if (!parsed.ok) throw new Error(`cannot parse ${label}`);
  const value = evaluate(parsed.node);
  if (isUndefined(value)) throw new Error(`undefined ${label}`);
  return value.n / value.d;
};

/** What the story says the answer is, derived only from the prompt values and the table. */
function expectedNumber(q: SignedQuestion): number {
  const variant = last(q.promptKey);
  switch (q.family) {
    case 'storyDebtChange': {
      const s = pv(q, 'start');
      const c = pv(q, 'change');
      return { owesBuys: -s - c, owesDeposit: -s + c, hasSpends: s - c, hasDeposit: s + c }[variant] as number;
    }
    case 'storyRunningBalance': {
      const balances = runningBalances(q.ledger);
      const at = q.promptValues?.k !== undefined ? pv(q, 'k') : pv(q, 'days');
      expect(q.ledger!.rows).toHaveLength(pv(q, 'days'));
      return balances[at - 1];
    }
    case 'storyProfitTable': {
      const first = q.ledger!.rows.reduce((sum, row) => sum + num(row[1].text), 0);
      const second = q.ledger!.rows.reduce((sum, row) => sum + num(row[2].text), 0);
      return variant === 'oranges' ? first : variant === 'pomegranate' ? second : first + second;
    }
    case 'storyPath': {
      const start = variant === 'hikers' ? -pv(q, 'start') : pv(q, 'start');
      return start + pv(q, 'up') - pv(q, 'down');
    }
    case 'storyHowMuchMore':
      return pv(q, 'a') - pv(q, 'b');
    case 'storyCancelDebt':
      return pv(q, 'balance') - pv(q, 'charge');
    case 'storyFindEarlier':
      return pv(q, 'a') - pv(q, 'diff');
    case 'storyTranslate':
      return ['glacier', 'fee', 'temperature'].includes(variant) ? -pv(q, 'k') : pv(q, 'k');
    case 'storyRepeat':
      return (variant === 'deposit' ? 1 : -1) * pv(q, 'k') * pv(q, 'n');
    case 'storyShare':
      return -pv(q, 'total') / pv(q, 'n');
    case 'storyAverage':
      return (['shopLoss', 'tempDrop'].includes(variant) ? -1 : 1) * (pv(q, 'total') / pv(q, 'n'));
    case 'storyCount':
      return pv(q, 'total') / pv(q, 'step');
    case 'storyCreditPlan':
      return pv(q, 'balance') + (pv(q, 'month') - 1) * (pv(q, 'debt') / pv(q, 'months'));
    case 'storyScore':
      return pv(q, 'a') * pv(q, 'p1') + pv(q, 'b') * pv(q, 'p2') + pv(q, 'c') * pv(q, 'p3');
    case 'storyRateStart':
      return pv(q, 'start') - pv(q, 'step') * pv(q, 'n');
    default:
      throw new Error(`no independent model for ${q.family}`);
  }
}

const NUMERIC_FAMILIES = [
  'storyDebtChange',
  'storyRunningBalance',
  'storyProfitTable',
  'storyPath',
  'storyHowMuchMore',
  'storyCancelDebt',
  'storyFindEarlier',
  'storyTranslate',
  'storyRepeat',
  'storyShare',
  'storyAverage',
  'storyCount',
  'storyCreditPlan',
  'storyScore',
  'storyRateStart',
];

describe('catalogue', () => {
  it('names every family once, in the unit it belongs to', () => {
    const fromTiers = UNITS.flatMap((unit) => LEVELS.flatMap((level) => STORY_FAMILIES[unit][level]));
    expect(new Set(fromTiers)).toEqual(new Set(ALL_STORY_FAMILIES));
    expect(new Set(STORY_FAMILY_INFO.map((entry) => entry.family))).toEqual(new Set(ALL_STORY_FAMILIES));
    for (const entry of STORY_FAMILY_INFO) {
      const tiers = LEVELS.flatMap((level) => STORY_FAMILIES[entry.unit][level]);
      expect(tiers, entry.family).toContain(entry.family);
    }
  });

  it('adds the families to the real unit tiers', () => {
    const tiers: Record<StoryUnit, Record<SignedDifficulty, string[]>> = {
      addition: ADDITION_FAMILIES,
      subtraction: SUBTRACTION_FAMILIES,
      multiplication: MULTIPLICATION_FAMILIES,
      division: DIVISION_FAMILIES,
      precedence: PRECEDENCE_FAMILIES,
    };
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of STORY_FAMILIES[unit][level]) expect(tiers[unit][level], `${unit} ${level} ${family}`).toContain(family);
        expect(new Set(tiers[unit][level]).size, `${unit} ${level} no duplicate family`).toBe(tiers[unit][level].length);
        expect(tiers[unit][level].length, `${unit} ${level} fits one 20-question session`).toBeLessThanOrEqual(20);
      }
    }
  });

  it('keeps story families out of the timed challenge', () => {
    for (const family of MUL_FLUENCY) expect(ALL_STORY_FAMILIES).not.toContain(family);
    for (const unit of UNITS) {
      const generate = { addition: generateAdditionQuestions, subtraction: generateSubtractionQuestions, multiplication: generateMultiplicationQuestions, division: generateDivisionQuestions, precedence: generatePrecedenceQuestions }[unit];
      for (const level of LEVELS) {
        for (const entry of generate({ difficulty: level, count: 20, seed: 9, mode: 'challenge' })) expect(ALL_STORY_FAMILIES).not.toContain(entry.payload!.family);
      }
    }
  });
});

describe.each(UNITS)('%s stories: stress test', (unit) => {
  for (const level of LEVELS) {
    it(`${level}: ${SEEDS} seeds per family are sound, deterministic, gradable, and every trap is wrong with its own message`, () => {
      for (const family of STORY_FAMILIES[unit][level]) {
        for (let seed = 0; seed < SEEDS; seed += 1) {
          const q = make(unit, family, level, seed);
          assertQuestionIsSound(q);
          expect(q.family).toBe(family);
          expect(q.unit).toBe(unit === 'precedence' ? 'precedence' : unit);
          expect(JSON.stringify(make(unit, family, level, seed))).toBe(JSON.stringify(q));
          expect(gradeAnswer(q, canonicalAnswer(q)), `${family}#${seed} canonical`).toBe(true);
          for (const trap of q.traps ?? []) {
            expect(gradeAnswer(q, trap.answer), `${family}#${seed} trap ${trap.answer}`).toBe(false);
            expect(findMisconception(q, trap.answer)?.key, `${family}#${seed} trap ${trap.answer}`).toBe(trap.messageKey);
          }
          if (q.response.type === 'choice') {
            expect(q.response.correctIds).toHaveLength(1);
            expect(q.traps?.length, `${family}#${seed} one trap per wrong option`).toBe(q.response.options.length - 1);
          }
        }
      }
    });
  }
});

describe('independent verification of the numeric stories', () => {
  const perTier = (unit: StoryUnit, level: SignedDifficulty): string[] => STORY_FAMILIES[unit][level].filter((family) => NUMERIC_FAMILIES.includes(family));
  it.each(UNITS.flatMap((unit) => LEVELS.map((level) => [unit, level] as const)))('%s %s: the answer equals what the story says, in exact arithmetic', (unit, level) => {
    let checked = 0;
    for (const family of perTier(unit, level)) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = make(unit, family, level, seed);
        if (q.response.type !== 'numeric') continue; // a table family may also ask a choice
        const expected = expectedNumber(q);
        expect(answerOf(q), `${family}#${seed} ${JSON.stringify(q.promptValues)}`).toBeCloseTo(expected, 9);
        expect(num(q.answerText)).toBeCloseTo(expected, 9);
        // The accepted value is exactly one number.
        expect(q.response.accept).toMatchObject({ kind: 'equals' });
        const typed = formatRational(q.response.example, q.response.style);
        expect(gradeAnswer(q, typed)).toBe(true);
        expect(gradeAnswer(q, `+${typed.replace('-', '')}`)).toBe(num(typed) >= 0);
        checked += 1;
      }
    }
    if (perTier(unit, level).length > 0) expect(checked).toBeGreaterThan(SEEDS / 2);
  });

  it('stories keep a sensible size: no zero or huge answers, whole numbers where the unit is whole', () => {
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of perTier(unit, level)) {
          for (let seed = 0; seed < 300; seed += 1) {
            const q = make(unit, family, level, seed);
            if (q.response.type !== 'numeric') continue;
            const value = answerOf(q);
            expect(Math.abs(value), `${family}#${seed}`).toBeLessThan(20000);
            expect(Number.isInteger(value * 2), `${family}#${seed} ${value}`).toBe(true);
            if (family !== 'storyTranslate' && family !== 'storyRepeat') expect(value, `${family}#${seed} should not be zero`).not.toBe(0);
          }
        }
      }
    }
  });
});

describe('the choice stories', () => {
  it('storyExprSum: the correct sum has the signs the story gives, and the three others differ', () => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = make('addition', 'storyExprSum', level, seed);
        if (q.response.type !== 'choice') throw new Error('choice');
        const variant = last(q.promptKey);
        const s = pv(q, 'start');
        const c = pv(q, 'change');
        const startSign = variant === 'owesBuys' || variant === 'owesDeposit' ? -1 : 1;
        const changeSign = variant === 'owesBuys' || variant === 'hasSpends' ? -1 : 1;
        const wrap = (v: number) => (v < 0 ? `(${v})` : `(+${v})`);
        expect(q.response.correctIds[0]).toBe(`${wrap(startSign * s)} + ${wrap(changeSign * c)}`);
        expect(q.response.options).toHaveLength(4);
        expect(new Set(q.response.options.map((option) => option.id)).size).toBe(4);
      }
    }
  });

  it('storyBalanceDay: the table decides the day, by brute force', () => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const q = make('addition', 'storyBalanceDay', 'advanced', seed);
      if (q.response.type !== 'choice') throw new Error('choice');
      const balances = runningBalances(q.ledger);
      const day = Number(q.response.correctIds[0].slice(1));
      if (last(q.promptKey) === 'firstDebt') {
        expect(balances.findIndex((b) => b < 0) + 1).toBe(day);
        expect(balances.slice(0, day - 1).every((b) => b >= 0)).toBe(true);
      } else {
        const min = Math.min(...balances);
        expect(balances.filter((b) => b === min)).toHaveLength(1);
        expect(balances[day - 1]).toBe(min);
      }
      expect(q.ledger!.rows[0][1].key).toMatch(/deposit$/);
    }
  });

  it('storyProfitTable (which stall): the greater total wins and there is never a tie', () => {
    let asked = 0;
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const q = make('addition', 'storyProfitTable', 'advanced', seed);
      if (q.response.type !== 'choice') continue;
      asked += 1;
      const first = q.ledger!.rows.reduce((sum, row) => sum + num(row[1].text), 0);
      const second = q.ledger!.rows.reduce((sum, row) => sum + num(row[2].text), 0);
      expect(first).not.toBe(second);
      expect(q.response.correctIds[0]).toBe(first > second ? 'oranges' : 'pomegranate');
    }
    expect(asked).toBeGreaterThan(100);
  });

  it('storyExprAbbrev: the correct expression gives the terms of the story, in order, and the others differ in one sign', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = make('subtraction', 'storyExprAbbrev', level, seed);
        if (q.response.type !== 'choice') throw new Error('choice');
        const variant = last(q.promptKey);
        const s = pv(q, 'start');
        const first = pv(q, 'first');
        const second = pv(q, 'second');
        const expected = variant === 'bank' ? [s, -first, second] : [-s, first, -second];
        const parsed = (label: string) => parseAbbreviated(label.replaceAll('−', '-').replaceAll(' ', ''));
        const read = parsed(q.response.correctIds[0]);
        expect(read.ok).toBe(true);
        if (read.ok) expect(read.terms.map((term) => term.n / term.d)).toEqual(expected);
        const rightId = q.response.correctIds[0];
        for (const option of q.response.options.filter((candidate) => candidate.id !== rightId)) {
          const other = parsed(option.id);
          expect(other.ok).toBe(true);
          if (other.ok) {
            const terms = other.terms.map((term) => term.n / term.d);
            expect(terms.filter((term, index) => term !== expected[index])).toHaveLength(1);
          }
        }
      }
    }
  });

  it('storyProductExpr: exactly one option models the story and equals the product', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = make('multiplication', 'storyProductExpr', level, seed);
        if (q.response.type !== 'choice') throw new Error('choice');
        const target = -pv(q, 'n') * pv(q, 'k');
        const correct = q.response.correctIds[0];
        expect(valueOfLabel(correct)).toBe(target);
        expect(correct).toBe(`${pv(q, 'n')} · (${-pv(q, 'k')})`);
        expect(q.response.options.filter((option) => valueOfLabel(option.id) === target)).toHaveLength(1);
        expect(q.response.options.every((option) => option.id.includes('·') || option.id.includes('+'))).toBe(true);
      }
    }
  });

  it('storyScoreExpr: only the right exercise gives the score', () => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const q = make('precedence', 'storyScoreExpr', 'intermediate', seed);
      if (q.response.type !== 'choice') throw new Error('choice');
      const target = pv(q, 'a') * pv(q, 'right') + pv(q, 'b') * pv(q, 'wrong');
      expect(valueOfLabel(q.response.correctIds[0])).toBe(target);
      expect(q.response.options.filter((option) => valueOfLabel(option.id) === target)).toHaveLength(1);
      expect(pv(q, 'a') + pv(q, 'b')).toBeLessThanOrEqual(pv(q, 'total'));
      expect(pv(q, 'wrong')).toBeLessThan(0);
    }
  });

  it('storyBarPayment: the fraction-bar option is the one equal to the payment; the others are real traps', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = make('precedence', 'storyBarPayment', level, seed);
        if (q.response.type !== 'choice') throw new Error('choice');
        const fee = level === 'advanced' ? pv(q, 'fee') : 0;
        const payment = (pv(q, 'price') - pv(q, 'cut') + fee) / pv(q, 'n');
        expect(Number.isInteger(payment)).toBe(true);
        expect(payment).toBeGreaterThan(0);
        const rightId = q.response.correctIds[0];
        const correct = q.response.options.find((option) => option.id === rightId)!;
        expect(correct.tree?.kind).toBe('frac');
        expect(valueOfLabel(correct.id)).toBe(payment);
        expect(q.response.options.every((option) => option.tree !== undefined)).toBe(true);
        expect(q.response.options.filter((option) => valueOfLabel(option.id) === payment)).toHaveLength(1);
        expect(q.answerText).toBe(correct.id);
      }
    }
  });
});

describe('storyBarPayment shows what the book shows', () => {
  it('uses the real fraction tree for the correct option (numerator is the whole amount left to pay)', () => {
    const q = make('precedence', 'storyBarPayment', 'intermediate', 3);
    if (q.response.type !== 'choice') throw new Error('choice');
    const rightId = q.response.correctIds[0];
    const correct = q.response.options.find((option) => option.id === rightId)!;
    expect(correct.tree).toMatchObject({ kind: 'frac', num: { kind: 'bin', op: '-' }, den: { kind: 'num' } });
  });
});

describe('sessions and reviews', () => {
  it('every unit session over many seeds builds, repeats per seed, and contains a story family', () => {
    const generators = {
      addition: generateAdditionQuestions,
      subtraction: generateSubtractionQuestions,
      multiplication: generateMultiplicationQuestions,
      division: generateDivisionQuestions,
      precedence: generatePrecedenceQuestions,
    };
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (let seed = 0; seed < 60; seed += 1) {
          const session = generators[unit]({ difficulty: level, count: 20, seed });
          const again = generators[unit]({ difficulty: level, count: 20, seed });
          expect(session.map((entry) => entry.answer)).toEqual(again.map((entry) => entry.answer));
          const families = session.map((entry) => entry.payload!.family);
          for (const family of STORY_FAMILIES[unit][level]) expect(families, `${unit} ${level} seed ${seed}`).toContain(family);
        }
      }
    }
  });

  it('both reviews can ask the stories', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 150; seed += 1) {
      for (const level of LEVELS) {
        for (const entry of generateReviewQuestions({ difficulty: level, count: 20, seed })) seen.add(entry.payload!.family);
        for (const entry of generateMulDivReviewQuestions({ difficulty: level, count: 20, seed })) seen.add(entry.payload!.family);
      }
    }
    for (const family of ALL_STORY_FAMILIES) expect(seen.has(family), family).toBe(true);
  });
});

describe('copy', () => {
  const textsOf = (q: SignedQuestion): { key: string; values: Record<string, unknown> | undefined }[] => [
    { key: q.promptKey, values: q.promptValues },
    { key: q.explanationKey, values: q.explanationValues },
    ...(q.traps ?? []).map((trap) => ({ key: trap.messageKey, values: trap.values })),
    ...(q.ledger ? q.ledger.heads.map((head) => ({ key: head, values: {} })) : []),
    ...(q.ledger ? q.ledger.rows.flat().filter((cell) => cell.key).map((cell) => ({ key: cell.key!, values: cell.values })) : []),
    ...((q.response as { options?: { labelKey?: string; labelValues?: Record<string, string | number> }[] }).options ?? [])
      .filter((option) => option.labelKey)
      .map((option) => ({ key: option.labelKey!, values: option.labelValues })),
  ];

  it('has Hebrew and English copy, with every placeholder supplied, for every generated question', () => {
    const problems = new Set<string>();
    const keys = new Set<string>();
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of STORY_FAMILIES[unit][level]) {
          for (let seed = 0; seed < 150; seed += 1) {
            for (const { key, values } of textsOf(make(unit, family, level, seed))) {
              keys.add(key);
              for (const language of ['en', 'he'] as const) {
                const text = lookupCopy(language, key);
                if (!text) problems.add(`${language}:${key}`);
                else for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) if (!values || !(name in values)) problems.add(`${language}:${key}:{{${name}}}`);
              }
            }
          }
        }
      }
    }
    expect([...problems]).toEqual([]);
    expect(missingCopy(keys)).toEqual([]);
  });

  it('uses only keys under its own prefix, and no key is left unused', () => {
    const used = new Set<string>();
    for (const unit of UNITS) for (const level of LEVELS) for (const family of STORY_FAMILIES[unit][level]) for (let seed = 0; seed < 400; seed += 1) for (const { key } of textsOf(make(unit, family, level, seed))) used.add(key);
    for (const key of used) expect(key.startsWith('signedFoundation.debtStories.'), key).toBe(true);
    const all: string[] = [];
    const walk = (node: unknown, path: string) => {
      if (typeof node === 'string') all.push(path);
      else if (node && typeof node === 'object') for (const [name, child] of Object.entries(node)) walk(child, `${path}.${name}`);
    };
    const modules = import.meta.glob('../../i18n/locales/en/fragments/signedFoundation.debtStories.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    for (const content of Object.values(modules)) walk(content, '');
    const unused = all.map((path) => path.slice(1)).filter((path) => !used.has(path));
    expect(unused).toEqual([]);
  });

  it('keeps the units consistent between languages: shekel amounts say 1 shekel word in each language, never both', () => {
    const modulesHe = import.meta.glob('../../i18n/locales/he/fragments/signedFoundation.debtStories.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    const modulesEn = import.meta.glob('../../i18n/locales/en/fragments/signedFoundation.debtStories.json', { eager: true, import: 'default' }) as Record<string, unknown>;
    const flat = (node: unknown, path = ''): Record<string, string> =>
      typeof node === 'string' ? { [path]: node } : node && typeof node === 'object' ? Object.assign({}, ...Object.entries(node).map(([name, child]) => flat(child, `${path}.${name}`))) : {};
    const he = flat(Object.values(modulesHe)[0]);
    const en = flat(Object.values(modulesEn)[0]);
    for (const path of Object.keys(en)) {
      expect(he[path].includes('ש״ח'), `${path}: ש״ח in Hebrew iff ₪ in English`).toBe(en[path].includes('₪'));
      expect(he[path].includes('₪'), `${path}: no ₪ in Hebrew`).toBe(false);
      expect(en[path].includes('ש״ח'), `${path}: no ש״ח in English`).toBe(false);
      expect(/\d,\d{3}/.test(he[path] + en[path]), `${path}: no thousands separators in copy`).toBe(false);
    }
  });

  it('reads cleanly once the numbers are in: no doubled signs (a hyphen before a negative number), no unfilled placeholder', () => {
    for (const language of ['he', 'en'] as const) {
      for (const unit of UNITS) {
        for (const level of LEVELS) {
          for (const family of STORY_FAMILIES[unit][level]) {
            for (let seed = 0; seed < 300; seed += 1) {
              const q = make(unit, family, level, seed);
              for (const [key, values] of [[q.promptKey, q.promptValues], [q.explanationKey, q.explanationValues]] as const) {
                let text = lookupCopy(language, key) ?? '';
                for (const [name, value] of Object.entries(values ?? {})) text = text.replaceAll(`{{${name}}}`, String(value));
                expect(/\{\{/.test(text), `${language} ${key}`).toBe(false);
                expect(/[-−]\s?[-−+]\d/.test(text), `${language} ${key}: ${text}`).toBe(false);
              }
            }
          }
        }
      }
    }
  });

  it('never shows a thousands separator, a cross or a division sign in a story prompt or option', () => {
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of STORY_FAMILIES[unit][level]) {
          for (let seed = 0; seed < 100; seed += 1) {
            const q = make(unit, family, level, seed);
            const shown = JSON.stringify(q.promptValues ?? {}) + (q.response.type === 'choice' ? q.response.options.map((option) => option.id).join(' ') : '');
            expect(/\d,\d{3}/.test(shown), `${family}#${seed}`).toBe(false);
            if (q.response.type === 'choice') expect(/[×]/.test(q.response.options.map((option) => option.id).join(' ')), `${family}#${seed} uses the book's dot`).toBe(false);
            for (const step of q.steps ?? []) expect(/[×÷]/.test(step), `${family}#${seed} step ${step}`).toBe(false);
          }
        }
      }
    }
  });
});

describe('builders', () => {
  it('only offers a unit its own families', () => {
    for (const unit of UNITS) {
      const names = Object.keys(storyBuilders(unit)).sort();
      const expected = [...new Set(LEVELS.flatMap((level) => STORY_FAMILIES[unit][level]))].sort();
      expect(names).toEqual(expected);
    }
  });

  it('exact arithmetic: a rational answer is stored, not a float', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const q = make('multiplication', 'storyRepeat', 'advanced', seed);
      if (q.response.type !== 'numeric') throw new Error('numeric');
      const example: Rational = q.response.example;
      expect(eq(example, rat(example.n, example.d))).toBe(true);
      expect(Number.isInteger(example.n) && Number.isInteger(example.d)).toBe(true);
    }
  });
});
