import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { parseRational, toNumber } from '../rational';
import { evaluate, isUndefined, parseExpr, type Node } from '../exprTree';
import { MULTIPLICATION_FAMILIES, FLUENCY_FAMILIES as MUL_FLUENCY, buildMultiplicationQuestion, generateMultiplicationQuestions } from '../units/multiplicationQuestions';
import { DIVISION_FAMILIES, FLUENCY_FAMILIES as DIV_FLUENCY, buildDivisionQuestion, generateDivisionQuestions } from '../units/divisionQuestions';
import { FOUR_OPS_FAMILIES, FLUENCY_FAMILIES as OPS_FLUENCY, buildFourOpsQuestion, generateFourOpsQuestions } from '../units/fourOpsQuestions';
import { PRECEDENCE_FAMILIES, FLUENCY_FAMILIES as PREC_FLUENCY, buildPrecedenceQuestion, generatePrecedenceQuestions } from '../units/precedenceQuestions';
import { MUL_DIV_CHAPTERS, generateMulDivReviewQuestions, mulDivReviewPool } from '../units/mulDivReviewQuestions';
import { lookupCopy } from './copy';

// Property tests over thousands of generated questions: slow under a parallel full run.
vi.setConfig({ testTimeout: 180_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
type Generate = (input: { difficulty: Level; count: number; seed?: number; mode?: 'practice' | 'challenge' }) => { id: string; payload?: SignedQuestion; answer: string }[];

interface Unit {
  name: string;
  families: Record<Level, string[]>;
  fluency: string[];
  build: Build;
  generate: Generate;
  prefix: string;
}

const UNITS: Unit[] = [
  { name: 'multiplication', families: MULTIPLICATION_FAMILIES, fluency: MUL_FLUENCY, build: buildMultiplicationQuestion as Build, generate: generateMultiplicationQuestions as unknown as Generate, prefix: 'signedFoundation.multiplication' },
  { name: 'division', families: DIVISION_FAMILIES, fluency: DIV_FLUENCY, build: buildDivisionQuestion as Build, generate: generateDivisionQuestions as unknown as Generate, prefix: 'signedFoundation.division' },
  { name: 'fourOps', families: FOUR_OPS_FAMILIES, fluency: OPS_FLUENCY, build: buildFourOpsQuestion as Build, generate: generateFourOpsQuestions as unknown as Generate, prefix: 'signedFoundation.fourOps' },
  { name: 'precedence', families: PRECEDENCE_FAMILIES, fluency: PREC_FLUENCY, build: buildPrecedenceQuestion as Build, generate: generatePrecedenceQuestions as unknown as Generate, prefix: 'signedFoundation.precedence' },
];

const SEEDS = 120;
const make = (unit: Unit, family: string, difficulty: Level, seed: number) =>
  unit.build({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

/** An independent floating-point evaluation of a tree (no shared code with exprTree.evaluate). */
function floatValue(node: Node): number {
  switch (node.kind) {
    case 'num':
      return node.value.n / node.value.d;
    case 'group':
      return floatValue(node.arg);
    case 'neg':
      return -floatValue(node.arg);
    case 'abs':
      return Math.abs(floatValue(node.arg));
    case 'frac':
      return floatValue(node.num) / floatValue(node.den);
    case 'bin': {
      const a = floatValue(node.left);
      const b = floatValue(node.right);
      return node.op === '+' ? a + b : node.op === '-' ? a - b : node.op === '×' ? a * b : a / b;
    }
    default:
      return NaN;
  }
}

describe.each(UNITS)('$name unit', (unit) => {
  it('lists families for every tier and a fluency subset of direct families', () => {
    for (const level of LEVELS) expect(unit.families[level].length).toBeGreaterThanOrEqual(4);
    const all = new Set(LEVELS.flatMap((level) => unit.families[level]));
    for (const family of unit.fluency) expect(all.has(family), family).toBe(true);
  });

  for (const level of LEVELS) {
    it(`${level}: every family is deterministic, sound, canonically gradable and its traps are wrong with the right message`, () => {
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < SEEDS; seed += 1) {
          const q = make(unit, family, level, seed);
          const again = make(unit, family, level, seed);
          expect(JSON.stringify(again), `${family}#${seed} determinism`).toBe(JSON.stringify(q));
          assertQuestionIsSound(q);
          expect(q.family).toBe(family);
          expect(gradeAnswer(q, canonicalAnswer(q)), `${family}#${seed} canonical`).toBe(true);
          for (const trap of q.traps ?? []) {
            expect(gradeAnswer(q, trap.answer), `${family}#${seed} trap ${trap.answer}`).toBe(false);
            expect(findMisconception(q, trap.answer)?.key, `${family}#${seed} trap ${trap.answer}`).toBe(trap.messageKey);
          }
        }
      }
    });

    it(`${level}: every question has Hebrew and English copy with all its placeholders`, () => {
      const problems = new Set<string>();
      const check = (key: string | undefined, values: Record<string, unknown> | undefined) => {
        if (!key) return;
        for (const language of ['en', 'he'] as const) {
          const text = lookupCopy(language, key);
          if (!text) problems.add(`${language}:${key}`);
          else for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) if (!values || !(name in values)) problems.add(`${language}:${key}:{{${name}}}`);
        }
      };
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < 40; seed += 1) {
          const q = make(unit, family, level, seed);
          check(q.promptKey, q.promptValues);
          check(q.explanationKey, q.explanationValues);
          for (const trap of q.traps ?? []) check(trap.messageKey, trap.values);
          for (const option of (q.response as { options?: { labelKey?: string }[] }).options ?? []) check(option.labelKey, {});
        }
      }
      expect([...problems]).toEqual([]);
    });

    it(`${level}: a session has the requested length, is repeatable and uses several families`, () => {
      for (const count of [5, 10, 20]) {
        const a = unit.generate({ difficulty: level, count, seed: 11 });
        const b = unit.generate({ difficulty: level, count, seed: 11 });
        expect(a).toHaveLength(count);
        expect(a.map((entry) => entry.answer)).toEqual(b.map((entry) => entry.answer));
        expect(new Set(a.map((entry) => entry.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 4));
      }
    });
  }

  it('fluency sessions only draw direct-answer families (numbers or choices)', () => {
    for (const level of LEVELS) {
      for (const entry of unit.generate({ difficulty: level, count: 20, seed: 3, mode: 'challenge' })) {
        expect(unit.fluency).toContain(entry.payload!.family);
        expect(['numeric', 'choice', 'solve']).toContain(entry.payload!.response.type);
      }
    }
  });

  it('numeric answers re-derive from the displayed expression (independent parse and evaluation)', () => {
    let checked = 0;
    for (const level of LEVELS) {
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < 40; seed += 1) {
          const q = make(unit, family, level, seed);
          if (q.response.type !== 'numeric' || !q.expression || /[□|\n=<>/]/.test(q.expression) || /[a-z]/.test(q.expression) || family === 'nextStepValue') continue;
          const parsed = parseExpr(q.expression);
          if (!parsed.ok) continue;
          const value = evaluate(parsed.node);
          const expected = parseRational(q.answerText);
          if (isUndefined(value) || !expected) continue;
          expect(toNumber(value), `${family}#${seed} ${q.expression}`).toBeCloseTo(toNumber(expected), 9);
          checked += 1;
        }
      }
    }
    // The precedence unit answers through trees (checked below); the others must have re-derivable questions.
    if (unit.name !== 'precedence') expect(checked).toBeGreaterThan(20);
  });

  it('tree questions agree with an independent float evaluation', () => {
    let trees = 0;
    for (const level of LEVELS) {
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          if (q.response.type !== 'solve') continue;
          trees += 1;
          const answer = canonicalAnswer(q);
          const float = floatValue(q.response.tree);
          if (answer === 'undefined') expect(Number.isFinite(float) && !Number.isNaN(float) ? 'finite' : 'undefined', `${family}#${seed}`).toBe('undefined');
          else expect(float, `${family}#${seed}`).toBeCloseTo(toNumber(parseRational(answer)!), 6);
        }
      }
    }
    if (unit.name === 'precedence') expect(trees).toBeGreaterThan(50);
  });
});

