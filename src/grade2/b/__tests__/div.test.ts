import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import {
  DIV_MEANING_BUILDERS,
  DIV_MEANING_MAX_TOTAL,
  divisionDistractors,
  equationText,
  falseFamilyEquations,
  familyMembers,
  generateFamily,
  generateMissing,
  isTrueEquation,
} from '../div';
import { isDivisionOf } from '../sentence';
import { LEVELS, forEachQuestion, objectsIn } from './soundness';

describe('B06 division meaning', () => {
  it('builds sound questions for every activity and level', () => {
    for (const build of Object.values(DIV_MEANING_BUILDERS)) forEachQuestion(build, 40, () => undefined);
  });

  it('sharing: no remainders, and the picture shows the same numbers as the answer', () => {
    forEachQuestion(DIV_MEANING_BUILDERS.g2DivShare, 60, (question, level) => {
      const { visual, promptParams } = question.payload!;
      const total = Number(promptParams!.total);
      const parts = Number(promptParams!.parts);
      expect(total % parts).toBe(0);
      expect(total / parts).toBe(Number(question.answer));
      expect(total).toBeLessThanOrEqual(DIV_MEANING_MAX_TOTAL);
      if (level === 'hard') expect(visual.kind).toBe('none');
      else {
        if (visual.kind !== 'share') throw new Error('expected a sharing picture');
        expect([visual.total, visual.parts, visual.per]).toEqual([total, parts, Number(question.answer)]);
        expect(visual.mode).toBe(level === 'basic' ? 'dealt' : 'pile');
        expect(objectsIn(visual)).toBe(total);
      }
    });
  });

  it('grouping: the answer is the number of groups', () => {
    forEachQuestion(DIV_MEANING_BUILDERS.g2DivGroup, 60, (question, level) => {
      const { visual, promptParams } = question.payload!;
      const total = Number(promptParams!.total);
      const per = Number(promptParams!.per);
      expect(total % per).toBe(0);
      expect(total / per).toBe(Number(question.answer));
      expect(total).toBeLessThanOrEqual(DIV_MEANING_MAX_TOTAL);
      if (visual.kind === 'share') {
        expect(visual.mode).toBe(level === 'basic' ? 'grouped' : 'loose');
        expect(visual.total / visual.per).toBe(Number(question.answer));
      }
    });
  });

  it('sentence: the right sentence divides the total by the number in the story; typed spellings are equivalent', () => {
    forEachQuestion(DIV_MEANING_BUILDERS.g2DivSentence, 60, (question, level) => {
      const { promptKey, promptParams } = question.payload!;
      const total = Number(promptParams!.total);
      const divisor = Number(promptKey.endsWith('.share') ? promptParams!.parts : promptParams!.per);
      expect(question.answer).toBe(`${total} ÷ ${divisor}`);
      expect(isDivisionOf(question.answer, total, divisor)).toBe(true);
      if (level === 'hard') {
        expect(question.grade!(`${total} : ${divisor}`)).toBe(true);
        expect(question.grade!(`${total}/${divisor} = ${total / divisor}`)).toBe(true);
        expect(question.grade!(`${divisor} ÷ ${total}`)).toBe(false);
      }
    });
    for (let total = 4; total <= 50; total += 2) expect(divisionDistractors(total, 2)).toHaveLength(3);
  });

  it('fact families have four true members and eight false look-alikes', () => {
    const random = seededRandom(9);
    for (const level of LEVELS) {
      for (let i = 0; i < 40; i += 1) {
        const family = generateFamily(level, random);
        expect(family.a).not.toBe(family.b);
        expect(family.c).toBe(family.a * family.b);
        expect(family.c).toBeLessThanOrEqual(DIV_MEANING_MAX_TOTAL);
        expect(familyMembers(family).every(isTrueEquation)).toBe(true);
        const falses = falseFamilyEquations(family);
        expect(falses.length).toBe(8);
        expect(falses.some(isTrueEquation)).toBe(false);
      }
    }
    expect(equationText({ left: 12, op: '÷', right: 3, result: 4 }, 'result')).toBe('12 ÷ 3 = ?');
  });

  it('family questions: fill from the array, pick the true sentence, write a division', () => {
    forEachQuestion(DIV_MEANING_BUILDERS.g2FactFamily, 50, (question, level) => {
      const { visual, response, explainParams } = question.payload!;
      const a = Number(explainParams!.a);
      const b = Number(explainParams!.b);
      if (level === 'basic') {
        expect(visual).toEqual({ kind: 'array', rows: a, cols: b });
        expect(Number(question.answer)).toBeGreaterThan(0);
      } else if (level === 'intermediate') {
        expect(response).toBe('choice');
        const [left, op, right, , result] = question.answer.split(' ');
        expect(isTrueEquation({ left: Number(left), op: op as '×' | '÷', right: Number(right), result: Number(result) })).toBe(true);
      } else {
        expect(response).toBe('sentence');
        expect(question.grade!(`${a * b} ÷ ${a} = ${b}`)).toBe(true);
        expect(question.grade!(`${a * b} : ${b} = ${a}`)).toBe(true);
        expect(question.grade!(`${a * b} ÷ ${a}`)).toBe(false);
        expect(question.grade!(`${a} × ${b} = ${a * b}`)).toBe(false);
      }
    });
  });

  it('missing factor: the unknown is the right one for each form, products stay small', () => {
    const random = seededRandom(21);
    const seen = new Set<string>();
    for (const level of LEVELS) {
      for (let i = 0; i < 80; i += 1) {
        const m = generateMissing(level, random);
        seen.add(`${level}:${m.form}`);
        expect(m.total).toBe(m.known * m.other);
        expect(m.total).toBeLessThanOrEqual(DIV_MEANING_MAX_TOTAL);
        expect([2, 4, 5, 10]).toContain(m.known);
        if (m.form === 'divisor') expect(m.total / m.answer).toBe(m.other);
        else expect(m.answer).toBe(m.other);
        if (level === 'basic') expect([2, 5, 10]).toContain(m.known);
      }
    }
    expect(seen).toEqual(new Set(['basic:factorSecond', 'basic:quotient', 'intermediate:factorSecond', 'intermediate:factorFirst', 'intermediate:quotient', 'intermediate:divisor', 'hard:factorSecond', 'hard:factorFirst', 'hard:quotient', 'hard:divisor']));
    forEachQuestion(DIV_MEANING_BUILDERS.g2MissingFactor, 40, (question, level) => {
      if (level === 'basic') expect(question.payload!.visual.kind).toBe('array');
      if (level === 'hard') expect(question.grade!(` 0${question.answer} `)).toBe(true);
    });
  });
});
