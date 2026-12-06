import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { canonicalAnswer } from '../answers';
import { abs, add, cmp, eq, neg, parseRational, rat, sign, sub, type Rational } from '../rational';
import { bankSolutions, gradeAnswer, puzzleSolutionKind, type SignedQuestion } from '../question';
import { parseAbbreviated, sumOf } from '../expression';
import { assertQuestionIsSound, createSeededRandom, toTrainingQuestion } from '../generatorKit';
import {
  CLAIM_TEMPLATES,
  PUZZLE_FAMILIES,
  PUZZLE_FLUENCY_FAMILIES,
  buildPuzzleQuestion,
  claimVerdict,
} from '../units/notationPuzzleQuestions';
import { missingCopy } from './copy';
import { SignedQuestionView } from '../../components/signedNumbers/SignedQuestionView';
import { renderWithProviders } from '../../test/testUtils';
import { answerCorrectly } from '../../test/signedDriver';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 120_000 });

const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
type Level = (typeof LEVELS)[number];
const SEEDS = 200;

const build = (difficulty: Level, family: string, seed: number): SignedQuestion =>
  buildPuzzleQuestion({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `q-${difficulty}-${family}-${seed}` });

const cache = new Map<string, SignedQuestion[]>();
function questions(difficulty: Level, family: string): SignedQuestion[] {
  const key = `${difficulty}/${family}`;
  if (!cache.has(key)) cache.set(key, Array.from({ length: SEEDS }, (_, seed) => build(difficulty, family, seed)));
  return cache.get(key)!;
}
const allFamilies = [...new Set(LEVELS.flatMap((level) => PUZZLE_FAMILIES[level]))];
const everyQuestion = (family: string): SignedQuestion[] => LEVELS.filter((level) => PUZZLE_FAMILIES[level].includes(family)).flatMap((level) => questions(level, family));

// --- an independent evaluator for the maths strings the questions show -----------------------------

/** Evaluates `-3+(-5)-2`, `1/2-(-1/4)` ... with exact rationals. Throws on anything else. */
function evalText(input: string): Rational {
  const text = input.replace(/\s+/g, '');
  let at = 0;
  const peek = (): string => text[at] ?? '';
  const expr = (): Rational => {
    let total = term();
    while (peek() === '+' || peek() === '-') {
      const op = text[at++];
      const next = term();
      total = op === '+' ? add(total, next) : sub(total, next);
    }
    return total;
  };
  const term = (): Rational => {
    if (peek() === '+') {
      at += 1;
      return term();
    }
    if (peek() === '-') {
      at += 1;
      return neg(term());
    }
    if (peek() === '(') {
      at += 1;
      const inner = expr();
      if (text[at++] !== ')') throw new Error(`expected ) in ${input}`);
      return inner;
    }
    const match = /^\d+(\.\d+)?(\/\d+)?/.exec(text.slice(at));
    if (!match) throw new Error(`cannot evaluate ${input} at ${at}`);
    at += match[0].length;
    const value = parseRational(match[0]);
    if (!value) throw new Error(`bad number ${match[0]}`);
    return value;
  };
  const result = expr();
  if (at !== text.length) throw new Error(`trailing text in ${input}`);
  return result;
}

const num = (text: string): Rational => {
  const value = parseRational(text.trim());
  if (!value) throw new Error(`cannot parse "${text}"`);
  return value;
};
const cellValues = (q: SignedQuestion): Record<string, Rational> => {
  if (q.response.type !== 'cells') throw new Error('not cells');
  const solved = puzzleSolutionKind(q.response);
  if (solved.kind !== 'unique') throw new Error('not unique');
  const out: Record<string, Rational> = { ...solved.values };
  for (const cell of q.response.cells) if (cell.given !== undefined) out[cell.id] = cell.given;
  return out;
};
const halves = Array.from({ length: 33 }, (_, i) => rat(i - 16, 2));
const relationHolds = (left: Rational, rel: string, right: Rational): boolean => {
  const c = cmp(left, right);
  return rel === '=' ? c === 0 : rel === '<' ? c < 0 : rel === '>' ? c > 0 : rel === '≤' ? c <= 0 : c >= 0;
};

// --- structure ------------------------------------------------------------------------------------

