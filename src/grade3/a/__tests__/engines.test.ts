import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G3Difficulty, G3Payload, Scale } from '../types';
import { MINUS, fmt, fmtText, parseNumber, type G3Builder } from '../common';
import { placeBuilder, generatePlace, assertSoundPlace, expandedText } from '../place';
import { seqBuilder, generateSeq, assertSoundSeq } from '../sequence';
import { compareBuilder, generateCompare, assertSoundCompare, wrongOrders } from '../compare';
import { roundBuilder, generateRound, assertSoundRound, roundTo } from '../rounding';
import { lineBuilder, generateLine, assertSoundLine } from '../line';
import { addSubBuilders, assertSoundColumns, assertSoundMental, assertSoundVertical, generateColumns, generateMental, generateVertical, regroupCount, verticalWrong } from '../addSub';
import { TIMES10_BUILDERS, assertSoundDiv, assertSoundMul, assertSoundWhole, generateDiv, generateMul, generateWhole } from '../times10';
import { SENSE_BUILDERS, assertSoundEstimate, assertSoundRelation, assertSoundStrategy, evalChain, evalExpr, generateEstimate, generateRelation, generateStrategy, helperOptions } from '../sense';
import { expandedParts, rangeOf, drawNumber } from '../numbers';

const LEVELS: G3Difficulty[] = ['basic', 'intermediate', 'hard'];
const SCALES: Scale[] = [1000, 10000];

const ALL_BUILDERS: Record<string, G3Builder> = {};
for (const scale of SCALES) {
  ALL_BUILDERS[`place${scale}`] = placeBuilder(scale);
  ALL_BUILDERS[`seq${scale}`] = seqBuilder(scale);
  ALL_BUILDERS[`compare${scale}`] = compareBuilder(scale);
  ALL_BUILDERS[`round${scale}`] = roundBuilder(scale);
  ALL_BUILDERS[`line${scale}`] = lineBuilder(scale);
  addSubBuilders(scale).forEach((builder, index) => (ALL_BUILDERS[`addSub${scale}-${index}`] = builder));
}
Object.entries(TIMES10_BUILDERS).forEach(([id, builder]) => (ALL_BUILDERS[id] = builder));
Object.entries(SENSE_BUILDERS).forEach(([id, builder]) => (ALL_BUILDERS[id] = builder));

function session(build: G3Builder, level: G3Difficulty, seed: number, count = 30): TrainingQuestion<G3Payload>[] {
  return build({ difficultyId: level, count }, seededRandom(seed));
}

/** Draws `n` specs of a generator with a fixed seed and checks each one. */
function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 400, seed = 11): void {
  const random = seededRandom(seed);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

describe('every Grade 3 place-value / add-subtract builder', () => {
  it('returns the asked count, unique ids, the answer among 2-4 distinct options and a graded answer', () => {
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
      const strip = (questions: TrainingQuestion<G3Payload>[]) => JSON.stringify(questions.map((q) => [q.id, q.prompt, q.answer, q.options, q.payload]));
      expect(strip(session(build, 'intermediate', 5)), id).toBe(strip(session(build, 'intermediate', 5)));
      expect(strip(session(build, 'intermediate', 5)), id).not.toBe(strip(session(build, 'intermediate', 6)));
    }
  });

  it('never asks the identical question twice in a row', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const level of LEVELS) {
        const questions = session(build, level, 3, 40);
        for (let i = 1; i < questions.length; i += 1) {
          const same = questions[i].prompt === questions[i - 1].prompt && questions[i].answer === questions[i - 1].answer;
          expect(same, `${id} ${level} ${i}`).toBe(false);
        }
      }
    }
  });

  it('rejects a wrong typed or chosen answer and accepts a typed answer with a thousands separator', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      for (const question of session(build, 'hard', 9, 20)) {
        if (!question.grade) continue;
        const wrong = question.options.find((option) => option !== question.answer)!;
        expect(question.grade(wrong), `${id} ${question.prompt}`).toBe(false);
        if (Number(question.answer) >= 1000) expect(question.grade(fmt(Number(question.answer))), id).toBe(true);
      }
    }
  });

  it('types an answer at the levels where the answer is a number to write, and chooses at basic', () => {
    for (const [id, build] of Object.entries(ALL_BUILDERS)) {
      const basic = session(build, 'basic', 4);
      expect(basic.every((q) => q.payload!.response === 'choice'), id).toBe(true);
    }
    const typed = (id: string) => session(ALL_BUILDERS[id], 'hard', 4).filter((q) => q.payload!.response === 'entry').length;
    for (const id of ['addSub1000-0', 'addSub1000-1', 'addSub10000-0', 'addSub10000-1', 'g3Mul10', 'g3Div10', 'g3WholeTens', 'round10000']) expect(typed(id), id).toBeGreaterThan(0);
  });
});

