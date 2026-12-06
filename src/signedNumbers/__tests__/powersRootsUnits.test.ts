import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { parseRational, toNumber, type Rational } from '../rational';
import { evaluate, isUndefined, parseExpr, type Node } from '../exprTree';
import { POWERS_FAMILIES, FLUENCY_FAMILIES as POWERS_FLUENCY, buildPowersQuestion, generatePowersQuestions } from '../units/powersQuestions';
import { ROOTS_FAMILIES, FLUENCY_FAMILIES as ROOTS_FLUENCY, buildRootsQuestion, generateRootsQuestions } from '../units/rootsQuestions';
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
  { name: 'powers', families: POWERS_FAMILIES, fluency: POWERS_FLUENCY, build: buildPowersQuestion as Build, generate: generatePowersQuestions as unknown as Generate },
  { name: 'roots', families: ROOTS_FAMILIES, fluency: ROOTS_FLUENCY, build: buildRootsQuestion as Build, generate: generateRootsQuestions as unknown as Generate },
];

const SEEDS = 120;
const make = (unit: Unit, family: string, difficulty: Level, seed: number) =>
  unit.build({ family, difficulty, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });
const POWERS = UNITS[0];
const ROOTS = UNITS[1];

/** An independent floating-point evaluation of a tree (shares no code with exprTree.evaluate). */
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
    case 'pow':
      return floatValue(node.base) ** node.exp;
    case 'sqrt':
      return Math.sqrt(floatValue(node.arg));
    case 'bin': {
      const a = floatValue(node.left);
      const b = floatValue(node.right);
      return node.op === '+' ? a + b : node.op === '-' ? a - b : node.op === '×' ? a * b : a / b;
    }
    default:
      return NaN;
  }
}

const ascii = (text: string) => text.replace(/−/g, '-');
const parsed = (text: string): Node => {
  const result = parseExpr(ascii(text));
  if (!result.ok) throw new Error(`cannot parse ${text}`);
  return result.node;
};

/** Exact: is (p/q)^e equal to target? Uses BigInt only (no shared code with the generator's enumeration). */
function powerEquals(p: number, q: number, e: number, target: Rational): boolean {
  return BigInt(p) ** BigInt(e) * BigInt(target.d) === BigInt(target.n) * BigInt(q) ** BigInt(e);
}

describe.each(UNITS)('$name unit', (unit) => {
  it('lists families for every tier and a fluency subset of direct families', () => {
    for (const level of LEVELS) expect(unit.families[level].length).toBeGreaterThanOrEqual(5);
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
          if (q.response.type !== 'numeric' || !q.expression || /[□|\n=<>]/.test(q.expression) || /[a-z]/.test(q.expression)) continue;
          const result = parseExpr(ascii(q.expression));
          if (!result.ok) continue;
          const value = evaluate(result.node);
          const expected = parseRational(q.answerText);
          if (isUndefined(value) || !expected) continue;
          expect(toNumber(value), `${family}#${seed} ${q.expression}`).toBeCloseTo(toNumber(expected), 9);
          expect(floatValue(result.node), `${family}#${seed} ${q.expression} (float)`).toBeCloseTo(toNumber(expected), 6);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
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
          if (answer === 'undefined') expect(Number.isFinite(float), `${family}#${seed}`).toBe(false);
          else expect(float, `${family}#${seed}`).toBeCloseTo(toNumber(parseRational(answer)!), 6);
        }
      }
    }
    expect(trees).toBeGreaterThan(30);
  });
});

describe('families the spec names', () => {
  const has = (unit: Unit, family: string) => LEVELS.some((level) => unit.families[level].includes(family));
  it.each([
    [
      'powers',
      ['readPower', 'toPower', 'expandPower', 'squareArea', 'evalNatural', 'evalNegBase', 'negVsBase', 'evalFraction', 'evalDecimal', 'zeroOne', 'parity', 'compareBase', 'missingBase', 'missingExponent', 'erroneousExpansion', 'constructPower', 'solutionCount', 'contextGrowth', 'areaScale', 'powerOrder', 'powerNextOp', 'powerStepSolve', 'powerFractionBar', 'errorDiagnose', 'statement', 'counterexample', 'inferSign', 'growthKind', 'growthCompare'],
    ],
    [
      'roots',
      ['squareSide', 'perfectRoot', 'principalChoice', 'whichPerfectSquare', 'rationalRoot', 'bounds', 'compareRoots', 'reverseRoot', 'radicalBar', 'squareContext', 'rootOfSquare', 'squareEquation', 'mixedExpr', 'rootStepSolve', 'rootNextOp', 'rootUndefined', 'impossible', 'claimVerdict', 'errorDiagnose', 'counterexample', 'integersBetween', 'compareRootsPowers'],
    ],
  ])('%s offers its required families', (name, families) => {
    const unit = UNITS.find((candidate) => candidate.name === name)!;
    for (const family of families as string[]) expect(has(unit, family), family).toBe(true);
  });
});