describe('puzzle families: structure', () => {
  it('every tier lists families that exist, and the fluency families are quick numeric/choice ones', () => {
    for (const level of LEVELS) {
      expect(PUZZLE_FAMILIES[level].length).toBeGreaterThan(5);
      expect(new Set(PUZZLE_FAMILIES[level]).size).toBe(PUZZLE_FAMILIES[level].length);
    }
    for (const family of PUZZLE_FLUENCY_FAMILIES) {
      for (const level of LEVELS) {
        for (let seed = 0; seed < 50; seed += 1) {
          expect(['choice', 'numeric']).toContain(build(level, family, seed).response.type);
        }
      }
    }
  });

  it('is deterministic per seed and varies across seeds', () => {
    for (const level of LEVELS) {
      for (const family of PUZZLE_FAMILIES[level]) {
        expect(build(level, family, 5)).toEqual(build(level, family, 5));
        const texts = new Set(Array.from({ length: 30 }, (_, seed) => JSON.stringify(build(level, family, seed))));
        expect(texts.size, `${level}/${family}`).toBeGreaterThan(3);
      }
    }
  });

  it('uses many response types, not only choice', () => {
    const kinds = new Set(allFamilies.flatMap((family) => everyQuestion(family).map((q) => q.response.type)));
    for (const kind of ['choice', 'numeric', 'set', 'signs', 'expression', 'cells', 'bank']) expect(kinds.has(kind as never), kind).toBe(true);
  });
});

// --- soundness over many seeds -----------------------------------------------------------------------

describe.each(LEVELS)('%s puzzle questions', (level) => {
  it.each(PUZZLE_FAMILIES[level])('%s: sound, correct answers graded right, traps graded wrong, copy present', (family) => {
    const list = questions(level, family);
    expect(list).toHaveLength(SEEDS);
    for (const q of list) {
      expect(() => assertQuestionIsSound(q), q.id).not.toThrow();
      expect(q.unit).toBe('notation');
      expect(q.family).toBe(family);
      expect(q.difficulty).toBe(level);
      expect(gradeAnswer(q, canonicalAnswer(q)), q.id).toBe(true);
      for (const trap of q.traps ?? []) expect(gradeAnswer(q, trap.answer), `${q.id} trap ${trap.answer}`).toBe(false);
      if (q.response.type === 'choice') {
        const ids = q.response.options.map((o) => o.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(q.response.options.length).toBeGreaterThanOrEqual(2);
      }
      const keys = [
        q.promptKey,
        q.explanationKey,
        ...(q.traps ?? []).map((trap) => trap.messageKey),
        ...(q.response.type === 'choice' ? q.response.options.map((o) => o.labelKey).filter((k): k is string => !!k) : []),
      ];
      expect(missingCopy(keys), q.id).toEqual([]);
      expect(q.promptKey.startsWith('signedFoundation.notation.prompt.')).toBe(true);
    }
  });
});

describe('fluency families work at every tier', () => {
  it.each(PUZZLE_FLUENCY_FAMILIES)('%s', (family) => {
    for (const level of LEVELS) {
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const q = build(level, family, seed);
        expect(() => assertQuestionIsSound(q)).not.toThrow();
        expect(gradeAnswer(q, canonicalAnswer(q))).toBe(true);
      }
    }
  });
});

// --- family 5: fill in, solution sets, signs --------------------------------------------------------------