describe('number formatting and typed answers', () => {
  it('puts the separator into numbers of four digits or more, and reads typed numbers leniently', () => {
    expect(fmt(10000)).toBe('10,000');
    expect(fmt(999)).toBe('999');
    expect(fmtText('3407 + 25 = 3432')).toBe('3,407 + 25 = 3,432');
    expect(parseNumber(' 3,407 ')).toBe(3407);
    expect(parseNumber('3 407')).toBe(3407);
    expect(parseNumber('10000')).toBe(10000);
    expect(parseNumber('٣٤٠٧')).toBe(3407);
    expect(parseNumber('3.5')).toBeNull();
    expect(parseNumber('-4')).toBeNull();
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('123456')).toBeNull();
  });
});

describe('C03 / C07 place value', () => {
  it('draws numbers inside the level range: no zero digit at basic, zeros and the top number at hard', () => {
    for (const scale of SCALES) {
      const { min } = rangeOf(scale, 'basic');
      expect(min).toBe(scale === 1000 ? 100 : 1000);
      eachSpec((r) => drawNumber(scale, 'basic', r), (n) => {
        expect(String(n)).not.toContain('0');
        expect(n).toBeGreaterThanOrEqual(min);
        expect(n).toBeLessThan(scale);
      });
      let sawTop = false;
      let sawZero = false;
      eachSpec((r) => drawNumber(scale, 'hard', r), (n) => {
        expect(n).toBeLessThanOrEqual(scale);
        if (n === scale) sawTop = true;
        if (String(n).includes('0')) sawZero = true;
      }, 3000);
      expect(sawZero).toBe(true);
      expect(sawTop).toBe(true);
      expect(rangeOf(scale, 'hard').max).toBe(scale);
      expect(rangeOf(scale, 'intermediate').max).toBe(scale - 1);
    }
  });

  it('builds sound place-value questions on every level and scale, with the right expanded form', () => {
    for (const scale of SCALES) {
      for (const level of LEVELS) eachSpec((r) => generatePlace(scale, level, r), (spec) => assertSoundPlace(spec, level), 300);
    }
    expect(expandedParts(3407)).toEqual([3000, 400, 7]);
    expect(expandedParts(305)).toEqual([300, 5]);
    expect(expandedText({ kind: 'expanded', scale: 10000, n: 3407, place: 0, unit: 1, answer: 3407 })).toBe('3000 + 400 + 7 = ?');
    expect(expandedText({ kind: 'expandedMissing', scale: 10000, n: 3407, place: 2, unit: 1, answer: 400 })).toBe('3407 = 3000 + ? + 7');
  });

  it('counts groups exactly (howMany) including the top number', () => {
    const answers = new Set<number>();
    eachSpec((r) => generatePlace(10000, 'hard', r), (spec) => {
      if (spec.kind === 'howMany') {
        expect(spec.n % spec.unit).toBe(0);
        answers.add(spec.n / spec.unit);
      }
    }, 600);
    expect(answers.size).toBeGreaterThan(10);
  });

  it('keeps sequences arithmetic, in range, with the blank at the answer, counting over boundaries at higher levels', () => {
    let crossed = false;
    let descending = false;
    for (const scale of SCALES) {
      for (const level of LEVELS) {
        eachSpec((r) => generateSeq(scale, level, r), (spec) => {
          assertSoundSeq(spec, level);
          if (spec.kind === 'blank') {
            if (spec.step < 0) descending = true;
            if (level !== 'basic' && Math.abs(spec.step) <= 100 && Math.floor(spec.terms[0] / 100) !== Math.floor(spec.terms[4] / 100) && spec.step === 1) crossed = true;
          }
        }, 300);
      }
    }
    expect(crossed).toBe(true);
    expect(descending).toBe(true);
  });

  it('compares correctly, orders three numbers and keeps three different numbers', () => {
    for (const scale of SCALES) for (const level of LEVELS) eachSpec((r) => generateCompare(scale, level, r), (spec) => assertSoundCompare(spec, level), 300);
    expect(wrongOrders([5, 1, 3])).not.toContain('1 < 3 < 5');
    expect(new Set(wrongOrders([5, 1, 3])).size).toBe(5);
  });

  it('rounds half up, to the right unit, with neighbours that bracket the number', () => {
    expect(roundTo(345, 10)).toBe(350);
    expect(roundTo(344, 10)).toBe(340);
    expect(roundTo(350, 100)).toBe(400);
    expect(roundTo(349, 100)).toBe(300);
    expect(roundTo(4500, 1000)).toBe(5000);
    expect(roundTo(995, 10)).toBe(1000);
    const units = new Set<number>();
    for (const scale of SCALES) {
      for (const level of LEVELS) {
        eachSpec((r) => generateRound(scale, level, r), (spec) => {
          assertSoundRound(spec, level);
          units.add(spec.unit);
          if (level === 'basic') expect(spec.unit).toBe(10);
        }, 300);
      }
    }
    expect([...units].sort((a, b) => a - b)).toEqual([10, 100, 1000]);
    const halves = new Set<number>();
    eachSpec((r) => generateRound(10000, 'hard', r), (spec) => {
      if (spec.n - spec.lower === spec.unit / 2) halves.add(spec.answer - spec.n);
    }, 600);
    for (const gap of halves) expect(gap).toBeGreaterThan(0);
    expect(halves.size).toBeGreaterThan(0);
  });

  it('puts the marker on the line where its number is and reads whole steps', () => {
    for (const scale of SCALES) for (const level of LEVELS) eachSpec((r) => generateLine(scale, level, r), assertSoundLine, 300);
    const q = session(lineBuilder(1000), 'intermediate', 2, 40).find((item) => item.payload!.visual.kind === 'numberLine' && (item.payload!.visual as { label: string }).label === 'question')!;
    const visual = q.payload!.visual as { lo: number; hi: number; marker: number };
    expect(String(visual.marker)).toBe(q.answer);
    expect((visual.marker - visual.lo) % ((visual.hi - visual.lo) / 10)).toBe(0);
  });
});

