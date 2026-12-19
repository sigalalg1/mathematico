import { describe, expect, it } from 'vitest';
import { describePartBPackage } from '../../__tests__/partB.helpers';
import { GRADE6_RATIO_SCALE_TOPICS, grade6RatioScaleTopicGames, lessonPath } from '../registry';

describePartBPackage({
  label: 'Grade 6 ratio and scale',
  fragment: 'grade6RatioScale',
  folder: 'ratioScale',
  ns: 'grade6RatioScale',
  topics: GRADE6_RATIO_SCALE_TOPICS,
  games: grade6RatioScaleTopicGames,
  expectedTopicIds: ['grade6Ratio', 'grade6RatioSplit', 'grade6Scale'],
  expectedActivityIds: [
    'g6RaWrite', 'g6RaSimplify', 'g6RaMissing', 'g6RaBatch', 'g6RaMix',
    'g6RsParts', 'g6RsSplit', 'g6RsFraction', 'g6RsDifference', 'g6RsStory',
    'g6ScConvert', 'g6ScFind', 'g6ScCompare', 'g6ScArea', 'g6ScStory',
  ],
});

describe('Grade 6 ratio and scale lesson routes', () => {
  it('builds the lesson path from the topic path', () => {
    for (const entry of GRADE6_RATIO_SCALE_TOPICS) expect(lessonPath(entry, entry.lessons[0].id)).toBe(`${entry.topic.path}/learn/${entry.lessons[0].id}`);
  });
});