describe('fill missing number / sign / comparison', () => {
  it('fillNumber: the stated number satisfies the equation and no other number does', () => {
    for (const q of everyQuestion('fillNumber')) {
      const [lhs, rhs] = q.expression!.split('=');
      const x = (q.response as Extract<SignedQuestion['response'], { type: 'numeric' }>).example;
      const check = (value: Rational): boolean => eq(evalText(lhs.replace('□', `(${value.n < 0 ? '-' : ''}${abs(value).n}/${abs(value).d})`)), evalText(rhs));
      expect(check(x), q.id).toBe(true);
      expect(check(add(x, rat(1, 4))), q.id).toBe(false);
      expect(check(neg(x)) && sign(x) !== 0, q.id).toBe(false);
      expect(gradeAnswer(q, '9999')).toBe(false);
    }
    const styles = new Set(questions('intermediate', 'fillNumber').map((q) => (q.response as { style: string }).style));
    expect(styles.has('decimal') || styles.has('fraction')).toBe(true);
    expect(questions('basic', 'fillNumber').some((q) => (q.response as { example: Rational }).example.n < 0)).toBe(true);
  });

  it('fillOpSign: exactly the stated sign makes the equation true', () => {
    const variants = new Set<string>();
    for (const q of everyQuestion('fillOpSign')) {
      variants.add(q.promptKey);
      const [lhs, rhs] = q.expression!.replace(/\s+/g, '').split('=');
      const holdsWith = (sgn: '+' | '-'): boolean => {
        const filled = lhs.includes('(□') ? lhs.replace('(□', `(${sgn}`) : lhs.replace('□', sgn);
        return eq(evalText(filled), evalText(rhs));
      };
      const right = (q.response as { correctIds: string[] }).correctIds[0] as '+' | '-';
      expect(holdsWith(right), q.id).toBe(true);
      expect(holdsWith(right === '+' ? '-' : '+'), q.id).toBe(false);
    }
    expect(variants.size).toBe(2);
  });

  it('fillCompare and claimCompare: the symbol matches the exact comparison (including equal sides)', () => {
    for (const family of ['fillCompare', 'claimCompare']) {
      const symbols = new Set<string>();
      for (const q of everyQuestion(family)) {
        const [left, right] = q.expression!.split('□');
        expect(left.trim(), q.id).not.toBe(right.trim());
        const c = cmp(evalText(left), evalText(right));
        const symbol = c < 0 ? '<' : c > 0 ? '>' : '=';
        expect((q.response as { correctIds: string[] }).correctIds[0], q.id).toBe(symbol);
        symbols.add(symbol);
      }
      expect(symbols.has('<') && symbols.has('>'), family).toBe(true);
    }
    expect(everyQuestion('fillCompare').some((q) => q.answerText === '=')).toBe(true);
    // Subtracting a larger number gives a smaller result: the naive trap exists for those.
    expect(everyQuestion('claimCompare').some((q) => (q.traps ?? []).length > 0)).toBe(true);
  });
});

function conditionHolds(text: string, n: Rational): boolean {
  const withN = (s: string): Rational => {
    const bars = s.replace(/\|n\|/g, `(${abs(n).n}/${abs(n).d})`);
    return evalText(bars.replace(/n/g, `(${n.n < 0 ? '-' : ''}${abs(n).n}/${abs(n).d})`));
  };
  const match = /^(.*?)\s*(≤|≥|=|<|>)\s*(.*)$/.exec(text.trim());
  if (!match) throw new Error(`cannot parse condition ${text}`);
  return relationHolds(withN(match[1]), match[2], withN(match[3]));
}

const bruteSolutions = (q: SignedQuestion): Rational[] => {
  const { lo, hi } = q.promptValues as { lo: string; hi: string };
  const texts = q.promptValues!.condition !== undefined ? [String(q.promptValues!.condition)] : [String(q.promptValues!.first), String(q.promptValues!.second)];
  const out: Rational[] = [];
  for (let i = Number(lo); i <= Number(hi); i += 1) if (texts.every((text) => conditionHolds(text, rat(i)))) out.push(rat(i));
  return out;
};