describe('C04 / C08 add and subtract', () => {
  it('regroups by level: none at basic, one or two at intermediate, two or more at hard; results stay in range', () => {
    for (const scale of SCALES) {
      for (const op of ['+', MINUS] as const) {
        for (const level of LEVELS) {
          eachSpec((r) => generateVertical(scale, op, level, r), (p) => {
            assertSoundVertical(p, level);
            const count = regroupCount(op, p.top, p.bottom);
            if (level === 'basic') expect(count).toBe(0);
            if (level === 'intermediate') expect(count).toBeGreaterThanOrEqual(1);
            if (level === 'hard') expect(count).toBeGreaterThanOrEqual(2);
            expect(p.result).toBeLessThanOrEqual(level === 'hard' ? scale : scale - 1);
          }, 250);
        }
      }
    }
  });

  it('hard subtraction includes zeros in the minuend (borrowing across a zero)', () => {
    let zeros = 0;
    for (const scale of SCALES) eachSpec((r) => generateVertical(scale, MINUS, 'hard', r), (p) => (String(p.top).includes('0') ? (zeros += 1) : 0), 300);
    expect(zeros).toBeGreaterThan(100);
  });

  it('draws the column picture from the same numbers as the answer', () => {
    for (const scale of SCALES) {
      for (const question of session(addSubBuilders(scale)[0], 'intermediate', 8, 20)) {
        const visual = question.payload!.visual;
        if (visual.kind !== 'vertical') throw new Error('expected a vertical visual');
        expect(String(visual.top + visual.bottom)).toBe(question.answer);
        expect(visual.marks).toBe(true);
      }
      for (const question of session(addSubBuilders(scale)[1], 'hard', 8, 20)) {
        const visual = question.payload!.visual;
        if (visual.kind !== 'vertical') throw new Error('expected a vertical visual');
        expect(String(visual.top - visual.bottom)).toBe(question.answer);
        expect(visual.marks).toBe(false);
      }
    }
  });

  it('offers the classic column slips as wrong answers', () => {
    const wrong = verticalWrong({ scale: 1000, op: MINUS, top: 503, bottom: 178, result: 325 });
    expect(wrong).toContain(475); // smaller from larger per column
    expect(wrong).toContain(335);
    expect(verticalWrong({ scale: 1000, op: '+', top: 247, bottom: 186, result: 433 })).toContain(423);
  });

  it('builds sound mental calculations: whole hundreds / thousands, then tens / hundreds, then crossing a boundary', () => {
    for (const scale of SCALES) {
      for (const op of ['+', MINUS] as const) {
        for (const level of LEVELS) {
          let crossing = 0;
          eachSpec((r) => generateMental(scale, op, level, r), (p) => {
            assertSoundMental(p, level);
            const cross = scale === 1000 ? 100 : 1000;
            if (level === 'hard' && (op === '+' ? (p.a % cross) + (p.b % cross) >= cross : p.a % cross < p.b % cross)) crossing += 1;
          }, 250);
          if (level === 'hard') expect(crossing).toBeGreaterThan(100);
        }
      }
    }
  });

  it('asks column questions whose answers agree with the column engine', () => {
    for (const scale of SCALES) for (const level of LEVELS) eachSpec((r) => generateColumns(scale, level, r), assertSoundColumns, 250);
  });
});

