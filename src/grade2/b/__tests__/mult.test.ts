import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { MULT_MEANING_BUILDERS, MULT_MEANING_MAX_PRODUCT, MULT_MEANING_SKILL_IDS, drawOptions, parsePictureKey, pictureKey, repeatedSum, sentenceDistractors } from '../mult';
import { isMultiplicationOf } from '../sentence';
import { LEVELS, forEachQuestion, objectsIn } from './soundness';

describe('B05 multiplication meaning', () => {
  it('builds sound questions for every activity and level', () => {
    for (const id of MULT_MEANING_SKILL_IDS) forEachQuestion(MULT_MEANING_BUILDERS[id], 40, () => undefined);
  });

  it('replays exactly with the same seed and differs with another', () => {
    const build = MULT_MEANING_BUILDERS.g2MultSentence;
    const first = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(5));
    const again = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(5));
    const other = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(6));
    const plain = (qs: typeof first) => JSON.stringify(qs.map((q) => ({ id: q.id, answer: q.answer, options: q.options, payload: q.payload })));
    expect(plain(again)).toBe(plain(first));
    expect(other.map((q) => q.answer)).not.toEqual(first.map((q) => q.answer));
  });

  it('draws the picture from the numbers that make the answer (total)', () => {
    forEachQuestion(MULT_MEANING_BUILDERS.g2MultGroups, 40, (question) => {
      const total = objectsIn(question.payload!.visual);
      expect(total).toBe(Number(question.answer));
      expect(total).toBeLessThanOrEqual(MULT_MEANING_MAX_PRODUCT);
    });
  });

  it('keeps the levels apart: groups, arrays, then typed answers', () => {
    const kinds = (level: string) => new Set(MULT_MEANING_BUILDERS.g2MultGroups({ difficultyId: level, count: 30 }, seededRandom(3)).map((q) => q.payload!.visual.kind));
    expect([...kinds('basic')]).toEqual(['groups']);
    expect([...kinds('intermediate')]).toEqual(['array']);
    expect(kinds('hard')).toEqual(new Set(['groups', 'array']));
    const hard = MULT_MEANING_BUILDERS.g2MultGroups({ difficultyId: 'hard', count: 5 }, seededRandom(1));
    expect(hard.every((q) => q.payload!.response === 'entry')).toBe(true);
  });

  it('sentence from a picture: the sentence matches the drawing, in both orders when typed', () => {
    forEachQuestion(MULT_MEANING_BUILDERS.g2MultSentence, 40, (question, level) => {
      const { visual, response } = question.payload!;
      const [a, b] = question.answer.split(' × ').map(Number);
      if (visual.kind === 'groups') expect([visual.groups, visual.size]).toEqual([a, b]);
      else if (visual.kind === 'array') expect([visual.rows, visual.cols]).toEqual([a, b]);
      else if (visual.kind === 'jumps') expect([visual.total, visual.size]).toEqual([a, b]);
      expect(a * b).toBeLessThanOrEqual(MULT_MEANING_MAX_PRODUCT);
      expect(response).toBe(level === 'hard' ? 'sentence' : 'choice');
      if (response === 'sentence') {
        expect(question.grade!(`${b}x${a}`)).toBe(true);
        expect(question.grade!(`${a} * ${b} = ${a * b}`)).toBe(true);
        expect(question.grade!(`${a} + ${b}`)).toBe(false);
        expect(question.grade!(`${a} × ${b + 1}`)).toBe(false);
      } else {
        // The swapped sentence is equal in value, so it is never offered as a wrong choice.
        if (a !== b) expect(question.options).not.toContain(`${b} × ${a}`);
      }
    });
  });

  it('never offers an equivalent sentence as a distractor', () => {
    for (let count = 2; count <= 5; count += 1) {
      for (let size = 2; size <= 10; size += 1) {
        const wrong = sentenceDistractors(count, size);
        expect(wrong).toHaveLength(3);
        for (const sentence of wrong) expect(isMultiplicationOf(sentence, count, size), `${sentence} vs ${count}x${size}`).toBe(false);
      }
    }
  });

  it('repeated addition: both directions agree with the numbers', () => {
    expect(repeatedSum(3, 4)).toBe('4 + 4 + 4');
    for (const level of LEVELS) {
      for (const q of MULT_MEANING_BUILDERS.g2MultRepeated({ difficultyId: level, count: 30 }, seededRandom(11))) {
        if (level === 'intermediate') {
          const terms = q.answer.split(' + ').map(Number);
          const [count, size] = q.prompt.split(' × ').map(Number);
          expect(terms).toEqual(Array.from({ length: count }, () => size));
        } else {
          const terms = q.prompt.split(' + ').map(Number);
          expect(new Set(terms).size).toBe(1);
          expect(q.answer).toBe(`${terms.length} × ${terms[0]}`);
          if (level === 'hard') expect(q.grade!(`${terms[0]} × ${terms.length}`)).toBe(true);
        }
      }
    }
  });

  it('draw: options are four different pictures of one kind, and the right one is the sentence', () => {
    forEachQuestion(MULT_MEANING_BUILDERS.g2MultDraw, 40, (question, level) => {
      const pictures = question.options.map((key) => parsePictureKey(key)!);
      expect(pictures.every((p) => p !== null)).toBe(true);
      expect(new Set(pictures.map((p) => p.kind)).size).toBe(1);
      const [count, size] = question.prompt.split(' × ').map(Number);
      expect(question.answer).toBe(pictureKey({ kind: pictures[0].kind, count, size }));
      for (const p of pictures) {
        expect(p.count).toBeLessThanOrEqual(6);
        expect(p.size).toBeLessThanOrEqual(6);
      }
      if (level === 'basic') expect(pictures[0].kind).toBe('g');
      if (level === 'intermediate') expect(pictures[0].kind).toBe('a');
    });
    expect(drawOptions('g', 4, 5)).toHaveLength(4);
    expect(parsePictureKey('nope')).toBeNull();
  });

  it('jumps: the landing number is size x jumps, and the line is drawn from the same numbers', () => {
    forEachQuestion(MULT_MEANING_BUILDERS.g2MultJumps, 40, (question, level) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'jumps') throw new Error('expected a number line');
      expect(visual.size * visual.total).toBe(Number(question.answer));
      expect(Number(question.answer)).toBeLessThanOrEqual(MULT_MEANING_MAX_PRODUCT);
      expect(visual.hideEnd).toBe(true);
      expect(visual.drawn).toBe(level === 'basic' ? visual.total : level === 'intermediate' ? 2 : 0);
      expect(question.payload!.promptParams).toEqual({ count: visual.total, size: visual.size });
    });
  });

  it('accepts typed numbers in equivalent spellings', () => {
    const [question] = MULT_MEANING_BUILDERS.g2MultGroups({ difficultyId: 'hard', count: 1 }, seededRandom(2));
    const answer = Number(question.answer);
    expect(question.grade!(` 0${answer} `)).toBe(true);
    expect(question.grade!(String(answer + 1))).toBe(false);
    expect(question.grade!('abc')).toBe(false);
    expect(question.grade!('')).toBe(false);
  });
});
