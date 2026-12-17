import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/fractions/types';
import type { Grade6Package } from '../types';
import { quotientActivities } from './quotient';
import { timesWholeActivities } from './timesWhole';
import { SHARE_LESSON, TIMES_WHOLE_LESSON } from './lessons';

/**
 * Grade 6 package `fractions` (work package WP1): a fraction as a quotient, and a fraction times a whole number. Practice
 * only, three levels, the same training engine and question view as the Grade 5 fractions. The Grade 6 shell
 * (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing to add a package.
 */

export interface Grade6FractionsTopicDefinition {
  /** Where the scope comes from, for the progress document (book number, printed page range). */
  bookRefs: string[];
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<G5Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  lessons: G5Lesson[];
  /** Glyph on the grade page card. */
  motif: string;
}

const GRADE = 6;

export const GRADE6_FRACTIONS_TOPICS: Grade6FractionsTopicDefinition[] = [
  {
    bookRefs: ['16 pp. 3-28'],
    topic: { id: 'grade6FractionQuotient', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-quotient' },
    titleKey: 'grade6Fractions.quotient.title',
    introKey: 'grade6Fractions.quotient.listIntro',
    activities: quotientActivities,
    icons: ['▤', '÷', '1½', '<>', '📖'],
    lessons: [SHARE_LESSON],
    motif: '÷',
  },
  {
    bookRefs: ['16 pp. 30-38', '16 pp. 65-74'],
    topic: { id: 'grade6FractionTimesWhole', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-times-whole' },
    titleKey: 'grade6Fractions.timesWhole.title',
    introKey: 'grade6Fractions.timesWhole.listIntro',
    activities: timesWholeActivities,
    icons: ['⇢', '×', '1½', '✂', '📖'],
    lessons: [TIMES_WHOLE_LESSON],
    motif: '×',
  },
];

function gamesFor(entry: Grade6FractionsTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6FractionsActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_FRACTIONS_TOPICS.flatMap((entry) => entry.activities);

export const grade6FractionsTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_FRACTIONS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'fractions',
  topics: GRADE6_FRACTIONS_TOPICS.map((entry) => entry.topic),
  topicGames: grade6FractionsTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_FRACTIONS_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6FractionsActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6FractionsTopic(topicId: string | undefined): Grade6FractionsTopicDefinition | undefined {
  return GRADE6_FRACTIONS_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6FractionsTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