describe('C09 times 10, 100 and 1,000', () => {
  it('multiplies and divides exactly, within 10,000, with thousands only at the hard level', () => {
    for (const level of LEVELS) {
      eachSpec((r) => generateMul(level, r), (spec) => assertSoundMul(spec, level), 300);
      eachSpec((r) => generateDiv(level, r), (spec) => assertSoundDiv(spec, level), 300);
      eachSpec((r) => generateWhole(level, r), (spec) => assertSoundWhole(spec, level), 300);
    }
  });

  it('keeps every product under or at 10,000 and uses all three factors at the hard level', () => {
    const factors = new Set<number>();
    eachSpec((r) => generateMul('hard', r), (spec) => {
      factors.add(spec.factor);
      expect(spec.result).toBeLessThanOrEqual(10000);
    }, 400);
    expect([...factors].sort((a, b) => a - b)).toEqual([10, 100, 1000]);
  });

  it('shows the shift picture from the question numbers and hides the answer row', () => {
    for (const question of session(TIMES10_BUILDERS.g3Mul10, 'basic', 3, 20)) {
      const visual = question.payload!.visual;
      if (visual.kind !== 'shift') throw new Error('expected a shift visual');
      expect(visual.hideTo).toBe(true);
      expect(String(visual.to)).toBe(question.answer);
      expect(visual.to).toBe(visual.from * visual.factor);
    }
    for (const question of session(TIMES10_BUILDERS.g3Div10, 'intermediate', 3, 20)) {
      const visual = question.payload!.visual;
      if (visual.kind !== 'shift') throw new Error('expected a shift visual');
      expect(String(visual.to)).toBe(question.answer);
      expect(visual.from).toBe(visual.to * visual.factor);
    }
  });

  it('shows the table fact only at the basic level of whole tens', () => {
    expect(session(TIMES10_BUILDERS.g3WholeTens, 'basic', 5).every((q) => Boolean(q.payload!.math2))).toBe(true);
    expect(session(TIMES10_BUILDERS.g3WholeTens, 'hard', 5).some((q) => Boolean(q.payload!.math2))).toBe(false);
  });
});

describe('C12 number sense', () => {
  it('derives the related exercise correctly in every relation kind', () => {
    const kinds = new Set<string>();
    for (const level of LEVELS) {
      eachSpec((r) => generateRelation(level, r), (spec) => {
        assertSoundRelation(spec);
        kinds.add(spec.kind);
        expect(evalExpr(spec.ask)).toBe(spec.answer);
      }, 500);
    }
    expect(kinds.size).toBe(12);
  });

  it('writes the given fact and the question on two lines', () => {
    const question = session(SENSE_BUILDERS.g3Relations, 'basic', 2)[0];
    expect(question.payload!.math).toMatch(/\d+ [+−×÷] \d+ = \d+/);
    expect(question.payload!.math2).toMatch(/= \?$/);
  });

  it('builds sound strategy questions and exactly one equal helper exercise among the options', () => {
    for (const level of LEVELS) eachSpec((r) => generateStrategy(level, r), assertSoundStrategy, 300);
    for (const level of LEVELS) {
      eachSpec((r) => generateStrategy(level, r), (spec) => {
        if (spec.kind !== 'helper') return;
        const { right, wrong } = helperOptions(spec);
        const value = spec.op === '+' ? spec.a + spec.b : spec.a - spec.b;
        expect(evalChain(right)).toBe(value);
        for (const option of wrong) expect(evalChain(option)).not.toBe(value);
        expect(new Set([right, ...wrong]).size).toBe(4);
      }, 300);
    }
    expect(evalChain('400 + 47 − 2')).toBe(445);
  });

  it('estimates by rounding: the estimate is within one unit of the exact result and decides yes/no questions', () => {
    for (const level of LEVELS) {
      eachSpec((r) => generateEstimate(level, r), (spec) => {
        assertSoundEstimate(spec);
        if (level === 'basic') expect(spec.unit).toBe(10);
        if (level === 'intermediate') expect(spec.unit).toBe(100);
      }, 400);
    }
    const reasonable = session(SENSE_BUILDERS.g3Estimate, 'intermediate', 4, 60).filter((q) => q.payload!.promptKey.endsWith('reasonable'));
    expect(reasonable.length).toBeGreaterThan(0);
    for (const question of reasonable) expect(question.options.length).toBeGreaterThanOrEqual(3);
  });
});
