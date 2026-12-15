import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G2Difficulty, G2Payload } from '../types';
import { ADD_SUB_20_BUILDERS, assertSoundDouble, assertSoundMissing, crossesTen, generateDouble, generateMissing } from '../addSub20';
import { EVEN_ODD_BUILDERS, assertSoundEvenOdd, assertSoundParity, generateEvenOdd, generateParity, parityOf } from '../evenOdd';
import { PLACE_VALUE_BUILDERS, assertSoundCompare, assertSoundSeq, assertSoundTensOnes, generateCompare, generateSeq, generateTensOnes, signOf } from '../placeValue';
import { PLAIN_BUILDERS, REGROUP_BUILDERS, assertSoundCalc, generateCalc, generateMixed, needsRegroup } from '../calc100';
import { TO_1000_BUILDERS, assertSoundCompare1000, assertSoundGrouping, assertSoundHundreds, assertSoundSeq1000, generateCompare1000, generateGrouping, generateHundreds, generateSeq1000, rangeOf } from '../numbersTo1000';
import { VERTICAL_BUILDERS, anyRegroup, assertSoundColumns, assertSoundVertical, generateColumns, generateVertical, verticalWrong } from '../vertical';
import { columnMarks, regroupsAt } from '../columns';
import { MINUS, type G2Builder } from '../common';

const LEVELS: G2Difficulty[] = ['basic', 'intermediate', 'hard'];

const ALL_BUILDERS: Record<string, G2Builder> = {
  ...ADD_SUB_20_BUILDERS,
  ...PLACE_VALUE_BUILDERS,
  ...EVEN_ODD_BUILDERS,
  ...PLAIN_BUILDERS,
  ...REGROUP_BUILDERS,
  ...TO_1000_BUILDERS,
  ...VERTICAL_BUILDERS,
};

function session(build: G2Builder, level: G2Difficulty, seed: number, count = 30): TrainingQuestion<G2Payload>[] {
  return build({ difficultyId: level, count }, seededRandom(seed));
}

function numbersIn(text: string): number[] {
  return [...text.matchAll(/\d+/g)].map((match) => Number(match[0]));
}

describe('every Grade 2 base-arithmetic builder', () => {
  it('returns exactly the asked count, unique ids, the answer among distinct options, a graded answer', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        for (const seed of [1, 7, 2024]) {
          const questions = session(build, level, seed);
          expect(questions, `${id} ${level}`).toHaveLength(30);
          expect(new Set(questions.map((question) => question.id)).size).toBe(30);
          for (const question of questions) {
            const label = `${id} ${level} ${question.prompt}`;
            expect(question.payload, label).toBeDefined();
            expect(question.options, label).toContain(question.answer);
            expect(new Set(question.options).size, label).toBe(question.options.length);
            expect(question.options.length, label).toBeGreaterThanOrEqual(2);
            expect(question.options.length, label).toBeLessThanOrEqual(4);
            if (question.grade) expect(question.grade(question.answer), label).toBe(true);
          }
        }
      }
    }
  });

  it('is repeatable for a fixed seed and varies between seeds', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      const strip = (questions: TrainingQuestion<G2Payload>[]) => JSON.stringify(questions.map((q) => [q.id, q.prompt, q.answer, q.options, q.payload]));
      expect(strip(session(build, 'intermediate', 5)), id).toBe(strip(session(build, 'intermediate', 5)));
      expect(strip(session(build, 'intermediate', 5)), id).not.toBe(strip(session(build, 'intermediate', 6)));
    }
  });

  it('never asks the identical question twice in a row', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        const questions = session(build, level, 11, 40);
        for (let i = 1; i < questions.length; i += 1) {
          expect(`${questions[i].prompt}|${questions[i].answer}`, `${id} ${level}`).not.toBe(`${questions[i - 1].prompt}|${questions[i - 1].answer}`);
        }
      }
    }
  });

  it('grades numeric answers as numbers: padded and spaced spellings are right, near misses are wrong', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const question of session(build, 'hard', 3, 20)) {
        if (!question.grade) continue;
        const value = Number(question.answer);
        expect(question.grade(` 0${value} `), id).toBe(true);
        expect(question.grade(String(value + 1)), id).toBe(false);
        expect(question.grade(''), id).toBe(false);
        expect(question.grade('abc'), id).toBe(false);
        expect(question.grade(`${value}.5`), id).toBe(false);
      }
    }
  });

  it('asks for a typed answer only where the level copy says so', () => {
    const typed = (id: string, level: G2Difficulty) => session(ALL_BUILDERS[id], level, 9, 30).some((q) => q.payload!.response === 'entry');
    expect(typed('g2MissingTo20', 'basic')).toBe(false);
    expect(typed('g2MissingTo20', 'hard')).toBe(true);
    expect(typed('g2PlainAdd', 'basic')).toBe(false);
    expect(typed('g2PlainAdd', 'hard')).toBe(true);
    expect(typed('g2VerticalAdd', 'basic')).toBe(false);
    expect(typed('g2VerticalAdd', 'intermediate')).toBe(true);
    expect(typed('g2VerticalSub', 'hard')).toBe(true);
  });
});

