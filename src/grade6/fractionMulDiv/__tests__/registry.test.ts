import { describePartBPackage } from '../../__tests__/partB.helpers';
import { GRADE6_FRAC_MULDIV_TOPICS, grade6FracMulDivTopicGames, lessonPath } from '../registry';
import { describe, expect, it } from 'vitest';

describePartBPackage({
  label: 'Grade 6 fraction multiplication and division',
  fragment: 'grade6FracMulDiv',
  folder: 'fractionMulDiv',
  ns: 'grade6FracMulDiv',
  topics: GRADE6_FRAC_MULDIV_TOPICS,
  games: grade6FracMulDivTopicGames,
  expectedTopicIds: ['grade6FractionTimesFraction', 'grade6FractionDivFraction'],
  expectedActivityIds: ['g6FfArea', 'g6FfCompute', 'g6FfMixed', 'g6FfCompare', 'g6FfStory', 'g6FdHowMany', 'g6FdCompute', 'g6FdFactors', 'g6FdMixed', 'g6FdStory'],
});

describe('Grade 6 fraction multiplication and division lesson routes', () => {
  it('builds the lesson path from the topic path', () => {
    for (const entry of GRADE6_FRAC_MULDIV_TOPICS) expect(lessonPath(entry, entry.lessons[0].id)).toBe(`${entry.topic.path}/learn/${entry.lessons[0].id}`);
  });
});
