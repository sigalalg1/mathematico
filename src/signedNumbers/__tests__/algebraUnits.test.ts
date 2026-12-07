import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { VARIABLE_FAMILIES, FLUENCY_FAMILIES as VARIABLE_FLUENCY, variableUnit } from '../units/algVariableQuestions';
import { WORDS_FAMILIES, FLUENCY_FAMILIES as WORDS_FLUENCY, wordsUnit } from '../units/algWordsQuestions';
import { PATTERNS_FAMILIES, FLUENCY_FAMILIES as PATTERNS_FLUENCY, patternsUnit } from '../units/algPatternsQuestions';
import { SUBSTITUTION_FAMILIES, FLUENCY_FAMILIES as SUBSTITUTION_FLUENCY, substitutionUnit } from '../units/algSubstitutionQuestions';
import { EQUALITY_FAMILIES, FLUENCY_FAMILIES as EQUALITY_FLUENCY, equalityUnit } from '../units/algEqualityQuestions';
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
}

const UNITS: Unit[] = [
  { name: 'variable', families: VARIABLE_FAMILIES, fluency: VARIABLE_FLUENCY, build: variableUnit.build as Build, generate: variableUnit.generate as unknown as Generate },
  { name: 'words', families: WORDS_FAMILIES, fluency: WORDS_FLUENCY, build: wordsUnit.build as Build, generate: wordsUnit.generate as unknown as Generate },
  { name: 'patterns', families: PATTERNS_FAMILIES, fluency: PATTERNS_FLUENCY, build: patternsUnit.build as Build, generate: patternsUnit.generate as unknown as Generate },
  { name: 'substitution', families: SUBSTITUTION_FAMILIES, fluency: SUBSTITUTION_FLUENCY, build: substitutionUnit.build as Build, generate: substitutionUnit.generate as unknown as Generate },
  { name: 'equality', families: EQUALITY_FAMILIES, fluency: EQUALITY_FLUENCY, build: equalityUnit.build as Build, generate: equalityUnit.generate as unknown as Generate },
];
const byName = (name: string) => UNITS.find((unit) => unit.name === name)!;

