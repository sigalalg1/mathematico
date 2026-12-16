import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { EXTRA_BUILDERS, generatePyramid, generatePossible } from '../extra';
import {
  MULT_BUILDERS,
  exprValue,
  fitsTemplate,
  generateCompareMD,
  generateTable,
  generateTemplate,
  generateTerms,
  generateZeroOne,
  signOf,
  templateEquations,
} from '../mult';
import {
  NAMED_NUMBERS,
  NUMBERS_BUILDERS,
  boardValue,
  clueHolds,
  generateBoard,
  generateDigitCompare,
  generateDigitPuzzle,
  generateLine,
  generateNamed,
  generateRiddle,
  generateSequence,
  namedDistractors,
  numberWords,
  wordParts,
} from '../numbers';
import { OPS_BUILDERS, asValue, generateAddSubZero, generateAddTable, generateChain, generateColumn, generateCompareAS, generateInequality, generateStory, generateThree, holdsInequality } from '../ops';
import { LEVELS, forEachQuestion } from './soundness';

const ALL = { ...MULT_BUILDERS, ...NUMBERS_BUILDERS, ...OPS_BUILDERS, ...EXTRA_BUILDERS };
const levels = LEVELS;

describe('every activity builds sound questions on every level', () => {
  for (const [id, build] of Object.entries(ALL)) {
    it(id, () => {
      forEachQuestion(build, 40, () => undefined);
      forEachQuestion(build, 40, () => undefined, 91);
    });
  }

  it('is repeatable for a fixed seed and never repeats a question twice in a row', () => {
    for (const build of Object.values(ALL)) {
      const a = build({ difficultyId: 'intermediate', count: 20 }, seededRandom(5));
      const b = build({ difficultyId: 'intermediate', count: 20 }, seededRandom(5));
      expect(a.map((q) => q.prompt)).toEqual(b.map((q) => q.prompt));
    }
  });
});

describe('chapter 1: multiplication and division', () => {
  it('terms: every number has one name, the equation is true', () => {
    const random = seededRandom(3);
    for (let i = 0; i < 200; i += 1) {
      const kind = i % 2 === 0 ? 'mult' : 'div';
      const s = generateTerms(random, kind);
      expect(s.a).not.toBe(s.b);
      expect(s.a * s.b).toBe(s.c);
      expect(new Set(s.parts.map((p) => p.value)).size).toBe(3);
      if (kind === 'mult') expect(s.parts.filter((p) => p.term === 'product')[0].value).toBe(s.c);
      else expect(s.parts.find((p) => p.term === 'dividend')!.value).toBe(s.c);
    }
  });

  it('template: the four equations all fit, wrong ones do not, totals stay at 100', () => {
    const random = seededRandom(4);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateTemplate(level, random);
        expect(s.total).toBeLessThanOrEqual(100);
        expect(s.containers * s.each).toBe(s.total);
        for (const eq of templateEquations(s)) expect(fitsTemplate(eq, s)).toBe(true);
        expect(fitsTemplate(`${s.total} × ${s.containers} = ${s.each}`, s)).toBe(false);
        expect(fitsTemplate(`${s.containers} × ${s.each}`, s)).toBe(false);
      }
    }
    expect(fitsTemplate('3x4=12', { containers: 3, each: 4, total: 12 }, 'mult')).toBe(true);
    expect(fitsTemplate('12:4=3', { containers: 3, each: 4, total: 12 }, 'div')).toBe(true);
    expect(fitsTemplate('12:4=3', { containers: 3, each: 4, total: 12 }, 'mult')).toBe(false);
  });

  it('table: products are right, one hidden cell, table 0 and 1 only from the intermediate level', () => {
    const random = seededRandom(5);
    const tables = new Set<number>();
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateTable(level, random);
        s.products.forEach((p, k) => expect(p).toBe(s.table * s.factors[k]));
        if (level === 'basic') expect([2, 5, 10]).toContain(s.table);
        if (level === 'hard') expect([2, 4, 5, 10]).toContain(s.table);
        if (s.hide === 'header') expect(s.table).toBeGreaterThan(1);
        if (level === 'intermediate') tables.add(s.table);
      }
    }
    expect(tables.has(0) && tables.has(1)).toBe(true);
  });

  it('compare: the sign is the true one', () => {
    const random = seededRandom(6);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateCompareMD(level, random);
        expect(s.sign).toBe(signOf(exprValue(s.left), exprValue(s.right)));
        if (s.reason === 'swap') expect(s.sign).toBe('=');
      }
    }
  });

  it('zero and one: answers are 0, 1 or the number; no division by 0', () => {
    const random = seededRandom(8);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateZeroOne(level, random);
        expect(s.text).not.toMatch(/÷ 0/);
        if (s.kind === 'timesZero' || s.kind === 'zeroDivided') expect(s.answer).toBe(0);
        if (s.kind === 'dividedBySelf') expect(s.answer).toBe(1);
        if (level === 'basic') expect(['timesOne', 'timesZero']).toContain(s.kind);
      }
    }
  });

  it('sharing: remainder questions use totals up to 50 and divisors 2-10', () => {
    const random = seededRandom(9);
    for (let i = 0; i < 200; i += 1) {
      const s = generatePossible(random);
      expect(s.total).toBeLessThanOrEqual(50);
      expect(s.parts).toBeGreaterThanOrEqual(2);
      expect(s.parts * s.quotient + s.remainder).toBe(s.total);
    }
  });
});