describe('solution sets over a finite domain', () => {
  it('fillSet: the solution set equals brute-force enumeration; none, one and many all occur', () => {
    const kinds = new Set<string>();
    let withBoundaryTrap = 0;
    for (const q of everyQuestion('fillSet')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'set' }>;
      const brute = bruteSolutions(q);
      expect(brute.length, q.id).toBe(spec.solutions.length);
      brute.forEach((value) => expect(spec.solutions.some((s) => eq(s, value))).toBe(true));
      kinds.add(brute.length === 0 ? 'none' : brute.length === 1 ? 'one' : 'many');
      if ((q.traps ?? []).length > 0) withBoundaryTrap += 1;
      expect(q.explanationKey).toContain(brute.length === 0 ? 'none' : brute.length === 1 ? 'one' : 'many');
      expect(brute.length).toBeLessThanOrEqual(6);
    }
    expect([...kinds].sort()).toEqual(['many', 'none', 'one']);
    expect(withBoundaryTrap).toBeGreaterThan(5);
    expect(questions('advanced', 'fillSet').some((q) => q.promptKey.endsWith('both'))).toBe(true);
    expect(questions('advanced', 'fillSet').some((q) => q.expression!.includes('|n|'))).toBe(true);
    expect(questions('intermediate', 'fillSet').some((q) => /[<>≤≥]/.test(q.expression!))).toBe(true);
  });

  it('fillCount: none / exactly one / more than one agrees with enumeration', () => {
    const kinds = new Set<string>();
    for (const q of questions('advanced', 'fillCount')) {
      const brute = bruteSolutions(q);
      const kind = brute.length === 0 ? 'none' : brute.length === 1 ? 'one' : 'many';
      expect((q.response as { correctIds: string[] }).correctIds).toEqual([kind]);
      kinds.add(kind);
    }
    expect([...kinds].sort()).toEqual(['many', 'none', 'one']);
    // Conditions that hold for every number (identities) or for none (contradictions) are included.
    expect(questions('advanced', 'fillCount').some((q) => /n-n|n\+3 = (3\+n|n\+5)/.test(q.expression!))).toBe(true);
  });
});

describe('choose signs to reach a target', () => {
  it('signsTarget: solvable, and every graded-correct choice of signs really sums to the target', () => {
    for (const level of ['intermediate', 'advanced'] as const) {
      for (const q of questions(level, 'signsTarget')) {
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'signs' }>;
        const target = spec.targetSum!;
        const n = spec.slots.length;
        let correct = 0;
        for (let mask = 0; mask < 1 << n; mask += 1) {
          const signs = spec.slots.map((_s, at) => (mask & (1 << at) ? '-' : '+'));
          const total = sumOf(spec.slots.map((slot, at) => (signs[at] === '-' ? neg(slot.magnitude) : slot.magnitude)));
          const graded = gradeAnswer(q, signs.join(''));
          expect(graded, q.id).toBe(eq(total, target));
          if (graded) correct += 1;
        }
        expect(correct, q.id).toBeGreaterThanOrEqual(1);
        expect(n).toBe(level === 'advanced' ? n : 3);
        expect(n).toBeGreaterThanOrEqual(3);
      }
    }
    expect(questions('advanced', 'signsTarget').some((q) => (q.response as { slots: unknown[] }).slots.length >= 5)).toBe(true);
    expect(questions('intermediate', 'signsTarget').some((q) => (q.response as { style: string }).style === 'decimal')).toBe(true);
  });

  it('signsPossible: yes/no is decided by trying all sign choices; impossible tasks occur and offer the answer "no"', () => {
    const verdicts = new Set<string>();
    for (const q of questions('advanced', 'signsPossible')) {
      const numbers = String(q.promptValues!.numbers).split(',').map(num);
      const target = num(String(q.promptValues!.target));
      let reachable = false;
      for (let mask = 0; mask < 1 << numbers.length; mask += 1) {
        const total = sumOf(numbers.map((m, at) => (mask & (1 << at) ? neg(m) : m)));
        if (eq(total, target)) reachable = true;
      }
      expect((q.response as { correctIds: string[] }).correctIds, q.id).toEqual([reachable ? 'yes' : 'no']);
      expect((q.response as { options: { id: string }[] }).options.map((o) => o.id).sort()).toEqual(['no', 'yes']);
      verdicts.add(reachable ? 'yes' : 'no');
    }
    expect([...verdicts].sort()).toEqual(['no', 'yes']);
  });
});

// --- family 6: puzzles --------------------------------------------------------------------------------------

