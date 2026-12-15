import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../utils/random';
import { generateArithmeticExpression, ARITHMETIC_FACTS_TO_20 } from '../../data/games/arithmeticFluencyData';
import {
  G1_LEVELS,
  MINUS,
  checkAnswer,
  deriveAnswer,
  evaluate,
  familyEquations,
  normaliseAnswer,
  numberOptions,
  parseEquation,
  type G1Level,
  type G1Payload,
  type G1Question,
} from '../common';
import { G1_ACTIVITY_SPECS } from '../activities';
import { gradeOneFact } from '../addSubTo10';
import { framesOf, hopPath, lineOf, liveCounters, tickLabelled } from '../plans';
import { G1_LESSON_STEPS } from '../lesson';

const SEEDS = [1, 7, 42, 2026, 99991];
const COUNT = 30;

function sessionFor(id: string, level: G1Level, seed: number, count = COUNT): G1Question[] {
  const spec = G1_ACTIVITY_SPECS.find((candidate) => candidate.id === id);
  if (!spec) throw new Error(`unknown activity ${id}`);
  return spec.build({ difficultyId: level, count }, seededRandom(seed));
}

const payloadOf = (question: G1Question) => question.payload as G1Payload;

describe('every generated question: one answer, derived from the payload itself', () => {
  for (const spec of G1_ACTIVITY_SPECS) {
    for (const level of G1_LEVELS) {
      it(`${spec.id} / ${level}: answers match the data, options are sound`, () => {
        for (const seed of SEEDS) {
          const questions = sessionFor(spec.id, level, seed);
          expect(questions).toHaveLength(COUNT);
          expect(new Set(questions.map((question) => question.id)).size).toBe(COUNT);

          for (const question of questions) {
            const payload = payloadOf(question);
            expect(deriveAnswer(payload)).toBe(question.answer);
            // The answer is always one of the options, which are all distinct.
            expect(question.options).toContain(question.answer);
            expect(new Set(question.options).size).toBe(question.options.length);
            expect(question.options.length).toBeGreaterThanOrEqual(2);
            // No negative numbers anywhere the child can read.
            for (const text of [question.prompt, question.answer, ...question.options, payload.explanation, payload.expression ?? '']) {
              expect(text).not.toMatch(/-\d/);
              expect(text).not.toMatch(new RegExp(`${MINUS}\\s*\\d+\\s*=\\s*${MINUS}`));
            }
            expect(payload.explanation.length).toBeGreaterThan(0);
            // The shared grader accepts the answer and rejects any other option.
            expect(question.grade?.(question.answer)).toBe(true);
            for (const option of question.options) {
              if (option !== question.answer) expect(question.grade?.(option)).toBe(false);
            }
            // Number entry: the pad offers the answer.
            if (payload.input === 'number') {
              expect(Number(question.answer)).toBeLessThanOrEqual(payload.numberMax ?? 10);
              expect(question.options).toHaveLength((payload.numberMax ?? 10) + 1);
            }
          }
        }
      });
    }
  }

  it('is reproducible: the same seed gives the same session, a different seed another one', () => {
    for (const spec of G1_ACTIVITY_SPECS) {
      const a = JSON.stringify(sessionFor(spec.id, 'intermediate', 5, 12));
      const b = JSON.stringify(sessionFor(spec.id, 'intermediate', 5, 12));
      const c = JSON.stringify(sessionFor(spec.id, 'intermediate', 6, 12));
      expect(a).toBe(b);
      expect(a).not.toBe(c);
    }
  });

  it('never repeats the same question twice in a row on a wide pool', () => {
    for (const id of ['g1Match', 'g1Facts', 'g1Compose']) {
      const questions = sessionFor(id, 'intermediate', 3, 40);
      questions.slice(1).forEach((question, index) => {
        expect(`${question.prompt}|${question.answer}`).not.toBe(`${questions[index].prompt}|${questions[index].answer}`);
      });
    }
  });
});

