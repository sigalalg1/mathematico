import { describe, expect, it } from 'vitest';
import { describePartBPackage } from '../../__tests__/partB.helpers';
import { GRADE6_DEC_DIV_TOPICS, grade6DecDivTopicGames, lessonPath } from '../registry';

describePartBPackage({
  label: 'Grade 6 decimal division',
  fragment: 'grade6DecDiv',
  folder: 'decimalDivision',
  ns: 'grade6DecDiv',
  topics: GRADE6_DEC_DIV_TOPICS,
  games: grade6DecDivTopicGames,
  expectedTopicIds: ['grade6DecimalDivide', 'grade6FractionToDecimal'],
  expectedActivityIds: ['g6DdWhole', 'g6DdByDecimal', 'g6DdFamily', 'g6DdCompare', 'g6DdStory', 'g6FtdDivide', 'g6FtdRemainder', 'g6FtdMatch', 'g6FtdCompare', 'g6FtdStory'],
});

describe('Grade 6 decimal division lesson routes', () => {
  it('builds the lesson path from the topic path', () => {
    for (const entry of GRADE6_DEC_DIV_TOPICS) expect(lessonPath(entry, entry.lessons[0].id)).toBe(`${entry.topic.path}/learn/${entry.lessons[0].id}`);
  });
});