describe('independent brute-force checks of the answers', () => {
  it('missingBase: the solution set equals an exact enumeration over rationals (BigInt)', () => {
    const kinds = new Set<number>();
    const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
    for (const level of LEVELS) {
      if (!POWERS.families[level].includes('missingBase')) continue;
      for (let seed = 0; seed < 150; seed += 1) {
        const q = make(POWERS, 'missingBase', level, seed);
        if (q.response.type !== 'set') throw new Error('missingBase must be a set response');
        const [left, right] = ascii(q.expression!).split(' = ');
        const exp = Number(/x\^(\d+)/.exec(left)![1]);
        const target = parseRational(right)!;
        const found = new Set<string>();
        for (let d = 1; d <= 12; d += 1) {
          for (let p = -200; p <= 200; p += 1) {
            if (powerEquals(p, d, exp, target)) found.add(`${p / gcd(p, d)}/${d / gcd(p, d)}`);
          }
        }
        const expected = q.response.solutions.map((s) => `${s.n}/${s.d}`).sort();
        expect(expected, `${level}#${seed} ${q.expression}`).toEqual([...found].sort());
        kinds.add(expected.length);
      }
    }
    expect([...kinds].sort()).toEqual([0, 1, 2]);
  });

  it('squareEquation: the set equals the integers that square to the target', () => {
    for (const level of LEVELS) {
      if (!ROOTS.families[level].includes('squareEquation')) continue;
      for (let seed = 0; seed < 100; seed += 1) {
        const q = make(ROOTS, 'squareEquation', level, seed);
        if (q.response.type !== 'set') throw new Error('squareEquation must be a set response');
        const target = Number(ascii(q.expression!).split(' = ')[1]);
        const found = Array.from({ length: 41 }, (_, i) => i - 20).filter((x) => x * x === target);
        expect(q.response.solutions.map((s) => s.n).sort((a, b) => a - b), `${q.expression}`).toEqual(found);
      }
    }
  });

  it('solutionCount: the chosen count equals an enumeration of integer solutions', () => {
    const seen = new Set<string>();
    for (const level of LEVELS) {
      if (!POWERS.families[level].includes('solutionCount')) continue;
      for (let seed = 0; seed < 150; seed += 1) {
        const q = make(POWERS, 'solutionCount', level, seed);
        const [left, right] = ascii(q.expression!).split(' = ');
        const exp = Number(/x\^(\d+)/.exec(left)![1]);
        const target = Number(right);
        const count = Array.from({ length: 101 }, (_, i) => i - 50).filter((x) => x ** exp === target).length;
        const id = count === 0 ? 'zero' : count === 1 ? 'one' : 'two';
        expect(q.response.type === 'choice' && q.response.correctIds, q.expression).toEqual([id]);
        seen.add(id);
      }
    }
    expect([...seen].sort()).toEqual(['one', 'two', 'zero']);
  });

  it('constructPower: the shown example really satisfies both equations, and another valid pair is accepted', () => {
    for (const level of LEVELS) {
      if (!POWERS.families[level].includes('constructPower')) continue;
      for (let seed = 0; seed < 60; seed += 1) {
        const q = make(POWERS, 'constructPower', level, seed);
        const [first, second] = q.expression!.split('\n');
        const parts = [first, second].map((line) => ({ exp: Number(/\^(\d+)/.exec(line)![1]), n: Number(line.split(' = ')[1]) }));
        if (q.response.type !== 'open') throw new Error('constructPower must be open');
        const example = q.response.example!;
        example.forEach((value, i) => expect(Number(value.n) ** parts[i].exp, `${q.expression}`).toBe(parts[i].n));
        // The negative base of an even exponent is equally valid, so the checker must accept it.
        const alt = example.map((value, i) => (parts[i].exp % 2 === 0 ? -value.n : value.n));
        expect(gradeAnswer(q, JSON.stringify(alt.map(String))), `${q.expression} with ${alt}`).toBe(true);
        // A wrong pair is rejected.
        expect(gradeAnswer(q, JSON.stringify([String(example[0].n + 1), String(example[1].n)])), q.expression).toBe(false);
      }
    }
  });

  it('integersBetween: the number of n with a < n² < b, counted by squares', () => {
    for (const level of LEVELS) {
      if (!ROOTS.families[level].includes('integersBetween')) continue;
      for (let seed = 0; seed < 150; seed += 1) {
        const q = make(ROOTS, 'integersBetween', level, seed);
        const [a, b] = [...ascii(q.expression!).matchAll(/√\((\d+)\)/g)].map((m) => Number(m[1]));
        let count = 0;
        for (let n = 0; n <= 100; n += 1) if (n * n > a && n * n < b) count += 1;
        expect(q.answerText, q.expression).toBe(String(count));
        // The two traps (endpoints included, counting radicands) are genuinely different numbers.
        for (const trap of q.traps ?? []) expect(trap.answer).not.toBe(String(count));
      }
    }
  });

  it('bounds: the correct pair is the integers whose squares enclose the radicand (exact cross-multiplication)', () => {
    for (const level of LEVELS) {
      if (!ROOTS.families[level].includes('bounds')) continue;
      for (let seed = 0; seed < 150; seed += 1) {
        const q = make(ROOTS, 'bounds', level, seed);
        const radicand = parseRational(/√\(?([\d./]+)\)?/.exec(ascii(q.expression!))![1])!;
        const low = Number(/\((\d+) ,/.exec(q.answerText)![1]);
        // low² < r < (low+1)²  with r = n/d
        expect(low * low * radicand.d < radicand.n, q.expression).toBe(true);
        expect(radicand.n < (low + 1) * (low + 1) * radicand.d, q.expression).toBe(true);
      }
    }
  });

  it('compareRoots / compareRootsPowers: the answer matches a float comparison of the two displayed sides', () => {
    for (const [unit, family] of [
      [ROOTS, 'compareRoots'],
      [ROOTS, 'compareRootsPowers'],
      [POWERS, 'compareBase'],
    ] as const) {
      for (const level of LEVELS) {
        if (!unit.families[level].includes(family)) continue;
        for (let seed = 0; seed < 150; seed += 1) {
          const q = make(unit, family, level, seed);
          const [left, right] = ascii(q.expression!).split(/\s+□\s+/);
          const l = floatValue(parsed(left));
          const r = floatValue(parsed(right));
          const sign = Math.abs(l - r) < 1e-9 ? '=' : l < r ? '<' : '>';
          expect(q.answerText, `${family}#${seed} ${q.expression}`).toBe(sign);
        }
      }
    }
  });

  it('reverseRoot: putting the answer in the box makes the equation true', () => {
    for (const level of LEVELS) {
      if (!ROOTS.families[level].includes('reverseRoot')) continue;
      for (let seed = 0; seed < 150; seed += 1) {
        const q = make(ROOTS, 'reverseRoot', level, seed);
        const [left, right] = ascii(q.expression!).split(' = ');
        const filled = left.replace('□', `(${ascii(q.answerText)})`);
        expect(floatValue(parsed(filled)), `${q.expression} with ${q.answerText}`).toBeCloseTo(floatValue(parsed(right)), 9);
      }
    }
  });

  it('missingExponent: the exponent is unique and reproduces the value', () => {
    for (let seed = 0; seed < 150; seed += 1) {
      const q = make(POWERS, 'missingExponent', 'intermediate', seed);
      const [left, right] = ascii(q.expression!).split(' = ');
      const base = Number(/^\(?(-?\d+)\)?\^/.exec(left)![1]);
      const value = Number(right);
      const exps = Array.from({ length: 12 }, (_, i) => i + 1).filter((e) => base ** e === value);
      expect(exps, q.expression).toEqual([Number(q.answerText)]);
    }
  });
});