describe('grids, pyramids and paths', () => {
  it('every puzzle has exactly one solution and states its rule in the prompt', () => {
    for (const family of ['gridMini', 'pyramid', 'pathForward', 'pathReverse']) {
      for (const q of everyQuestion(family)) {
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'cells' }>;
        expect(puzzleSolutionKind(spec).kind, q.id).toBe('unique');
        expect(q.promptKey, q.id).toMatch(/prompt\.(gridMini|pyramid|pathForward|pathReverse)$/);
        expect(spec.cells.some((cell) => cell.given === undefined)).toBe(true);
        expect(spec.cells.some((cell) => cell.given !== undefined)).toBe(true);
      }
    }
  });

  it('grid: the solved layout satisfies every row and column sum shown in the margins', () => {
    for (const q of everyQuestion('gridMini')) {
      const v = cellValues(q);
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'cells' }>;
      const sums = (item: { text: string } | { cell: string }): Rational => num(('text' in item ? item.text : '').replace('=', ''));
      const rowSum = (r: number): Rational => sums(spec.rows[r][2]);
      expect(eq(add(v.g00, v.g01), rowSum(0)), q.id).toBe(true);
      expect(eq(add(v.g10, v.g11), rowSum(1)), q.id).toBe(true);
      expect(eq(add(v.g00, v.g10), sums(spec.rows[2][0])), q.id).toBe(true);
      expect(eq(add(v.g01, v.g11), sums(spec.rows[2][1])), q.id).toBe(true);
    }
  });

  it('pyramid: every brick is the sum of the two below it; values include negatives', () => {
    let negatives = 0;
    for (const level of ['intermediate', 'advanced'] as const) {
      for (const q of questions(level, 'pyramid')) {
        const v = cellValues(q);
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'cells' }>;
        expect(spec.rows.length).toBe(level === 'advanced' ? 4 : 3);
        spec.rows.forEach((row, r) => {
          if (r === spec.rows.length - 1) return;
          row.forEach((item, c) => {
            const below = spec.rows[r + 1];
            const parent = v[(item as { cell: string }).cell];
            expect(eq(parent, add(v[(below[c] as { cell: string }).cell], v[(below[c + 1] as { cell: string }).cell])), q.id).toBe(true);
          });
        });
        if (Object.values(v).some((value) => value.n < 0)) negatives += 1;
      }
    }
    expect(negatives).toBeGreaterThan(100);
  });

  it('paths: following the arrows from the start gives the end; reverse paths give only the end', () => {
    for (const family of ['pathForward', 'pathReverse']) {
      for (const q of everyQuestion(family)) {
        const v = cellValues(q);
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'cells' }>;
        const cellIds = spec.rows.filter((row) => 'cell' in row[0]).map((row) => (row[0] as { cell: string }).cell);
        const ops = spec.rows.filter((row) => 'text' in row[0]).map((row) => (row[0] as { text: string }).text.replace('↓', '').trim());
        let running = v[cellIds[0]];
        ops.forEach((op, i) => {
          running = add(running, evalText(`0${op}`));
          expect(eq(running, v[cellIds[i + 1]]), `${q.id} step ${i}`).toBe(true);
        });
        const given = spec.cells.filter((cell) => cell.given !== undefined).map((cell) => cell.id);
        expect(given).toEqual([family === 'pathForward' ? cellIds[0] : cellIds[cellIds.length - 1]]);
      }
    }
    expect(questions('intermediate', 'pathReverse').some((q) => JSON.stringify(q.response).includes('(-'))).toBe(true);
  });
});

// --- family 7: banks ---------------------------------------------------------------------------------------------

describe('number banks', () => {
  it('every legal selection is accepted, everything else is rejected', () => {
    for (const family of ['bankEasy', 'bankMulti', 'bankZero']) {
      for (const q of everyQuestion(family)) {
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'bank' }>;
        const n = spec.tiles.length;
        const legal: string[][] = [];
        for (let mask = 1; mask < 1 << n; mask += 1) {
          const chosen = spec.tiles.filter((_t, at) => mask & (1 << at));
          const total = sumOf(chosen.map((tile) => tile.value));
          const ok = eq(total, spec.target) && (spec.count === undefined || chosen.length === spec.count);
          expect(gradeAnswer(q, chosen.map((tile) => tile.id).join(',')), q.id).toBe(ok);
          if (ok) legal.push(chosen.map((tile) => tile.id));
        }
        expect(legal.length, q.id).toBe(bankSolutions(spec).length);
        expect(legal.length).toBeGreaterThanOrEqual(1);
        expect(gradeAnswer(q, `${spec.tiles[0].id},${spec.tiles[0].id}`)).toBe(false);
        // the reuse rule: a tile twice is never accepted, and a required count is stated in the prompt values.
        if (spec.count !== undefined) expect(q.promptValues!.count).toBe(spec.count);
        expect(spec.tiles.some((tile) => tile.value.n === 0)).toBe(false);
      }
    }
  });

  it('bankMulti has several legal solutions; bankZero has target 0 and a required count; negatives present', () => {
    for (const q of questions('intermediate', 'bankMulti')) {
      expect(bankSolutions(q.response as Extract<SignedQuestion['response'], { type: 'bank' }>).length).toBeGreaterThanOrEqual(2);
    }
    for (const q of questions('advanced', 'bankZero')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'bank' }>;
      expect(spec.target.n).toBe(0);
      expect(spec.count).toBe(3);
      expect(spec.tiles.some((tile) => tile.value.n < 0)).toBe(true);
    }
    const styles = new Set(questions('intermediate', 'bankMulti').map((q) => (q.response as { style: string }).style));
    expect(styles.size).toBeGreaterThan(1);
    expect(questions('intermediate', 'bankMulti').some((q) => (q.response as { count?: number }).count === undefined)).toBe(true);
    expect(questions('intermediate', 'bankMulti').some((q) => (q.response as { count?: number }).count === 3)).toBe(true);
  });
});