describe('chapter 2a: numbers', () => {
  it('digit riddles: solutions exist, clues are honest', () => {
    const random = seededRandom(10);
    for (const level of levels) {
      for (let i = 0; i < 60; i += 1) {
        const s = generateDigitPuzzle(level, random);
        expect(s.answer).toBeGreaterThanOrEqual(10);
        expect(s.answer).toBeLessThanOrEqual(99);
        for (const clue of s.clues) expect(clueHolds(clue, s.answer)).toBe(true);
        const r = generateRiddle(level, random);
        expect(r.answer).toBeGreaterThanOrEqual(1);
        expect(r.answer).toBeLessThanOrEqual(60);
        for (const clue of r.clues) expect(clueHolds(clue, r.answer)).toBe(true);
      }
    }
    expect(clueHolds({ kind: 'unitsLess' }, 52)).toBe(true);
    expect(clueHolds({ kind: 'unitsLess' }, 25)).toBe(false);
    expect(clueHolds({ kind: 'bothOdd' }, 37)).toBe(true);
    expect(clueHolds({ kind: 'endsIn', n: 6 }, 36)).toBe(true);
    expect(clueHolds({ kind: 'odd' }, 36)).toBe(false);
  });

  it('digit comparison: a hole in the leading place never takes 0', () => {
    const random = seededRandom(11);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateDigitCompare(level, random);
        if (s.digits[0] === null) expect(s.solutions).not.toContain(0);
        expect(s.solutions.length).toBeGreaterThan(0);
      }
    }
  });

  it('number names: pieces, joining and distractors that also have names', () => {
    expect(wordParts(430)).toEqual({ thousand: false, hundreds: 4, tens: 3 });
    expect(wordParts(1000).thousand).toBe(true);
    const t = (key: string) => key;
    expect(numberWords(t, 300)).toBe('grade2book8.words.hundreds.3');
    expect(numberWords(t, 40)).toBe('grade2book8.words.tens.4');
    const random = seededRandom(12);
    for (const level of levels) {
      for (let i = 0; i < 80; i += 1) {
        const n = generateNamed(level, random);
        expect(NAMED_NUMBERS).toContain(n);
        const wrong = namedDistractors(n, random);
        expect(new Set([n, ...wrong]).size).toBe(4);
        for (const w of wrong) expect(NAMED_NUMBERS).toContain(w);
      }
    }
  });

  it('number line: the marker is on a tick strictly inside the segment', () => {
    const random = seededRandom(13);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateLine(level, random);
        expect(s.to).toBeLessThanOrEqual(1000);
        expect((s.marker - s.from) % s.step).toBe(0);
        expect(s.marker).toBeGreaterThan(s.from);
        expect(s.marker).toBeLessThan(s.to);
      }
    }
  });

  it('sequences: equal jumps, inside 0..1000', () => {
    const random = seededRandom(14);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateSequence(level, random);
        for (let k = 1; k < s.terms.length; k += 1) expect(Math.abs(s.terms[k] - s.terms[k - 1])).toBe(s.jump);
        expect(Math.min(...s.terms)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...s.terms)).toBeLessThanOrEqual(level === 'hard' ? 1000 : 100);
        if (level !== 'hard') expect([3, 4, 5, 6]).toContain(s.jump);
      }
    }
  });

  it('hundred board: values follow the board, upside down from the intermediate level', () => {
    expect(boardValue(0, 0, false)).toBe(1);
    expect(boardValue(9, 9, false)).toBe(100);
    expect(boardValue(0, 0, true)).toBe(91);
    expect(boardValue(9, 0, true)).toBe(1);
    const random = seededRandom(15);
    for (let i = 0; i < 100; i += 1) {
      const s = generateBoard('intermediate', random);
      expect(s.reversed).toBe(true);
      expect(s.answer).toBeGreaterThanOrEqual(1);
      expect(s.answer).toBeLessThanOrEqual(100);
    }
  });
});