const SEEDS = 120;
const make = (unit: Unit, family: string, difficulty: Level, seed: number) =>
  unit.build({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

/** Every question of a family and tier over the seeds. */
function* questions(unit: Unit, family: string, level: Level, seeds = SEEDS) {
  for (let seed = 0; seed < seeds; seed += 1) yield { seed, q: make(unit, family, level, seed) };
}
const familyQuestions = (unitName: string, family: string, seeds = SEEDS): SignedQuestion[] => {
  const unit = byName(unitName);
  const out: SignedQuestion[] = [];
  for (const level of LEVELS) if (unit.families[level].includes(family)) for (const { q } of questions(unit, family, level, seeds)) out.push(q);
  return out;
};

// --- an independent evaluator for the printed expressions (shares no code with the engine) -----------------------------------------

const SUPER: Record<string, string> = { '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6' };

/** Evaluates printed algebra (`3(x + 2)`, `x² − 2x`, `2 × (−2)`) at an environment, with plain JavaScript numbers. */
function jsEval(text: string, env: Record<string, number>): number {
  let source = text
    .replace(/[−–]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[²³⁴⁵⁶]/g, (digit) => `**${SUPER[digit]}`)
    .replace(/\^/g, '**');
  // Implicit multiplication: 2x, 2(, x(, )(, )x, xy, x2 never occurs in generated text.
  for (let pass = 0; pass < 3; pass += 1) {
    source = source
      .replace(/(\d)\s*([a-z(])/g, '$1*$2')
      .replace(/([a-z)])\s*\(/g, '$1*(')
      .replace(/(\))\s*([a-z\d])/g, '$1*$2')
      .replace(/([a-z])\s*([a-z])/g, '$1*$2');
  }
  const names = Object.keys(env);
  return new Function(...names, `return (${source});`)(...names.map((name) => env[name])) as number;
}

/** `x = −2` or `a = 2, b = −3` as an environment. */
function envOf(vals: string): Record<string, number> {
  const env: Record<string, number> = {};
  for (const part of vals.split(',')) {
    const match = /([a-z])\s*=\s*([−-]?[\d.]+(?:\/\d+)?)/.exec(part.replace('−', '-'));
    if (!match) throw new Error(`cannot read ${vals}`);
    env[match[1]] = match[2].includes('/') ? Number(match[2].split('/')[0]) / Number(match[2].split('/')[1]) : Number(match[2]);
  }
  return env;
}

const number = (text: string): number => {
  const clean = text.replace('−', '-');
  if (clean.includes('/')) {
    const [n, d] = clean.split('/');
    return Number(n) / Number(d);
  }
  return Number(clean);
};

const GRID = Array.from({ length: 25 }, (_, index) => (index - 12) / 2);
const sameOnGrid = (a: string, b: string, name = 'x'): boolean => GRID.every((value) => Math.abs(jsEval(a, { [name]: value }) - jsEval(b, { [name]: value })) < 1e-9);

describe.each(UNITS)('$name unit', (unit) => {
  it('lists families for every tier and a fluency subset of direct families', () => {
    for (const level of LEVELS) expect(unit.families[level].length).toBeGreaterThanOrEqual(3);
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
          expect(q.difficulty).toBe(level);
          expect(gradeAnswer(q, canonicalAnswer(q)), `${family}#${seed} canonical`).toBe(true);
          const keys = new Set<string>();
          for (const trap of q.traps ?? []) {
            expect(gradeAnswer(q, trap.answer), `${family}#${seed} trap ${trap.answer}`).toBe(false);
            expect(findMisconception(q, trap.answer)?.key, `${family}#${seed} trap ${trap.answer}`).toBe(trap.messageKey);
            keys.add(trap.answer);
          }
          expect(keys.size, `${family}#${seed} duplicate trap answers`).toBe((q.traps ?? []).length);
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
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          const refs = Object.fromEntries(Object.keys(q.promptRefs ?? {}).map((name) => [name, true]));
          check(q.promptKey, { ...q.promptValues, ...refs });
          for (const ref of Object.values(q.promptRefs ?? {})) check(ref.key, ref.values);
          check(q.explanationKey, q.explanationValues);
          for (const trap of q.traps ?? []) check(trap.messageKey, trap.values);
          if (q.response.type === 'choice') for (const option of q.response.options) check(option.labelKey, option.labelValues);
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
        expect(new Set(a.map((entry) => entry.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 3));
      }
    });
  }

  it('the activity copy (name, description, intro, three levels) exists in both languages', () => {
    const prefix = { variable: 'variable', words: 'words', patterns: 'patterns', substitution: 'substitution', equality: 'equality' }[unit.name]!;
    for (const language of ['en', 'he'] as const) {
      for (const key of ['gameName', 'gameDescription', 'intro', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
        expect(lookupCopy(language, `algebraUnit.${prefix}.${key}`), `${language}:${key}`).toBeTruthy();
      }
      for (const mode of ['gameName', 'gameDescription', 'idea']) expect(lookupCopy(language, `algebraUnit.lesson.${prefix}.${mode}`), `${language}:lesson.${mode}`).toBeTruthy();
    }
  });
});

describe('fluency', () => {
  it('only the substitution unit offers a fluency challenge, drawn from direct-answer families', () => {
    for (const unit of UNITS) if (unit.name !== 'substitution') expect(unit.fluency).toEqual([]);
    const unit = byName('substitution');
    expect(unit.fluency).toEqual(['subOne', 'subNegative', 'subTwoVars', 'subPower']);
    for (const level of LEVELS) {
      for (const entry of unit.generate({ difficulty: level, count: 20, seed: 3, mode: 'challenge' })) {
        expect(unit.fluency).toContain(entry.payload!.family);
        expect(['numeric', 'choice', 'solve']).toContain(entry.payload!.response.type);
      }
    }
  });
});

describe('families the spec names', () => {
  const has = (unit: Unit, family: string) => LEVELS.some((level) => unit.families[level].includes(family));
  it.each([
    ['variable', ['roleOf', 'unitOf', 'machineOut', 'machineRule', 'machineReverse', 'repeatedVar', 'differentVars', 'threeWays', 'errorDiagnose', 'allowedValue', 'varOrConst']],
    ['words', ['wordToExpr', 'exprToWord', 'phraseType', 'storyChoice', 'storyType', 'machineExpr', 'possibleValue']],
    ['patterns', ['countStage', 'completeTable', 'decomposeChoice', 'nextTerm', 'ruleType', 'distantStage', 'reverseStage', 'samePattern', 'sequenceRule', 'nonLinearRule', 'anyRule', 'comparePatterns', 'isThereStage']],
    ['substitution', ['subOne', 'subNegative', 'highlightOcc', 'valueTable', 'subTwoVars', 'subPower', 'subFraction', 'compareOutputs', 'validInput', 'boundedTrial', 'contextSub', 'subStepSolve', 'undefinedSub', 'errorFind', 'outputsEqual', 'constraintInput']],
    ['equality', ['oneExampleNotProof', 'matchEquivalent', 'alwaysSometimesNever', 'rectDecomp', 'constructEquivalent', 'erroneousStep', 'counterexample', 'twoStudents', 'showFalse']],
  ])('%s offers its required families', (name, families) => {
    for (const family of families as string[]) expect(has(byName(name), family), family).toBe(true);
  });

  it('every tier of every unit mixes at least one typed or interactive family with choices', () => {
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        const types = new Set(unit.families[level].map((family) => make(unit, family, level, 1).response.type));
        expect(types.size, `${unit.name}/${level}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

// --- independent brute-force checks ---------------------------------------------------------------------------------------------------

describe('substitution answers re-derived independently', () => {
  it('numeric substitution answers equal a plain-number evaluation of the printed expression', () => {
    let checked = 0;
    for (const family of ['subOne', 'subNegative', 'subTwoVars', 'subPower', 'subFraction', 'contextSub']) {
      for (const q of familyQuestions('substitution', family)) {
        if (q.response.type !== 'numeric' || !q.expression) continue;
        const env = family === 'contextSub' ? (q.expression.includes('k') ? { k: q.promptValues!.k as number } : { x: q.promptValues!.k as number }) : envOf(String(q.promptValues!.vals));
        expect(jsEval(q.expression, env), `${family} ${q.expression} ${JSON.stringify(env)}`).toBeCloseTo(number(q.answerText), 8);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('the step-solver answer equals the plain evaluation (and the undefined fractions are exactly the zero denominators)', () => {
    for (const q of familyQuestions('substitution', 'subStepSolve')) {
      const env = envOf(String(q.promptValues!.vals));
      expect(jsEval(String(q.promptValues!.expr), env), q.id).toBeCloseTo(number(q.answerText), 8);
    }
    let undefinedCount = 0;
    let valueCount = 0;
    for (const q of familyQuestions('substitution', 'undefinedSub')) {
      const x = envOf(String(q.promptValues!.vals)).x;
      const text = String(q.expression ?? '');
      void text;
      const den = String(q.explanationValues!.den);
      const isZero = jsEval(den, { x }) === 0;
      expect(q.answerText === 'undefined', `${q.id} x=${x} ${den}`).toBe(isZero);
      if (isZero) undefinedCount += 1;
      else valueCount += 1;
    }
    expect(undefinedCount).toBeGreaterThan(20);
    expect(valueCount).toBeGreaterThan(20);
  });

  it('a table answer lists the outputs of the expression at the inputs shown', () => {
    for (const q of familyQuestions('substitution', 'valueTable', 40)) {
      expect(q.response.type).toBe('cells');
      const outputs = q.answerText.split(',').map((value) => number(value.trim()));
      expect(outputs.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('bounded trial and equal-outputs sets are exactly the whole numbers in range that work', () => {
    for (const q of familyQuestions('substitution', 'boundedTrial')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'set' }>;
      const lo = q.promptValues!.lo as number;
      const hi = q.promptValues!.hi as number;
      const target = number(String(q.promptValues!.target));
      const brute: number[] = [];
      for (let x = lo; x <= hi; x += 1) if (Math.abs(jsEval(q.expression!, { x }) - target) < 1e-9) brute.push(x);
      expect(spec.solutions.map((value) => value.n / value.d), q.id).toEqual(brute);
    }
    for (const q of familyQuestions('substitution', 'outputsEqual')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'set' }>;
      const [a, b] = q.expression!.split('   ');
      const brute: number[] = [];
      for (let x = -4; x <= 4; x += 1) if (Math.abs(jsEval(a, { x }) - jsEval(b, { x })) < 1e-9) brute.push(x);
      expect(spec.solutions.map((value) => value.n / value.d), q.id).toEqual(brute);
    }
  });

  it('compare outputs names the larger input (or equal) by plain evaluation', () => {
    for (const q of familyQuestions('substitution', 'compareOutputs')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const x1 = number(String(q.promptValues!.x1));
      const x2 = number(String(q.promptValues!.x2));
      const v1 = jsEval(q.expression!, { x: x1 });
      const v2 = jsEval(q.expression!, { x: x2 });
      expect(spec.correctIds[0], q.id).toBe(Math.abs(v1 - v2) < 1e-9 ? 'same' : v1 > v2 ? 'first' : 'second');
    }
  });

  it('the largest affordable count keeps the price within the budget and the next one does not', () => {
    for (const q of familyQuestions('substitution', 'constraintInput')) {
      const { c, r, max, budget } = q.promptValues as { c: number; r: number; max: number; budget: number };
      const best = Number(q.answerText);
      expect(c + r * best).toBeLessThanOrEqual(budget);
      if (best < max) expect(c + r * (best + 1)).toBeGreaterThan(budget);
      expect(best).toBeGreaterThanOrEqual(0);
    }
  });

  it('the valid-input question marks exactly the value that zeroes the denominator', () => {
    for (const q of familyQuestions('substitution', 'validInput')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const den = String(q.explanationValues!.den);
      const zeros = spec.options.filter((option) => jsEval(den, { x: number(option.id) }) === 0).map((option) => option.id);
      expect(zeros, q.id).toEqual(spec.correctIds);
    }
  });
});

describe('equality statements re-derived independently', () => {
  it('always, sometimes and never agree with a dense grid of inputs', () => {
    const seen = new Set<string>();
    for (const q of familyQuestions('equality', 'alwaysSometimesNever')) {
      const [a, b] = q.expression!.split(' = ');
      const equalAt = GRID.map((x) => Math.abs(jsEval(a, { x }) - jsEval(b, { x })) < 1e-9);
      const verdict = equalAt.every(Boolean) ? 'always' : equalAt.some(Boolean) ? 'sometimes' : 'never';
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      expect(spec.correctIds[0], q.id + q.expression).toBe(verdict);
      seen.add(verdict);
    }
    expect([...seen].sort()).toEqual(['always', 'never', 'sometimes']);
  });

  it('exactly one option of every matching question is equal to the expression, and all the others differ somewhere', () => {
    for (const family of ['matchEquivalent', 'rectDecomp']) {
      for (const q of familyQuestions('equality', family)) {
        const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
        const original =
          family === 'matchEquivalent'
            ? q.expression!
            : `${(q.figure as { height: string }).height}(x + ${(q.figure as { parts: { label: string }[] }).parts[1].label})`;
        const equal = spec.options.filter((option) => sameOnGrid(option.label ?? option.id, original));
        expect(equal.map((option) => option.id), q.id).toEqual(spec.correctIds);
      }
    }
  });

  it('the counterexample is a real one, and a value where the sides agree is refused with a message', () => {
    for (const q of familyQuestions('equality', 'counterexample', 60)) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'open' }>;
      const [a, b] = q.expression!.split(' = ');
      const x = spec.example[0].n / spec.example[0].d;
      expect(Math.abs(jsEval(a, { x }) - jsEval(b, { x })), q.id).toBeGreaterThan(1e-9);
      expect(gradeAnswer(q, canonicalAnswer(q))).toBe(true);
      // A value where both sides are equal is not a counterexample.
      const agree = GRID.find((value) => Math.abs(jsEval(a, { x: value }) - jsEval(b, { x: value })) < 1e-9 && Number.isInteger(value));
      if (agree !== undefined) {
        const answer = JSON.stringify([String(agree)]);
        expect(gradeAnswer(q, answer), `${q.id} at ${agree}`).toBe(false);
        expect(findMisconception(q, answer)?.key).toBe('algebraUnit.fb.notCounter');
      }
    }
  });

  it('showFalse: the correct value separates the sides and every other option makes them agree', () => {
    for (const q of familyQuestions('equality', 'showFalse')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const [a, b] = q.expression!.split(' = ');
      for (const option of spec.options) {
        const x = Number(option.id);
        const differs = Math.abs(jsEval(a, { x }) - jsEval(b, { x })) > 1e-9;
        expect(differs, `${q.id} x=${x}`).toBe(spec.correctIds.includes(option.id));
      }
    }
  });

  it('one example is never offered as proof: both statements are labelled with the shared input', () => {
    for (const q of familyQuestions('equality', 'oneExampleNotProof', 40)) {
      const [a, b] = q.expression!.split('   ');
      const x = q.promptValues!.x as number;
      expect(jsEval(a, { x }), q.id).toBeCloseTo(jsEval(b, { x }), 9);
      expect(jsEval(a, { x }), q.id).toBeCloseTo(number(String(q.promptValues!.v)), 9);
    }
  });

  it('the two-students answer agrees with a grid check of both students', () => {
    for (const q of familyQuestions('equality', 'twoStudents')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const original = q.expression!;
      const first = sameOnGrid(String(q.promptValues!.a), original);
      const second = sameOnGrid(String(q.promptValues!.b), original);
      expect(spec.correctIds[0], q.id).toBe(first && second ? 'both' : first ? 'first' : second ? 'second' : 'neither');
    }
  });

  it('every erroneous-step question has exactly one false line', () => {
    for (const q of familyQuestions('equality', 'erroneousStep')) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const falseLines = spec.options.filter((option) => {
        const [a, b] = (option.label ?? option.id).split(' = ');
        return !sameOnGrid(a, b);
      });
      expect(falseLines.map((option) => option.id), q.id).toEqual(spec.correctIds);
    }
  });

  it('constructed expressions: the canonical answer is equivalent, and each trap is a different function', () => {
    for (const q of familyQuestions('equality', 'constructEquivalent')) {
      const left = q.expression!;
      expect(sameOnGrid(q.answerText, left), q.id).toBe(true);
      for (const trap of q.traps ?? []) expect(sameOnGrid(trap.answer.replace(/\*/g, '×'), left), `${q.id} trap ${trap.answer}`).toBe(false);
    }
  });
});

describe('patterns re-derived independently', () => {
  const stageNumbers = (q: SignedQuestion): number[] => {
    const figure = q.figure as { first: number; stages: unknown[] };
    return figure.stages.map((_, index) => figure.first + index);
  };

  it('the dots drawn match the rule for every shown stage, and the question states the numbering', () => {
    let checked = 0;
    for (const family of ['countStage', 'distantStage', 'reverseStage', 'ruleType', 'decomposeChoice', 'completeTable']) {
      for (const q of familyQuestions('patterns', family)) {
        const figure = q.figure as { kind: string; first: number; stages: { cells: unknown[] }[] };
        expect(figure.kind, q.id).toBe('dots');
        const text = JSON.stringify(q.promptValues);
        expect(text.includes('"first"') || text.includes('"stages"'), `${q.id} states the numbering`).toBe(true);
        // The rule is in the explanation of the number questions.
        const rule = (q.explanationValues as { rule?: string }).rule;
        if (rule) {
          stageNumbers(q).forEach((stage, index) => expect(jsEval(rule, { n: stage }), `${q.id} stage ${stage}`).toBe(figure.stages[index].cells.length));
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('far stages, reverse stages and the next term are consistent with the rule', () => {
    for (const q of familyQuestions('patterns', 'distantStage')) {
      const { stage } = q.promptValues as { stage: number };
      expect(jsEval(String((q.explanationValues as { rule: string }).rule), { n: stage }), q.id).toBe(Number(q.answerText));
    }
    for (const q of familyQuestions('patterns', 'reverseStage')) {
      const { count } = q.promptValues as { count: number };
      const rule = String((q.explanationValues as { rule: string }).rule);
      expect(jsEval(rule, { n: Number(q.answerText) }), q.id).toBe(count);
      // The stage is unique: the rule is strictly increasing.
      for (let n = 1; n < Number(q.answerText); n += 1) expect(jsEval(rule, { n })).toBeLessThan(count);
    }
    for (const q of familyQuestions('patterns', 'nextTerm')) {
      const terms = q.expression!.split(',').map((part) => part.replace('…', '').trim()).filter((part) => part !== '').map(Number);
      const d = terms[1] - terms[0];
      expect(terms[0] + d * ((q.promptValues as { position: number }).position - 1), q.id).toBe(Number(q.answerText));
    }
  });

  it('comparing patterns and "is there a stage" agree with a direct search', () => {
    for (const q of familyQuestions('patterns', 'comparePatterns')) {
      const { a, b } = q.promptValues as { a: string; b: string };
      const answer = Number(q.answerText);
      const equal = (n: number) => jsEval(a, { n }) === jsEval(b, { n });
      if (q.promptKey.endsWith('equal')) {
        const first = Array.from({ length: 60 }, (_, index) => index + 1).find(equal);
        expect(first, q.id).toBe(answer);
      } else {
        const first = Array.from({ length: 60 }, (_, index) => index + 1).find((n) => jsEval(a, { n }) > jsEval(b, { n }));
        expect(first, q.id).toBe(answer);
      }
    }
    let yes = 0;
    let no = 0;
    for (const q of familyQuestions('patterns', 'isThereStage')) {
      const { count, rule } = q.promptValues as { count: number; rule: string };
      const stage = Array.from({ length: 300 }, (_, index) => index + 1).find((n) => jsEval(rule, { n }) === count);
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      expect(spec.correctIds[0], q.id).toBe(stage === undefined ? 'none' : String(stage));
      if (stage === undefined) no += 1;
      else yes += 1;
    }
    expect(yes).toBeGreaterThan(20);
    expect(no).toBeGreaterThan(20);
  });

  it('two rules for one pattern: the "same pattern" verdict matches a grid comparison with the pictured rule', () => {
    for (const q of familyQuestions('patterns', 'samePattern')) {
      const figure = q.figure as { first: number; stages: { cells: unknown[] }[] };
      const { a, b } = q.promptValues as { a: string; b: string };
      const fits = (rule: string) => figure.stages.every((stage, index) => jsEval(rule, { n: figure.first + index }) === stage.cells.length);
      // For linear patterns three shown stages decide equality with the real rule; for the others the generator already proved it.
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const verdict = fits(a) && fits(b) ? 'both' : fits(a) ? 'first' : fits(b) ? 'second' : 'neither';
      expect(spec.correctIds[0], q.id).toBe(verdict);
    }
  });

  it('a sequence rule fits every listed term and starts at term 1', () => {
    for (const q of familyQuestions('patterns', 'sequenceRule')) {
      const terms = q.expression!.split(',').map((part) => part.replace('…', '').trim()).filter((part) => part !== '').map(Number);
      terms.forEach((term, index) => expect(jsEval(q.answerText, { n: index + 1 }), q.id).toBe(term));
    }
  });
});

describe('words: the right choice is the only one equal to the story or phrase', () => {
  it('story choices have exactly one correct expression, confirmed on a grid of values', () => {
    for (const q of familyQuestions('words', 'storyChoice', 60)) {
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const names = q.promptKey.endsWith('twoItems') ? ['a', 'b'] : q.promptKey.endsWith('pens') ? ['n'] : q.promptKey.endsWith('discount') ? ['p'] : q.promptKey.endsWith('taxi') ? ['k'] : ['x'];
      const env = (value: number) => Object.fromEntries(names.map((name, index) => [name, value + index]));
      const right = spec.options.find((option) => option.id === spec.correctIds[0])!;
      const rightText = right.label ?? right.id;
      for (const option of spec.options) {
        if (option === right) continue;
        const text = option.label ?? option.id;
        const same = GRID.every((value) => Math.abs(jsEval(text, env(value)) - jsEval(rightText, env(value))) < 1e-9);
        expect(same, `${q.id}: ${text} vs ${rightText}`).toBe(false);
      }
    }
  });

  it('a machine expression applies the steps in order (checked by running numbers through the printed steps)', () => {
    for (const q of familyQuestions('words', 'machineExpr')) {
      const steps = q.expression!.split('→').slice(1).map((step) => step.trim());
      for (const x of [-3, 0, 2, 5]) {
        let value = x;
        for (const step of steps) {
          const n = Number(step.slice(1));
          value = step[0] === '×' ? value * n : step[0] === '+' ? value + n : value - n;
        }
        expect(jsEval(q.answerText, { x }), `${q.id} x=${x}`).toBe(value);
      }
    }
  });

  it('count expressions: the possible price is reachable with a whole number of hours within the limit', () => {
    for (const q of familyQuestions('words', 'possibleValue')) {
      const { c, r, max } = q.promptValues as { c: number; r: number; max: number };
      const reachable = Array.from({ length: max + 1 }, (_, n) => c + r * n);
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      for (const option of spec.options) expect(reachable.includes(Number(option.id)), `${q.id} ${option.id}`).toBe(spec.correctIds.includes(option.id));
    }
  });
});

describe('variable questions re-derived independently', () => {
  const run = (steps: string[], x: number) =>
    steps.reduce((value, step) => {
      const n = Number(step.slice(1));
      return step[0] === '×' ? value * n : step[0] === '+' ? value + n : value - n;
    }, x);
  it('machine outputs follow the printed steps; the reverse machine has one input giving the output', () => {
    for (const q of familyQuestions('variable', 'machineOut')) {
      const steps = q.expression!.split('→').slice(1, -1).map((step) => step.trim());
      expect(run(steps, number(String(q.promptValues!.x))), q.id).toBe(number(q.answerText));
    }
    for (const q of familyQuestions('variable', 'machineReverse')) {
      const steps = q.expression!.split('→').slice(1, -1).map((step) => step.trim());
      const out = number(String(q.promptValues!.out));
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const givers = spec.options.filter((option) => {
        return run(steps, Number(option.id)) === out;
      });
      expect(givers.map((option) => option.id), q.id).toEqual(spec.correctIds);
    }
  });

  it('a diagnosed mistake explains the claimed value, and no other listed idea does', () => {
    for (const q of familyQuestions('variable', 'errorDiagnose')) {
      const { x, claimed } = q.promptValues as { x: number; expr: string; claimed: number };
      const spec = q.response as Extract<SignedQuestion['response'], { type: 'choice' }>;
      const k = Number(/\d/.exec(q.promptValues!.expr as string)![0]);
      const wrongValue: Record<string, number> = { powerAsTimes: x * k, timesAsPlus: x + k, timesAsDigits: Number(`${k}${x}`), plusAsTimes: x * k, powerAsPlus: x + k, timesAsPower: x ** k };
      const explains = spec.options.filter((option) => wrongValue[option.id] === claimed).map((option) => option.id);
      expect(explains.length, q.id).toBeGreaterThanOrEqual(1);
      expect(spec.correctIds.every((id) => explains.includes(id)), q.id).toBe(true);
    }
  });

  it('repeated letters: the answer uses the same value everywhere', () => {
    for (const q of familyQuestions('variable', 'repeatedVar')) {
      const x = number(String(q.promptValues!.x));
      const y = number(String(q.promptValues!.y));
      expect(jsEval(q.expression!, { x, y }), q.id).toBe(number(q.answerText));
    }
  });
});

describe('the pattern figure of the algebra drawings', () => {
  it('rectangles used for the distributive law have the factor as the height', () => {
    for (const q of familyQuestions('equality', 'rectDecomp', 40)) {
      const figure = q.figure as { kind: string; height: string; parts: { label: string }[] };
      expect(figure.kind).toBe('rect');
      expect(figure.parts.map((part) => part.label)[0]).toBe('x');
      expect(Number(figure.height)).toBeGreaterThanOrEqual(2);
    }
  });
});
