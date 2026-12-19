import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { divideActivities } from './divide';
import { toDecimalActivities } from './toDecimal';
import { DIVIDE_LESSON, TO_DECIMAL_LESSON } from './lessons';

/**
 * Grade 6 package `decimalDivision` (work package WP6): dividing decimal numbers, and a fraction as a decimal number.
 * Practice only, three levels, the same training engine and question view as the Grade 5 decimals and percent. The Grade 6
 * shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing to add a package.
 */

export interface Grade6DecDivTopicDefinition {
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

export const GRADE6_DEC_DIV_TOPICS: Grade6DecDivTopicDefinition[] = [
  {
    bookRefs: ['17 pp. 140-163'],
    topic: { id: 'grade6DecimalDivide', gradeId: GRADE, enabled: true, path: '/grade/6/decimal-divide' },
    titleKey: 'grade6DecDiv.divide.title',
    introKey: 'grade6DecDiv.divide.listIntro',
    activities: divideActivities,
    icons: ['÷', '⌗', '⇄', '<>', '📖'],
    lessons: [DIVIDE_LESSON],
    motif: '÷.',
  },
  {
    bookRefs: ['17 pp. 164-173'],
    topic: { id: 'grade6FractionToDecimal', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-to-decimal' },
    titleKey: 'grade6DecDiv.toDecimal.title',
    introKey: 'grade6DecDiv.toDecimal.listIntro',
    activities: toDecimalActivities,
    icons: ['½', '1½', '=', '<>', '📖'],
    lessons: [TO_DECIMAL_LESSON],
    motif: '½.',
  },
];

function gamesFor(entry: Grade6DecDivTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6DecDivActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_DEC_DIV_TOPICS.flatMap((entry) => entry.activities);

export const grade6DecDivTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_DEC_DIV_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'decimalDivision',
  topics: GRADE6_DEC_DIV_TOPICS.map((entry) => entry.topic),
  topicGames: grade6DecDivTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_DEC_DIV_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6DecDivActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6DecDivTopic(topicId: string | undefined): Grade6DecDivTopicDefinition | undefined {
  return GRADE6_DEC_DIV_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6DecDivTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