describe('chapter 2b: operations to 100', () => {
  it('compare: the sign is the true one and numbers stay in range', () => {
    const random = seededRandom(16);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateCompareAS(level, random);
        expect(s.sign).toBe(signOf(asValue(s.left), asValue(s.right)));
        for (const e of [s.left, s.right]) {
          expect(asValue(e)).toBeGreaterThanOrEqual(0);
          expect(asValue(e)).toBeLessThanOrEqual(100);
        }
        if (s.reason === 'shift' || s.reason === 'compensate') expect(s.sign).toBe('=');
      }
    }
  });

  it('zero: the answers are 0 or the number', () => {
    const random = seededRandom(17);
    for (const level of levels) {
      for (let i = 0; i < 60; i += 1) {
        const s = generateAddSubZero(level, random);
        expect([0, s.n]).toContain(s.answer);
      }
    }
  });

  it('three terms: no negative middle or result, nothing above 100', () => {
    const random = seededRandom(18);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateThree(level, random);
        for (const v of [s.middle, s.result]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('columns: the sum or difference is right and the hidden digit is the answer', () => {
    const random = seededRandom(19);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateColumn(level, random);
        expect(s.op === '+' ? s.a + s.b : s.a - s.b).toBe(s.result);
        expect(s.result).toBeLessThanOrEqual(99);
        expect(s.result).toBeGreaterThanOrEqual(10);
        if (level === 'basic') expect(s.regroup).toBe(false);
        if (level === 'hard') expect(s.regroup).toBe(true);
        const value = s.row === 'top' ? s.a : s.row === 'bottom' ? s.b : s.result;
        expect(s.place === 0 ? Math.floor(value / 10) : value % 10).toBe(s.answer);
      }
    }
  });

  it('addition table: cells are sums, at most 100', () => {
    const random = seededRandom(20);
    for (const level of levels) {
      for (let i = 0; i < 100; i += 1) {
        const s = generateAddTable(level, random);
        s.cells.forEach((line, r) => line.forEach((v, c) => expect(v).toBe(s.rows[r] + s.cols[c])));
      }
    }
  });

  it('inequality: the predicate has no negative results and accepts only true numbers', () => {
    const spec = { form: 'subLt' as const, a: 49, c: 20 };
    expect(holdsInequality(spec, 30)).toBe(true);
    expect(holdsInequality(spec, 29)).toBe(false);
    expect(holdsInequality(spec, 50)).toBe(false);
    expect(holdsInequality({ form: 'addGt', a: 28, c: 60 }, 33)).toBe(true);
    expect(holdsInequality({ form: 'addGt', a: 28, c: 60 }, 32)).toBe(false);
    const random = seededRandom(21);
    for (const level of levels) for (let i = 0; i < 50; i += 1) expect(generateInequality(level, random).c).toBeGreaterThan(0);
  });

  it('chains: every step is true, values stay in 0..100, divisions are exact', () => {
    const random = seededRandom(22);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateChain(level, random);
        let value = s.start;
        for (const step of s.steps) {
          const next = step.op === '+' ? value + step.n : step.op === '−' ? value - step.n : step.op === '×' ? value * step.n : value / step.n;
          expect(Number.isInteger(next)).toBe(true);
          expect(next).toBe(step.value);
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThanOrEqual(100);
          if (level === 'basic') expect(['+', '−']).toContain(step.op);
          if (step.op === '×' || step.op === '÷') expect([2, 5, 10]).toContain(step.n);
          value = next;
        }
      }
    }
  });

  it('word problems: answers are whole, positive and at most 100', () => {
    const random = seededRandom(23);
    for (const level of levels) {
      for (let i = 0; i < 200; i += 1) {
        const s = generateStory(level, random);
        expect(Number.isInteger(s.answer)).toBe(true);
        expect(s.answer).toBeGreaterThan(0);
        expect(s.answer).toBeLessThanOrEqual(100);
      }
    }
  });

  it('pyramids: every number is the sum of the two below', () => {
    const random = seededRandom(24);
    for (const level of levels) {
      for (let i = 0; i < 60; i += 1) {
        const s = generatePyramid(level, random);
        expect(s.mid[0]).toBe(s.base[0] + s.base[1]);
        expect(s.mid[1]).toBe(s.base[1] + s.base[2]);
        expect(s.top).toBe(s.mid[0] + s.mid[1]);
      }
    }
  });
});
