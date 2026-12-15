import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { extraMultActivities, extraOpsActivities } from './extra';
import { multActivities } from './mult';
import { numbersActivities } from './numbers';
import { opsActivities } from './ops';
import type { B8Payload } from './types';

/**
 * Registry of the Grade 2 "book 8" gap-filling topics. The shared data files
 * only spread what is exported here (see docs/grade-2-progress-book8.md).
 */

export interface Grade2Book8TopicDefinition {
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<B8Payload>[];
  /** One glyph per activity, in order. */
  icons: string[];
}

const GRADE = 2;

export const GRADE2BOOK8_TOPICS: Grade2Book8TopicDefinition[] = [
  {
    topic: { id: 'grade2Book8Mult', gradeId: GRADE, enabled: true, path: '/grade/2/book8-mult' },
    titleKey: 'grade2book8.mult.title',
    introKey: 'grade2book8.mult.listIntro',
    activities: [...multActivities, ...extraMultActivities],
    icons: ['Aa', '▭', '▦', '≷', '0·1', '÷?', '⇄'],
  },
  {
    topic: { id: 'grade2Book8Numbers', gradeId: GRADE, enabled: true, path: '/grade/2/book8-numbers' },
    titleKey: 'grade2book8.numbers.title',
    introKey: 'grade2book8.numbers.listIntro',
    activities: numbersActivities,
    icons: ['?5', '6_', 'abc', '⟷', '…', '▦', '?'],
  },
  {
    topic: { id: 'grade2Book8Ops', gradeId: GRADE, enabled: true, path: '/grade/2/book8-ops' },
    titleKey: 'grade2book8.ops.title',
    introKey: 'grade2book8.ops.listIntro',
    activities: [...opsActivities, ...extraOpsActivities],
    icons: ['≷', '+0', '3+', '4?', '+▦', '<?', '●■', '→', '✎', '⇄', '△'],
  },
];

export const grade2Book8Topics: Topic[] = GRADE2BOOK8_TOPICS.map((entry) => entry.topic);

export const grade2Book8TopicMotifs: Record<string, string> = {
  grade2Book8Mult: '×÷',
  grade2Book8Numbers: '1000',
  grade2Book8Ops: '+−',
};

function gamesFor(entry: Grade2Book8TopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade2Book8TopicGames: Record<string, Game[]> = Object.fromEntries(GRADE2BOOK8_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));
export const grade2Book8Activities: TrainingActivityDefinition<B8Payload>[] = GRADE2BOOK8_TOPICS.flatMap((entry) => entry.activities);

export function findGrade2Book8Topic(topicId: string | undefined): Grade2Book8TopicDefinition | undefined {
  return GRADE2BOOK8_TOPICS.find((entry) => entry.topic.id === topicId);
}
