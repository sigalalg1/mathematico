import { describe, expect, it, vi } from 'vitest';
import { generateReviewQuestions, reviewPool } from '../units/addSubReviewQuestions';
import { canonicalAnswer } from '../answers';
import type { SignedQuestion } from '../question';

vi.setConfig({ testTimeout: 120_000 });
const LEVELS = ['basic', 'intermediate', 'advanced'] as const;

describe('mixed review of chapters 7–9', () => {
  for (const level of LEVELS) {
    it(`${level}: draws from all three chapters, deterministically, and every question is gradable`, () => {
      for (let seed = 1; seed <= 40; seed += 1) {
        const a = generateReviewQuestions({ difficulty: level, count: 10, seed });
        const b = generateReviewQuestions({ difficulty: level, count: 10, seed });
        expect(a.map((q) => q.answer)).toEqual(b.map((q) => q.answer));
        const prefixes = new Set(a.map((q) => q.id.split('-')[3]));
        expect(prefixes).toEqual(new Set(['addition', 'subtraction', 'notation']));
        for (const q of a) expect(q.grade?.(canonicalAnswer(q.payload as SignedQuestion))).toBe(true);
      }
    });
    it(`${level}: has families for every chapter in practice and fluency`, () => {
      for (const mode of ['practice', 'challenge'] as const) {
        const pool = reviewPool(level, mode);
        for (const chapter of Object.keys(pool) as (keyof typeof pool)[]) expect(pool[chapter].length).toBeGreaterThan(0);
      }
    });
  }
  it('fluency mode only yields direct numeric or choice answers', () => {
    for (const level of LEVELS) {
      for (const q of generateReviewQuestions({ difficulty: level, count: 20, seed: 5, mode: 'challenge' })) {
        expect(['numeric', 'choice']).toContain(q.payload?.response.type);
      }
    }
  });
});