// --- family 8: claims, counterexamples, errors, ordering ------------------------------------------------------------------

function parseFacts(text: string): ((a: Rational, b: Rational) => boolean)[] {
  return text.split(',').map((raw) => {
    const match = /^(\|?)([ab])\|?(<|>|=)(\|?)([ab0])\|?$/.exec(raw.trim());
    if (!match) throw new Error(`cannot parse fact ${raw}`);
    const [, leftBar, leftVar, rel, rightBar, rightVar] = match;
    return (a, b) => {
      const pick = (variable: string): Rational => (variable === 'a' ? a : variable === 'b' ? b : rat(0));
      const left = leftBar ? abs(pick(leftVar)) : pick(leftVar);
      const right = rightBar ? abs(pick(rightVar)) : pick(rightVar);
      return relationHolds(left, rel, right);
    };
  });
}
function parseClaim(text: string): (a: Rational, b: Rational) => boolean {
  const match = /^a([+-])b(<|>|=)0$/.exec(text);
  if (!match) throw new Error(`cannot parse claim ${text}`);
  return (a, b) => relationHolds(match[1] === '+' ? add(a, b) : sub(a, b), match[2], rat(0));
}

describe('claims and counterexamples', () => {
  it('claimAlways: the verdict equals brute-force enumeration over integers and halves; all three verdicts occur', () => {
    const verdicts = new Set<string>();
    for (const q of questions('advanced', 'claimAlways')) {
      const facts = parseFacts(String(q.promptValues!.facts));
      const claim = parseClaim(String(q.promptValues!.claim));
      let holds = 0;
      let fails = 0;
      for (const a of halves) for (const b of halves) {
        if (!facts.every((f) => f(a, b))) continue;
        if (claim(a, b)) holds += 1;
        else fails += 1;
      }
      expect(holds + fails, q.id).toBeGreaterThan(0);
      const verdict = holds === 0 ? 'never' : fails === 0 ? 'always' : 'sometimes';
      expect((q.response as { correctIds: string[] }).correctIds, q.id).toEqual([verdict]);
      verdicts.add(verdict);
    }
    expect([...verdicts].sort()).toEqual(['always', 'never', 'sometimes']);
    for (const template of CLAIM_TEMPLATES) expect(['always', 'sometimes', 'never']).toContain(claimVerdict(template));
  });

  it('claimCounter: exactly one option is a counterexample; the others fit the facts and the claim', () => {
    for (const q of questions('advanced', 'claimCounter')) {
      const facts = parseFacts(String(q.promptValues!.facts));
      const claim = parseClaim(String(q.promptValues!.claim));
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      let counters = 0;
      for (const option of spec.options) {
        const [a, b] = option.label!.split(',').map((part) => num(part.split('=')[1]));
        expect(facts.every((f) => f(a, b)), `${q.id} ${option.label} satisfies the facts`).toBe(true);
        const isCounter = !claim(a, b);
        if (isCounter) counters += 1;
        expect(spec.correctIds.includes(option.id)).toBe(isCounter);
      }
      expect(counters).toBe(1);
      expect(spec.options).toHaveLength(4);
    }
  });

  it('claimSignError: the line is really wrong, and the right explanation matches the operation and bracket sign', () => {
    const kinds = new Set<string>();
    for (const q of questions('advanced', 'claimSignError')) {
      const [left, right] = q.expression!.split('=').map((s) => s.trim());
      expect(eq(evalText(left), evalText(right)), q.id).toBe(false);
      const match = /^\d+([+-])\((-|\+)?\d+\)$/.exec(left.replace(/\s+/g, ''));
      expect(match, left).not.toBeNull();
      const op = match![1];
      const inner = match![2] ?? '+';
      const expected = op === '-' && inner === '-' ? 'keptMinus' : op === '+' && inner === '-' ? 'droppedInner' : op === '-' ? 'subtractPositive' : 'plusPositive';
      expect((q.response as { correctIds: string[] }).correctIds).toEqual([expected]);
      expect((q.response as { options: { id: string }[] }).options.map((o) => o.id)).toContain('noError');
      expect((q.response as { correctIds: string[] }).correctIds[0]).not.toBe('noError');
      kinds.add(expected);
    }
    expect(kinds.size).toBe(4);
  });

  it('claimOrder: sign of the expression decided by enumerating all numbers that fit the order; "cannot determine" occurs', () => {
    const answers = new Set<string>();
    for (const q of questions('advanced', 'claimOrder')) {
      const chain = q.expression!.split('<');
      const expression = String(q.promptValues!.expression);
      const [x, op, y] = [expression[0], expression[1], expression[2]];
      const outcomes = new Set<string>();
      const value = (name: string, env: Record<string, Rational>): Rational => (name === '0' ? rat(0) : env[name]);
      for (const a of halves) {
        for (const b of halves) {
          for (const c of halves) {
            const env = { A: a, B: b, C: c };
            if (!chain.every((name, i) => i === 0 || cmp(value(chain[i - 1], env), value(name, env)) < 0)) continue;
            const r = op === '+' ? add(env[x as 'A'], env[y as 'A']) : sub(env[x as 'A'], env[y as 'A']);
            outcomes.add(sign(r) > 0 ? 'positive' : sign(r) < 0 ? 'negative' : 'zero');
          }
        }
      }
      const expected = outcomes.size === 1 ? [...outcomes][0] : 'cannot';
      expect((q.response as { correctIds: string[] }).correctIds, q.id).toEqual([expected]);
      answers.add(expected === 'cannot' ? 'cannot' : 'determined');
      // The picture respects the stated order and hides the tick numbers.
      expect(q.line!.showTicks).toBe(false);
      const at = Object.fromEntries(q.line!.points!.map((p) => [p.id, p.value]));
      expect(chain.every((name, i) => i === 0 || cmp(value(chain[i - 1], at), value(name, at)) < 0)).toBe(true);
      expect((q.response as { options: { id: string }[] }).options.map((o) => o.id)).toContain('cannot');
    }
    expect([...answers].sort()).toEqual(['cannot', 'determined']);
  });
});