describe('B01 add and subtract to 20', () => {
  it('keeps basic inside a ten and sends intermediate/hard across it, always within 1..20', () => {
    const random = seededRandom(42);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const p = generateMissing(level, random);
        assertSoundMissing(p, level);
        expect(crossesTen(p.op, p.a, p.b)).toBe(level !== 'basic');
        expect(p.result).toBeGreaterThanOrEqual(1);
        expect(Math.max(p.a, p.b, p.result)).toBeLessThanOrEqual(20);
      }
    }
  });

  it('solves the equation it shows: the missing number makes it true', () => {
    for (const level of LEVELS) {
      for (const question of session(ADD_SUB_20_BUILDERS.g2MissingTo20, level, 8, 40)) {
        const filled = question.payload!.math!.replace('?', question.answer).replace('=', '==');
        const [left, right] = filled.split('==').map((part) => part.trim());
        const parts = left.match(/(\d+)\s*([+−])\s*(\d+)/)!;
        const value = parts[2] === '+' ? Number(parts[1]) + Number(parts[3]) : Number(parts[1]) - Number(parts[3]);
        expect(value, question.payload!.math).toBe(Number(right));
      }
    }
  });

  it('uses doubles at basic, adds halves at intermediate and near doubles at hard', () => {
    const random = seededRandom(5);
    const kinds: Record<string, Set<string>> = { basic: new Set(), intermediate: new Set(), hard: new Set() };
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i += 1) {
        const p = generateDouble(level, random);
        assertSoundDouble(p, level);
        kinds[level].add(p.kind);
      }
    }
    expect([...kinds.basic]).toEqual(['double']);
    expect([...kinds.intermediate].sort()).toEqual(['double', 'half']);
    expect([...kinds.hard].sort()).toEqual(['double', 'half', 'near']);
  });

  it('draws the dots from the addends', () => {
    for (const question of session(ADD_SUB_20_BUILDERS.g2Doubles20, 'basic', 4, 30)) {
      const visual = question.payload!.visual;
      expect(visual.kind).toBe('rows');
      if (visual.kind === 'rows') expect(visual.a + visual.b).toBe(Number(question.answer));
    }
  });
});

