import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { divisActivities } from './divis';
import type { G3LessonId } from './lessons';
import { orderActivities } from './order';
import { remainderActivities } from './remainder';
import { tablesActivities } from './tables';
import type { G3Payload } from './types';

/**
 * Registry of the Grade 3 multiplication, division and rules topics (audit rows
 * C01, C02, C05, C06). The shared data files (`topics.ts`, the training
 * registry, the route table, the topic motifs) only spread what is exported
 * here, so another Grade 3 branch can add its own topics without touching these.
 */

export interface Grade3bTopicDefinition {
  /** Curriculum ids from the coverage audit that this topic covers. */
  auditIds: string[];
  topic: Topic;
  titleKey: string;
  /** One-line introduction shown on the activity list. */
  introKey: string;
  lesson: G3LessonId;
  lessonPath: string;
  activities: TrainingActivityDefinition<G3Payload>[];
  /** One glyph per activity, in order. */
  icons: string[];
}

const GRADE = 3;

export const GRADE3B_TOPICS: Grade3bTopicDefinition[] = [
  {
    auditIds: ['C01'],
    topic: { id: 'grade3Tables', gradeId: GRADE, enabled: true, path: '/grade/3/multiplication-tables' },
    titleKey: 'grade3b.tables.title',
    introKey: 'grade3b.tables.listIntro',
    lesson: 'tables',
    lessonPath: '/grade/3/multiplication-tables/lesson',
    activities: tablesActivities,
    icons: ['×', '÷', '0', '⇄', '?'],
  },
  {
    auditIds: ['C02'],
    topic: { id: 'grade3Divisibility', gradeId: GRADE, enabled: true, path: '/grade/3/divisibility-signs' },
    titleKey: 'grade3b.divis.title',
    introKey: 'grade3b.divis.listIntro',
    lesson: 'divis',
    lessonPath: '/grade/3/divisibility-signs/lesson',
    activities: divisActivities,
    icons: ['✓', '⋮', '?', '☝'],
  },
  {
    auditIds: ['C05'],
    topic: { id: 'grade3OrderOfOperations', gradeId: GRADE, enabled: true, path: '/grade/3/order-of-operations' },
    titleKey: 'grade3b.order.title',
    introKey: 'grade3b.order.listIntro',
    lesson: 'order',
    lessonPath: '/grade/3/order-of-operations/lesson',
    activities: orderActivities,
    icons: ['( )', '1', '='],
  },
  {
    auditIds: ['C06'],
    topic: { id: 'grade3Remainder', gradeId: GRADE, enabled: true, path: '/grade/3/division-with-remainder' },
    titleKey: 'grade3b.rem.title',
    introKey: 'grade3b.rem.listIntro',
    lesson: 'remainder',
    lessonPath: '/grade/3/division-with-remainder/lesson',
    activities: remainderActivities,
    icons: ['◔', 'R', '✓', '✎'],
  },
];

export const grade3bTopics: Topic[] = GRADE3B_TOPICS.map((entry) => entry.topic);

/** Glyph shown on each topic card of the Grade 3 page. */
export const grade3bTopicMotifs: Record<string, string> = {
  grade3Tables: '×÷',
  grade3Divisibility: '2·5·10',
  grade3OrderOfOperations: '( )',
  grade3Remainder: 'R',
};

function gamesFor(entry: Grade3bTopicDefinition): Game[] {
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
export const grade3bTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE3B_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade3bActivities: TrainingActivityDefinition<G3Payload>[] = GRADE3B_TOPICS.flatMap((entry) => entry.activities);

export function findGrade3bTopic(topicId: string | undefined): Grade3bTopicDefinition | undefined {
  return GRADE3B_TOPICS.find((entry) => entry.topic.id === topicId);
}
