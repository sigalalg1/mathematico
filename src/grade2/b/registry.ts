import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { divMeaningActivities } from './div';
import type { G2LessonId } from './lessons';
import { multMeaningActivities } from './mult';
import { tablesActivities } from './tables';
import type { G2Payload } from './types';

/**
 * Registry of the Grade 2 multiplication and division topics (audit rows
 * B05-B08). The shared data files (`topics.ts`, the training registry, the
 * route table, the topic motifs) only spread what is exported here, so another
 * Grade 2 branch can add its own topics without touching these.
 */

export interface Grade2bTopicDefinition {
  /** Curriculum ids from the coverage audit that this topic covers. */
  auditIds: string[];
  topic: Topic;
  titleKey: string;
  /** One-line introduction shown on the activity list. */
  introKey: string;
  lesson: G2LessonId;
  lessonPath: string;
  activities: TrainingActivityDefinition<G2Payload>[];
  /** One glyph per activity, in order. */
  icons: string[];
}

const GRADE = 2;

export const GRADE2B_TOPICS: Grade2bTopicDefinition[] = [
  {
    auditIds: ['B05'],
    topic: { id: 'grade2MultMeaning', gradeId: GRADE, enabled: true, path: '/grade/2/multiplication-meaning' },
    titleKey: 'grade2b.mult.title',
    introKey: 'grade2b.mult.listIntro',
    lesson: 'mult',
    lessonPath: '/grade/2/multiplication-meaning/lesson',
    activities: multMeaningActivities,
    icons: ['⁘', '×', '+', '▦', '↷'],
  },
  {
    auditIds: ['B06', 'B07'],
    topic: { id: 'grade2DivMeaning', gradeId: GRADE, enabled: true, path: '/grade/2/division-meaning' },
    titleKey: 'grade2b.div.title',
    introKey: 'grade2b.div.listIntro',
    lesson: 'div',
    lessonPath: '/grade/2/division-meaning/lesson',
    activities: divMeaningActivities,
    icons: ['÷', '÷', '÷', '△', '?'],
  },
  {
    auditIds: ['B08'],
    topic: { id: 'grade2Tables', gradeId: GRADE, enabled: true, path: '/grade/2/times-tables' },
    titleKey: 'grade2b.tables.title',
    introKey: 'grade2b.tables.listIntro',
    lesson: 'tables',
    lessonPath: '/grade/2/times-tables/lesson',
    activities: tablesActivities,
    icons: ['×', '÷', '…'],
  },
];

export const grade2bTopics: Topic[] = GRADE2B_TOPICS.map((entry) => entry.topic);

/** Glyph shown on each topic card of the Grade 2 page. */
export const grade2bTopicMotifs: Record<string, string> = {
  grade2MultMeaning: '×',
  grade2DivMeaning: '÷',
  grade2Tables: '2·5·10',
};

function gamesFor(entry: Grade2bTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

/** Topic id -> its listed activities (merged into `TOPIC_GAMES`). */
export const grade2bTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE2B_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade2bActivities: TrainingActivityDefinition<G2Payload>[] = GRADE2B_TOPICS.flatMap((entry) => entry.activities);

export function findGrade2bTopic(topicId: string | undefined): Grade2bTopicDefinition | undefined {
  return GRADE2B_TOPICS.find((entry) => entry.topic.id === topicId);
}