describe('B02 place value and even/odd', () => {
  it('tens and ones: levels stay in range and every kind has the right answer', () => {
    const random = seededRandom(9);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) assertSoundTensOnes(generateTensOnes(level, random), level);
    }
    for (const question of session(PLACE_VALUE_BUILDERS.g2TensOnes, 'basic', 3, 30)) {
      const visual = question.payload!.visual;
      expect(visual.kind).toBe('blocks');
      if (visual.kind === 'blocks') expect(visual.tens * 10 + visual.ones).toBe(Number(question.answer));
    }
  });

  it('sequences are arithmetic and inside 1..100, with a hidden term equal to the answer', () => {
    const random = seededRandom(10);
    const steps = new Set<number>();
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const spec = generateSeq(level, random);
        assertSoundSeq(spec);
        if (spec.kind === 'blank') steps.add(Math.abs(spec.step) * (level === 'basic' ? 1 : 1000));
      }
    }
    expect(steps.has(1)).toBe(true);
    expect(steps.has(10)).toBe(true);
    expect(steps.has(2000)).toBe(true);
    expect(steps.has(5000)).toBe(true);
    for (const question of session(PLACE_VALUE_BUILDERS.g2Seq100, 'intermediate', 2, 30)) {
      const visual = question.payload!.visual;
      if (visual.kind === 'sequence') expect(visual.terms.filter((term) => term === null)).toHaveLength(1);
    }
  });

  it('comparison signs are computed from the numbers; basic never has equal numbers or equal tens', () => {
    const random = seededRandom(12);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const spec = generateCompare(level, random);
        assertSoundCompare(spec);
        if (level === 'basic') {
          expect(spec.kind).toBe('sign');
          expect(Math.floor(spec.numbers[0] / 10)).not.toBe(Math.floor(spec.numbers[1] / 10));
        }
      }
    }
    expect(signOf(47, 74)).toBe('<');
    expect(signOf(74, 47)).toBe('>');
    expect(signOf(5, 5)).toBe('=');
    // intermediate includes swapped digits and equal numbers
    const swapped = Array.from({ length: 300 }, () => generateCompare('intermediate', random)).filter((spec) => spec.numbers[0] % 10 === Math.floor(spec.numbers[1] / 10) && spec.numbers[0] !== spec.numbers[1]);
    expect(swapped.length).toBeGreaterThan(20);
  });

  it('even/odd: every kind is correct by an independent parity check', () => {
    const random = seededRandom(13);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) assertSoundEvenOdd(generateEvenOdd(level, random), level);
    }
    expect(parityOf(0)).toBe('even');
    expect(parityOf(7)).toBe('odd');
    expect(parityOf(100)).toBe('even');
    for (const question of session(EVEN_ODD_BUILDERS.g2EvenOdd, 'basic', 14, 30)) {
      const n = numbersIn(question.payload!.math!)[0];
      expect(n).toBeLessThanOrEqual(20);
      expect(question.answer).toBe(n % 2 === 0 ? 'even' : 'odd');
      expect(question.payload!.visual).toEqual({ kind: 'pairs', total: n });
    }
  });

  it('parity of sums: computed answers match, and the rule questions follow even/odd arithmetic', () => {
    const random = seededRandom(15);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) assertSoundParity(generateParity(level, random), level);
    }
    for (const question of session(EVEN_ODD_BUILDERS.g2ParitySums, 'intermediate', 16, 60)) {
      const math = question.payload!.math;
      if (!math) continue;
      const [, a, op, b] = math.match(/(\d+) ([+−]) (\d+)/)!;
      const value = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
      expect(question.answer).toBe(value % 2 === 0 ? 'even' : 'odd');
    }
    const rules = Array.from({ length: 200 }, () => generateParity('hard', random)).filter((spec) => spec.kind === 'rule');
    expect(rules.length).toBeGreaterThan(10);
    for (const spec of rules) expect(spec.answer).toBe(spec.left === spec.right ? 'even' : 'odd');
  });
});