// --- family 9: real-life stories -------------------------------------------------------------------------------------

const changesOf = (q: SignedQuestion): Rational[] => String(q.promptValues!.changes).split(',').map(num);

describe('real-life tables and word problems', () => {
  it('storyExpr: the right option matches the story (context and gains/losses from the prompt key), distractors differ', () => {
    const combos = new Set<string>();
    const contexts = new Set<string>();
    for (const q of questions('basic', 'storyExpr')) {
      const [, , combo] = [0, 0, q.promptKey.split('.').pop()!];
      const context = q.promptKey.split('.').slice(-2)[0];
      contexts.add(context);
      combos.add(combo);
      const start = num(String(q.promptValues!.start));
      const first = num(String(q.promptValues!.first));
      const second = num(String(q.promptValues!.second));
      const expected = [start, combo[0] === 'g' ? first : neg(first), combo[1] === 'g' ? second : neg(second)];
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const parse = (text: string): Rational[] => {
        const parsed = parseAbbreviated(text);
        if (!parsed.ok) throw new Error(text);
        return parsed.terms;
      };
      const right = parse(spec.correctIds[0]);
      expect(right.every((value, i) => eq(value, expected[i])), q.id).toBe(true);
      for (const option of spec.options) {
        if (option.id === spec.correctIds[0]) continue;
        expect(parse(option.id).every((value, i) => eq(value, expected[i])), q.id).toBe(false);
      }
      expect(first.n).toBeGreaterThan(0);
    }
    expect(combos.size).toBe(4);
    expect(contexts.size).toBe(3);
  });

  it('storyResult / storyWrite / storyTable / storyStart agree with independent arithmetic', () => {
    for (const level of ['intermediate', 'basic'] as const) {
      for (const q of questions(level, 'storyResult')) {
        const start = num(String(q.promptValues!.start));
        const expected = sumOf([start, ...changesOf(q)]);
        expect(gradeAnswer(q, expected.d === 1 ? String(expected.n) : `${expected.n}/${expected.d}`), q.id).toBe(true);
        expect(gradeAnswer(q, String(sumOf([neg(start), ...changesOf(q)]).n / sumOf([neg(start), ...changesOf(q)]).d + 1000))).toBe(false);
      }
    }
    for (const q of questions('intermediate', 'storyWrite')) {
      const start = num(String(q.promptValues!.start));
      const terms = [start, ...changesOf(q)];
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'expression' }>;
      expect(spec.order).toBe('sequence');
      expect(spec.terms.every((value, i) => eq(value, terms[i]))).toBe(true);
      // a right total with the wrong terms is not accepted
      const wrong = [terms[0], ...terms.slice(1).reverse()].map((v) => (v.n < 0 ? String(v.n / v.d) : `+${v.n / v.d}`)).join('');
      if (!terms.slice(1).every((v, i) => eq(v, terms[terms.length - 1 - i]))) expect(gradeAnswer(q, wrong)).toBe(false);
    }
    for (const q of questions('intermediate', 'storyTable')) {
      let running = num(String(q.promptValues!.start));
      const totals: Rational[] = [];
      for (const change of changesOf(q)) {
        running = add(running, change);
        totals.push(running);
      }
      let best = 0;
      totals.forEach((value, i) => {
        if (cmp(value, totals[best]) < 0) best = i;
      });
      expect((q.response as { correctIds: string[] }).correctIds).toEqual([String(best + 1)]);
      expect(totals.filter((value) => eq(value, totals[best]))).toHaveLength(1);
    }
    expect(questions('intermediate', 'storyTable').some((q) => String(q.explanationValues!.value).startsWith('-'))).toBe(true);
    for (const q of questions('advanced', 'storyStart')) {
      const final = num(String(q.promptValues!.final));
      const start = sub(final, sumOf(changesOf(q)));
      expect(gradeAnswer(q, start.d === 1 ? String(start.n) : `${start.n}/${start.d}`), q.id).toBe(true);
      expect(eq(sumOf([start, ...changesOf(q)]), final)).toBe(true);
    }
  });

  it('stories use gains and losses, negatives, decimals and all three contexts', () => {
    const contexts = new Set(questions('intermediate', 'storyResult').map((q) => q.promptKey.split('.').pop()));
    expect(contexts.size).toBe(3);
    expect(questions('intermediate', 'storyResult').some((q) => (q.response as { style: string }).style === 'decimal')).toBe(true);
    expect(questions('intermediate', 'storyResult').some((q) => String(q.promptValues!.start).startsWith('-'))).toBe(true);
  });
});

// --- the real UI path for every family ------------------------------------------------------------------------------------

describe('every family can be answered correctly through SignedQuestionView', () => {
  afterEach(cleanup);
  it.each(allFamilies)('%s', (family) => {
    const level = LEVELS.find((candidate) => PUZZLE_FAMILIES[candidate].includes(family))!;
    for (const seed of [0, 1, 2]) {
      const q = build(level, family, seed);
      const submit = vi.fn();
      const { unmount } = renderWithProviders(
        createElement(SignedQuestionView, {
          question: toTrainingQuestion(q),
          phase: 'answering',
          lastAnswer: null,
          mode: 'practice',
          index: 0,
          total: 1,
          promptLabel: '',
          submit,
          advance: () => undefined,
        }),
      );
      answerCorrectly(q);
      expect(submit, `${family} seed ${seed}`).toHaveBeenCalledTimes(1);
      expect(gradeAnswer(q, submit.mock.calls[0][0] as string), `${family} seed ${seed}`).toBe(true);
      unmount();
    }
  });
});