describe('the picture and the answer share the same numbers', () => {
  const all = (task: G1Payload['task'], levels: G1Level[] = G1_LEVELS) =>
    G1_ACTIVITY_SPECS.flatMap((spec) => levels.flatMap((level) => SEEDS.flatMap((seed) => sessionFor(spec.id, level, seed))))
      .filter((question) => payloadOf(question).task === task);

  it('count: the counters drawn are the answer', () => {
    const questions = all('count');
    expect(questions.length).toBeGreaterThan(10);
    for (const question of questions) expect(liveCounters(framesOf(payloadOf(question))!)).toBe(Number(question.answer));
  });

  it('count: ten-frame at the first level, scattered counters at higher levels, never more than 10', () => {
    for (const question of all('count', ['basic'])) {
      const payload = payloadOf(question);
      if (payload.task !== 'count') continue;
      expect(framesOf(payload)![0].bordered).toBe(true);
      expect(payload.cells.length).toBeLessThanOrEqual(5);
    }
    const hard = all('count', ['hard']).map((question) => payloadOf(question));
    expect(hard.some((payload) => payload.task === 'count' && payload.cells.length === 0)).toBe(true);
    for (const payload of hard) expect(payload.task === 'count' && payload.cells.every((cell) => cell >= 0 && cell < 10)).toBe(true);
  });

  it('pickGroup: the option groups include one with exactly the shown number', () => {
    for (const question of all('pickGroup')) {
      const payload = payloadOf(question);
      if (payload.task !== 'pickGroup') continue;
      expect(question.options.filter((option) => Number(option) === payload.n)).toHaveLength(1);
      expect(question.options.every((option) => Number(option) >= 0 && Number(option) <= 10)).toBe(true);
    }
  });

  it('story and draw: the counters left after joining or removing are the result', () => {
    for (const question of [...all('story'), ...all('draw')]) {
      const payload = payloadOf(question);
      if (payload.task !== 'story' && payload.task !== 'draw') continue;
      const first = payload.task === 'story' ? payload.start : payload.a;
      const second = payload.task === 'story' ? payload.change : payload.b;
      const frames = framesOf(payload)!;
      expect(liveCounters(frames)).toBe(evaluate(first, payload.op, second));
      const crossed = frames[0].cells.filter((cell) => cell === 'cross').length;
      expect(crossed).toBe(payload.op === MINUS ? second : 0);
      if (payload.task === 'draw') expect(Number(question.answer)).toBe(liveCounters(frames));
      else expect(question.answer).toBe(`${first} ${payload.op} ${second} = ${evaluate(first, payload.op, second)}`);
    }
  });

  it('story: the other options are true equations that do not tell the shown story', () => {
    for (const question of all('story')) {
      for (const option of question.options) {
        const parsed = parseEquation(option);
        expect(parsed).not.toBeNull();
        expect(evaluate(parsed!.left, parsed!.op, parsed!.right)).toBe(parsed!.result);
      }
    }
  });

  it('parts, compose, make ten: counters plus holes make the whole; holes are the answer', () => {
    for (const question of [...all('compose'), ...all('makeTen', ['basic']), ...all('parts', ['basic'])]) {
      const payload = payloadOf(question);
      const frames = framesOf(payload)!;
      const cells = frames[0].cells;
      const ghosts = cells.filter((cell) => cell === 'ghost').length;
      const live = liveCounters(frames);
      if (payload.task === 'parts' && payload.whole === null) {
        expect(live).toBe(Number(question.answer));
        expect(ghosts).toBe(0);
      } else {
        expect(ghosts).toBe(Number(question.answer));
        expect(live + ghosts).toBe(payload.task === 'makeTen' ? 10 : payload.task === 'compose' || payload.task === 'parts' ? payload.whole : -1);
      }
    }
  });

  it('sequence: exactly one gap, the rest strictly step by one, answer fills the gap', () => {
    for (const question of all('sequence')) {
      const payload = payloadOf(question);
      if (payload.task !== 'sequence') continue;
      expect(payload.items.filter((item) => item === null)).toHaveLength(1);
      const filled = payload.items.map((item) => (item === null ? Number(question.answer) : item));
      filled.slice(1).forEach((value, index) => expect(value - filled[index]).toBe(payload.step));
      expect(Math.min(...filled)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...filled)).toBeLessThanOrEqual(10);
    }
  });

  it('number line: marker, hops and labels stay inside the line, and hops end on the answer', () => {
    const reads = all('lineRead');
    expect(reads.length).toBeGreaterThan(5);
    for (const question of reads) {
      const plan = lineOf(payloadOf(question))!;
      expect(plan.marked).toBe(Number(question.answer));
      expect(plan.marked!).toBeLessThanOrEqual(plan.max);
      if (plan.sparse) {
        expect(tickLabelled(plan, plan.marked!)).toBe(plan.marked === 0 || plan.marked === 5 || plan.marked === plan.max);
        expect(tickLabelled(plan, 5)).toBe(true);
      }
    }
    for (const question of all('lineSolve')) {
      const plan = lineOf(payloadOf(question))!;
      const path = hopPath(plan.hops!.from, plan.hops!.delta);
      expect(path[path.length - 1]).toBe(Number(question.answer));
      expect(Math.min(...path)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...path)).toBeLessThanOrEqual(plan.max);
    }
  });

  it('line tap: only on the short 0..5 line, so every tick is a touch-sized target', () => {
    const taps = all('lineTap');
    expect(taps.length).toBeGreaterThan(0);
    for (const question of taps) {
      const payload = payloadOf(question);
      expect(payload.task === 'lineTap' && payload.max).toBe(5);
      expect(question.options).toEqual(['0', '1', '2', '3', '4', '5']);
    }
    // The 0..10 line is never a row of buttons.
    expect(all('lineRead', ['intermediate', 'hard']).every((question) => payloadOf(question).input !== undefined)).toBe(true);
  });

  it('compare: bigger/smaller never tie; sign questions include equal pairs and use <, = and > only', () => {
    let equalSeen = false;
    for (const question of all('compare')) {
      const payload = payloadOf(question);
      if (payload.task !== 'compare') continue;
      if (payload.mode === 'sign') {
        expect(question.options).toEqual(['<', '=', '>']);
        equalSeen ||= payload.left === payload.right;
        expect(payload.showCounters).toBe(false);
      } else {
        expect(payload.left).not.toBe(payload.right);
        const frames = framesOf(payload);
        if (frames) expect([liveCounters([frames[0]]), liveCounters([frames[1]])]).toEqual([payload.left, payload.right]);
      }
    }
    expect(equalSeen).toBe(true);
  });

  it('family: every line is a true equation of the same three numbers; the odd one out is the only stranger', () => {
    for (const [a, b, whole] of [[1, 2, 3], [4, 3, 7], [5, 5, 10]] as const) {
      for (const [left, op, right, result] of familyEquations([a, b, whole])) {
        expect(evaluate(left, op, right)).toBe(result);
        expect([left, right, result].every((value) => ([a, b, whole] as number[]).includes(value))).toBe(true);
      }
    }
    const odds = all('familyOdd');
    expect(odds.length).toBeGreaterThan(0);
    for (const question of odds) {
      const payload = payloadOf(question);
      if (payload.task !== 'familyOdd') continue;
      const members = payload.equations.filter((text) => text !== question.answer);
      expect(members).toHaveLength(3);
      for (const text of members) expect(deriveAnswer({ ...payload, equations: [text, ...members.filter((m) => m !== text), 'x'] }).length).toBeGreaterThan(0);
    }
  });

  it('doubles, zero and one, use five: the drawing is the expression', () => {
    for (const question of all('doubles')) {
      const payload = payloadOf(question);
      if (payload.task !== 'doubles') continue;
      const frames = framesOf(payload);
      if (payload.kind === 'half') expect(frames).toBeNull();
      else expect(liveCounters(frames!)).toBe(Number(question.answer));
    }
    for (const question of all('zeroOne', ['basic'])) {
      const payload = payloadOf(question);
      if (payload.task !== 'zeroOne') continue;
      expect(liveCounters(framesOf(payload)!)).toBe(Number(question.answer));
    }
    for (const question of all('useFive')) {
      const payload = payloadOf(question);
      if (payload.task !== 'useFive') continue;
      const frames = framesOf(payload)!;
      expect(frames[0].cells.slice(0, 5).every((cell) => cell === 'a')).toBe(true);
      if (payload.kind === 'splitFive') expect(frames[0].cells.filter((cell) => cell === 'ghost')).toHaveLength(Number(question.answer));
      else expect(liveCounters(frames)).toBe(Number(question.answer));
    }
  });
});