describe('B03 and B04 add and subtract to 100', () => {
  it('plain problems never regroup, regroup problems always do; 100 appears only at hard', () => {
    const random = seededRandom(17);
    for (const op of ['+', MINUS] as const) {
      for (const level of LEVELS) {
        let hundreds = 0;
        for (let i = 0; i < 400; i += 1) {
          const plain = generateCalc(op, 'plain', level, random);
          assertSoundCalc(plain, 'plain', level);
          expect(needsRegroup(op, plain.a, plain.b)).toBe(false);
          const regroup = generateCalc(op, 'regroup', level, random);
          assertSoundCalc(regroup, 'regroup', level);
          expect(needsRegroup(op, regroup.a, regroup.b)).toBe(true);
          if (plain.a === 100 || plain.result === 100) hundreds += 1;
        }
        if (level === 'hard') expect(hundreds).toBeGreaterThan(0);
        else expect(hundreds).toBe(0);
      }
    }
  });

  it('every answer is the true result and the missing-number forms recover the hidden operand', () => {
    for (const [id, build] of Object.entries({ ...PLAIN_BUILDERS, ...REGROUP_BUILDERS })) {
      for (const level of LEVELS) {
        for (const question of session(build, level, 18, 40)) {
          const text = question.prompt;
          if (/yes|no/.test(question.answer)) continue;
          const match = text.match(/(\?|\d+) ([+−]) (\?|\d+) = (\?|\d+)/)!;
          expect(match, `${id} ${text}`).not.toBeNull();
          const values = [match[1], match[3], match[4]].map((part) => (part === '?' ? Number(question.answer) : Number(part)));
          expect(match[2] === '+' ? values[0] + values[1] : values[0] - values[1], `${id} ${text}`).toBe(values[2]);
        }
      }
    }
  });

  it('shows a column picture with marks at basic and without marks at intermediate for regrouping', () => {
    const basic = session(REGROUP_BUILDERS.g2RegroupAdd, 'basic', 19, 10);
    for (const question of basic) {
      const visual = question.payload!.visual;
      expect(visual.kind === 'vertical' && visual.marks).toBe(true);
    }
    for (const question of session(REGROUP_BUILDERS.g2RegroupSub, 'intermediate', 19, 10)) {
      const visual = question.payload!.visual;
      expect(visual.kind === 'vertical' && visual.marks).toBe(false);
    }
    expect(session(REGROUP_BUILDERS.g2RegroupAdd, 'hard', 19, 10).every((question) => question.payload!.visual.kind === 'none')).toBe(true);
  });

  it('plain basic subtraction pictures cross out pieces that exist', () => {
    for (const question of session(PLAIN_BUILDERS.g2PlainSub, 'basic', 20, 40)) {
      const visual = question.payload!.visual;
      expect(visual.kind).toBe('blocks');
      if (visual.kind === 'blocks') {
        expect(visual.crossedOnes!).toBeLessThanOrEqual(visual.ones);
        expect(visual.crossedTens!).toBeLessThanOrEqual(visual.tens);
        expect((visual.tens - visual.crossedTens!) * 10 + (visual.ones - visual.crossedOnes!)).toBe(Number(question.answer));
      }
    }
  });

  it('mixed practice asks "do we regroup?" from intermediate, with the right yes/no', () => {
    const random = seededRandom(21);
    expect(Array.from({ length: 200 }, () => generateMixed('basic', random)).every((spec) => spec.kind === 'calc')).toBe(true);
    const needs = Array.from({ length: 300 }, () => generateMixed('intermediate', random)).filter((spec) => spec.kind === 'needs');
    expect(needs.length).toBeGreaterThan(30);
    const questions = session(REGROUP_BUILDERS.g2RegroupMixed, 'intermediate', 22, 60).filter((question) => question.payload!.optionStyle === 'yesno');
    expect(questions.length).toBeGreaterThan(5);
    for (const question of questions) {
      const [, a, op, b] = question.prompt.match(/(\d+) ([+−]) (\d+)/)!;
      expect(question.answer).toBe(needsRegroup(op as '+', Number(a), Number(b)) ? 'yes' : 'no');
      expect(question.options).toEqual(['yes', 'no']);
    }
  });
});

