import { describe, expect, it } from 'vitest';
import { gradeTopicCounts, practicePathFor, resolveActivity } from '../resultsCatalog';

describe('results catalog mapping', () => {
  it('maps stored activity ids to grade and topic, and unknown ids to nothing', () => {
    expect(resolveActivity('multiplicationTables')).toEqual({ gradeId: 4, topicId: 'multiplication' });
    expect(resolveActivity('arithmeticFactsTo20')).toEqual({ gradeId: 2, topicId: 'arithmeticFluency' });
    expect(resolveActivity('no-such-activity')).toBeUndefined();
    expect(practicePathFor('no-such-activity')).toBeNull();
  });

  it('knows how many playable topics a grade has', () => {
    const counts = gradeTopicCounts();
    expect(counts[2]).toBeGreaterThan(0);
    expect(counts[4]).toBeGreaterThan(0);
  });

  it('builds a real practice path for a known activity', () => {
    expect(practicePathFor('arithmeticFactsTo20')).toContain('/grade/2/arithmetic-fluency');
  });
});