describe('families the spec names', () => {
  const has = (unit: Unit, family: string) => LEVELS.some((level) => unit.families[level].includes(family));
  it.each([
    ['multiplication', ['signOnly', 'patternAcrossZero', 'zeroAndOne', 'minusRole', 'contextRate', 'magnitudeFactor', 'missingFactor', 'zeroProductCases', 'parityCount', 'compareProducts', 'efficientGrouping', 'validRewrite', 'openProduct', 'inferSignFacts', 'counterexample', 'errorDiagnosis']],
    ['division', ['divSign', 'factFamily', 'zeroUndefined', 'reciprocalOf', 'reciprocalVsOpposite', 'noReciprocal', 'divAsMultiplication', 'zeroCases', 'divChain', 'notCommutativeAssociative', 'magnitudeDivisor', 'openQuotient', 'divChainError']],
    ['fourOps', ['opSingle', 'opSign', 'opMatch', 'minusWhich', 'missingOperand', 'compareNoCalc', 'undefinedWhich', 'claimVerdict', 'counterexample']],
    ['precedence', ['nextOp', 'equalPrecedence', 'stepSolve', 'independentGroups', 'fractionBar', 'nestedGroups', 'insertParens', 'matchEquivalent', 'zeroVsUndefined', 'undefinedIntermediate', 'errorFirstStep', 'construct']],
  ])('%s offers its required families', (name, families) => {
    const unit = UNITS.find((candidate) => candidate.name === name)!;
    for (const family of families as string[]) expect(has(unit, family), family).toBe(true);
  });
});

describe('mixed review (multiplication, division, four operations, order of operations)', () => {
  it('draws from all four chapters, deterministically, and every question is gradable', () => {
    for (const level of LEVELS) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const a = generateMulDivReviewQuestions({ difficulty: level, count: 20, seed });
        const b = generateMulDivReviewQuestions({ difficulty: level, count: 20, seed });
        expect(a.map((q) => q.answer)).toEqual(b.map((q) => q.answer));
        expect(new Set(a.map((q) => q.id.split('-')[3]))).toEqual(new Set(MUL_DIV_CHAPTERS));
        for (const q of a) expect(q.grade?.(canonicalAnswer(q.payload as SignedQuestion))).toBe(true);
      }
    }
  });
  it('has families for every chapter in practice and fluency', () => {
    for (const level of LEVELS) for (const mode of ['practice', 'challenge'] as const) for (const chapter of MUL_DIV_CHAPTERS) expect(mulDivReviewPool(level, mode)[chapter].length).toBeGreaterThan(0);
  });
});