describe('B09 numbers to 1,000', () => {
  it('the level is the range: 100-200, then to 999 without zeros, then everything including 1,000', () => {
    const random = seededRandom(23);
    expect(rangeOf('basic')).toEqual({ min: 100, max: 200 });
    expect(rangeOf('intermediate')).toEqual({ min: 100, max: 999 });
    expect(rangeOf('hard')).toEqual({ min: 100, max: 1000 });
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        assertSoundHundreds(generateHundreds(level, random), level);
        assertSoundSeq1000(generateSeq1000(level, random), level);
        assertSoundCompare1000(generateCompare1000(level, random), level);
        assertSoundGrouping(generateGrouping(level, random), level);
      }
    }
  });

  it('hard reaches 1,000 and numbers with zeros; basic never leaves 200', () => {
    const random = seededRandom(24);
    const seen = { thousand: false, zero: false };
    for (let i = 0; i < 800; i += 1) {
      const seq = generateSeq1000('hard', random);
      if (seq.terms.includes(1000) || seq.answer === 1000 || seq.given === 1000) seen.thousand = true;
      const spec = generateHundreds('hard', random);
      if (String(spec.n).includes('0')) seen.zero = true;
    }
    expect(seen).toEqual({ thousand: true, zero: true });
    for (const id of ['g2Hundreds', 'g2Seq1000', 'g2Compare1000', 'g2Grouping']) {
      for (const question of session(TO_1000_BUILDERS[id as keyof typeof TO_1000_BUILDERS], 'basic', 25, 40)) {
        const numbers = numbersIn(question.prompt).filter((n) => n > 0);
        for (const n of numbers) expect(n, `${id} ${question.prompt}`).toBeLessThanOrEqual(200);
      }
    }
  });

  it('count pictures show the number that is the answer', () => {
    for (const level of ['basic', 'intermediate'] as const) {
      for (const question of session(TO_1000_BUILDERS.g2Hundreds, level, 26, 40)) {
        const visual = question.payload!.visual;
        if (visual.kind === 'blocks') expect(visual.hundreds * 100 + visual.tens * 10 + visual.ones).toBe(Number(question.answer));
      }
    }
  });

  it('counting over a hundred appears at intermediate (198, 199, 200)', () => {
    const random = seededRandom(27);
    const crossing = Array.from({ length: 400 }, () => generateSeq1000('intermediate', random)).filter((spec) => spec.kind === 'blank' && Math.abs(spec.step) === 1 && spec.terms.some((term, i) => i > 0 && Math.floor(term / 100) !== Math.floor(spec.terms[i - 1] / 100)));
    expect(crossing.length).toBeGreaterThan(10);
  });
});

describe('B10 column calculation', () => {
  it('column marks are right for known examples', () => {
    expect(columnMarks('+', 27, 8).map((mark) => mark.carryIn)).toEqual([false, true]);
    expect(columnMarks('+', 245, 178).map((mark) => mark.carryIn)).toEqual([false, true, true]);
    expect(columnMarks('+', 58, 42).map((mark) => mark.carryIn)).toEqual([false, true, true]);
    expect(columnMarks('+', 45, 32).some((mark) => mark.carryIn)).toBe(false);
    const sub = columnMarks('−', 42, 17);
    expect(sub.map((mark) => mark.plus10)).toEqual([true, false]);
    expect(sub.map((mark) => mark.minus1)).toEqual([false, true]);
    expect(columnMarks('−', 68, 25).some((mark) => mark.plus10 || mark.minus1)).toBe(false);
    expect(regroupsAt('+', 36, 28, 0)).toBe(true);
    expect(regroupsAt('+', 36, 28, 1)).toBe(false);
    expect(regroupsAt('−', 53, 27, 0)).toBe(true);
    expect(anyRegroup('+', 21, 34)).toBe(false);
  });

  it('levels: basic has no regrouping, intermediate has it in two digits, hard in three digits', () => {
    const random = seededRandom(28);
    for (const op of ['+', MINUS] as const) {
      for (const level of LEVELS) {
        for (let i = 0; i < 300; i += 1) {
          const p = generateVertical(op, level, random);
          assertSoundVertical(p, level);
          expect(anyRegroup(op, p.top, p.bottom)).toBe(level !== 'basic');
        }
      }
    }
  });

  it('wrong answers include the classic slips and never the answer', () => {
    expect(verticalWrong({ op: '+', top: 38, bottom: 27, result: 65 })).toContain(55);
    expect(verticalWrong({ op: MINUS, top: 52, bottom: 27, result: 25 })).toContain(35);
    for (const question of session(VERTICAL_BUILDERS.g2VerticalSub, 'intermediate', 29, 40)) expect(question.options).toContain(question.answer);
  });

  it('column questions are consistent with the column arithmetic and mis-aligned layouts are offered', () => {
    const random = seededRandom(30);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) assertSoundColumns(generateColumns(level, random));
    }
    const aligned = session(VERTICAL_BUILDERS.g2VerticalColumns, 'basic', 31, 60).filter((question) => question.payload!.optionStyle === 'layout');
    expect(aligned.length).toBeGreaterThan(5);
    for (const question of aligned) {
      expect(question.answer).toBe('shift0');
      expect([...question.options].sort()).toEqual(['shift0', 'shift1', 'shift2']);
      expect(question.payload!.layout).toBeDefined();
    }
  });
});