describe('ranges per level, and boundary values', () => {
  const numbersIn = (question: G1Question) => {
    const payload = payloadOf(question);
    return [...(payload.expression ?? '').matchAll(/\d+/g)].map((match) => Number(match[0]));
  };

  it('A02 first level stays within 5, the others within 10; subtraction never goes below 0', () => {
    for (const id of ['g1Story', 'g1Parts', 'g1Draw', 'g1LineSolve', 'g1Facts']) {
      for (const seed of SEEDS) {
        for (const question of sessionFor(id, 'basic', seed)) {
          expect(Math.max(...numbersIn(question), Number(question.answer.match(/\d+$/)?.[0] ?? 0))).toBeLessThanOrEqual(5);
        }
        for (const question of sessionFor(id, 'hard', seed)) {
          expect(Math.max(...numbersIn(question))).toBeLessThanOrEqual(10);
        }
      }
    }
  });

  it('make ten: known part 1..9 at the first level, edges 0 and 10 only at the hard level', () => {
    for (const seed of SEEDS) {
      for (const question of sessionFor('g1MakeTen', 'basic', seed)) {
        const payload = payloadOf(question);
        expect(payload.task === 'makeTen' && payload.known >= 1 && payload.known <= 9).toBe(true);
      }
    }
    const edges = SEEDS.flatMap((seed) => sessionFor('g1MakeTen', 'hard', seed, 60)).map((question) => deriveAnswer(payloadOf(question)));
    expect(edges).toContain('0');
    expect(edges).toContain('10');
  });

  it('zero and one: x - 0 = x, x - 1 = x - 1, 0 + x = x, never below 0', () => {
    for (const seed of SEEDS) {
      for (const question of sessionFor('g1ZeroOne', 'hard', seed, 60)) {
        const payload = payloadOf(question);
        if (payload.task !== 'zeroOne') continue;
        const result = Number(question.answer);
        if (payload.k === 0) expect(result).toBe(payload.n);
        else expect(result).toBe(payload.op === '+' ? payload.n + 1 : payload.n - 1);
        expect(result).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('doubles: totals up to 20; near doubles are one more than the double', () => {
    for (const seed of SEEDS) {
      for (const question of sessionFor('g1Doubles', 'hard', seed, 60)) {
        const payload = payloadOf(question);
        if (payload.task !== 'doubles') continue;
        expect(Number(question.answer)).toBeLessThanOrEqual(20);
        if (payload.kind === 'near') expect(Number(question.answer)).toBe(payload.n * 2 + 1);
      }
    }
  });

  it('use five: bridging sums stay within 10 and always start from a number above 5', () => {
    for (const seed of SEEDS) {
      for (const question of sessionFor('g1UseFive', 'hard', seed, 60)) {
        const payload = payloadOf(question);
        if (payload.task !== 'useFive') continue;
        if (payload.kind === 'bridge') {
          expect(payload.a).toBeGreaterThan(5);
          expect(payload.a + payload.b).toBeLessThanOrEqual(10);
        }
        expect(Number(question.answer)).toBeLessThanOrEqual(10);
      }
    }
  });
});

describe('answer checking: equivalent and wrong answers', () => {
  it('accepts stray zeros, spaces and a hyphen for the minus sign', () => {
    expect(checkAnswer('7', '7')).toBe(true);
    expect(checkAnswer('7', ' 07 ')).toBe(true);
    expect(checkAnswer('7', '8')).toBe(false);
    expect(checkAnswer('7', '')).toBe(false);
    expect(checkAnswer('7', '7.0')).toBe(false);
    expect(checkAnswer(`5 ${MINUS} 2 = 3`, '5 - 2 = 3')).toBe(true);
    expect(checkAnswer(`5 ${MINUS} 2 = 3`, '5  -  2 = 3')).toBe(true);
    expect(checkAnswer(`5 ${MINUS} 2 = 3`, '5 + 2 = 7')).toBe(false);
    expect(checkAnswer('<', '<')).toBe(true);
    expect(checkAnswer('<', '>')).toBe(false);
    expect(normaliseAnswer('0')).toBe('0');
  });

  it('a negative or non-integer result is refused at the source', () => {
    expect(() => evaluate(2, MINUS, 5)).toThrow();
    expect(() => evaluate(2.5, '+', 1)).toThrow();
    expect(evaluate(5, MINUS, 5)).toBe(0);
  });

  it('deriveAnswer rejects malformed payloads instead of guessing', () => {
    const base = { input: 'choice', explanation: 'x' } as const;
    expect(() => deriveAnswer({ ...base, task: 'sequence', items: [1, 2, 3], step: 1 })).toThrow();
    expect(() => deriveAnswer({ ...base, task: 'sequence', items: [null, null], step: 1 })).toThrow();
    expect(() => deriveAnswer({ ...base, task: 'parts', whole: 5, a: 2, b: 3, showCounters: false })).toThrow();
    expect(deriveAnswer({ ...base, task: 'sequence', items: [null, 4], step: -1 })).toBe('5');
    expect(deriveAnswer({ ...base, task: 'parts', whole: null, a: 3, b: 4, showCounters: false })).toBe('7');
  });

  it('number options always hold the answer plus distinct near values inside the range', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      for (const answer of [0, 1, 5, 9, 10]) {
        const options = numberOptions(answer, seededRandom(seed), 0, 10);
        expect(options).toContain(String(answer));
        expect(new Set(options).size).toBe(4);
        expect(options.every((option) => Number(option) >= 0 && Number(option) <= 10)).toBe(true);
      }
    }
  });
});

describe('reuse of the Grade 2 facts-to-20 generator', () => {
  it('stays inside the Grade 1 range without changing the Grade 2 generator', () => {
    const random = seededRandom(11);
    for (let index = 0; index < 200; index += 1) {
      const five = gradeOneFact('basic', random);
      expect(Math.max(five.left, five.right, five.answer)).toBeLessThanOrEqual(5);
      const ten = gradeOneFact('intermediate', random);
      expect(Math.max(ten.left, ten.right, ten.answer)).toBeLessThanOrEqual(10);
      expect(ten.answer).toBeGreaterThanOrEqual(0);
    }
    // The Grade 2 'basic' band itself is untouched: it still reaches 10 and never goes above it.
    const grade2 = Array.from({ length: 300 }, () => generateArithmeticExpression(ARITHMETIC_FACTS_TO_20, 'basic', random));
    expect(Math.max(...grade2.map((expression) => expression.answer))).toBeGreaterThan(5);
    expect(Math.max(...grade2.map((expression) => Math.max(expression.left, expression.right, expression.answer)))).toBeLessThanOrEqual(10);
  });
});

describe('the A02 lesson', () => {
  it('has five steps whose solved equations match their pictures', () => {
    expect(G1_LESSON_STEPS).toHaveLength(5);
    for (const step of G1_LESSON_STEPS) {
      const frames = framesOf(step.payload);
      if (step.payload.task === 'story') {
        expect(step.equation.endsWith(`= ${liveCounters(frames!)}`)).toBe(true);
      }
      if (step.payload.task === 'lineSolve') expect(step.equation.endsWith(`= ${deriveAnswer(step.payload)}`)).toBe(true);
    }
  });
});
