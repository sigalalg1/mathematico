import { describe, expect, it } from 'vitest';
import { anglesMeasureActivity } from '../anglesMeasureData';
import { assertAngleScaleChallengeIsSound, buildAnglesScaleQuestions } from '../anglesScaleData';
import { createSeededRandom } from '../../../utils/seededRandom';
import type { AngleScaleChallenge } from '../../../types/anglesGrade7';

function generate(seed: number, count = 8) {
  return buildAnglesScaleQuestions({ count, random: createSeededRandom(seed) });
}

describe('two-scale protractor questions (textbook chapter 23)', () => {
  it('is offered as a fourth level of the existing measure activity, with no new game id', () => {
    expect(anglesMeasureActivity.id).toBe('anglesMeasure');
    expect(anglesMeasureActivity.capabilities.difficulties.map((d) => d.id)).toEqual(['basic', 'intermediate', 'advanced', 'scales']);
    const questions = anglesMeasureActivity.generateQuestions({ difficultyId: 'scales', count: 5 });
    expect(questions).toHaveLength(5);
    expect(questions.every((q) => q.payload?.kind === 'scale')).toBe(true);
  });

  it('stays sound across thousands of seeds (all four families)', () => {
    const families = new Set<string>();
    const scales = new Set<string>();
    let total = 0;
    for (let seed = 0; seed < 2500; seed += 1) {
      for (const question of generate(seed)) {
        const challenge = question.payload as AngleScaleChallenge;
        expect(() => assertAngleScaleChallengeIsSound(challenge)).not.toThrow();
        families.add(challenge.family);
        scales.add(challenge.zeroScale);
        total += 1;
      }
    }
    expect(total).toBe(2500 * 8);
    expect([...families].sort()).toEqual(['diagnose', 'read', 'scaleChoice', 'verify']);
    expect([...scales].sort()).toEqual(['inner', 'outer']);
  });

  it('is deterministic for a seed and mixes all families within one session of 5+', () => {
    expect(generate(42).map((q) => q.id + q.answer)).toEqual(generate(42).map((q) => q.id + q.answer));
    for (let seed = 0; seed < 200; seed += 1) {
      const families = new Set(generate(seed, 5).map((q) => (q.payload as AngleScaleChallenge).family));
      expect(families.size).toBeGreaterThanOrEqual(4);
    }
  });

  it('the wrong-scale reading (180 - angle) is always a distinct option in read questions and never the answer', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      for (const question of generate(seed)) {
        const c = question.payload as AngleScaleChallenge;
        if (c.family !== 'read') continue;
        expect(c.options).toContain(String(180 - c.degrees));
        expect(c.answer).toBe(String(c.degrees));
        expect(c.answer).not.toBe(String(180 - c.degrees));
        expect(new Set(c.options).size).toBe(4);
      }
    }
  });

  it('the soundness check rejects a tampered figure or answer', () => {
    const c = generate(7).map((q) => q.payload as AngleScaleChallenge).find((x) => x.family === 'read')!;
    expect(() => assertAngleScaleChallengeIsSound({ ...c, answer: String(c.wrongReading) })).toThrow();
    expect(() => assertAngleScaleChallengeIsSound({ ...c, zeroScale: c.zeroScale === 'inner' ? 'outer' : 'inner' })).toThrow();
    expect(() => assertAngleScaleChallengeIsSound({ ...c, measuredThrough: c.fixedThrough })).toThrow();
  });
});
