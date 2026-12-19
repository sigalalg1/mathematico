import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { shiftActivities } from './shift';
import { multiplyActivities } from './multiply';
import { MULTIPLY_LESSON, SHIFT_LESSON } from './lessons';

/**
 * Grade 6 package `decimalOps` (work package WP5): multiplying and dividing decimals by 10, 100 and 1,000, and multiplying
 * decimal numbers. Practice only, three levels, the same training engine and question view as the Grade 5 decimals and percent.
 * The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing.
 */

export interface Grade6DecimalOpsTopicDefinition {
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

export const GRADE6_DECIMAL_OPS_TOPICS: Grade6DecimalOpsTopicDefinition[] = [
  {
    bookRefs: ['17 pp. 96-123'],
    topic: { id: 'grade6DecimalShift', gradeId: GRADE, enabled: true, path: '/grade/6/decimal-shift' },
    titleKey: 'grade6DecimalOps.shift.title',
    introKey: 'grade6DecimalOps.shift.listIntro',
    activities: shiftActivities,
    icons: ['×10', '÷10', '📏', '?'],
    lessons: [SHIFT_LESSON],
    motif: '.×10',
  },
  {
    bookRefs: ['17 pp. 124-139'],
    topic: { id: 'grade6DecimalMultiply', gradeId: GRADE, enabled: true, path: '/grade/6/decimal-multiply' },
    titleKey: 'grade6DecimalOps.multiply.title',
    introKey: 'grade6DecimalOps.multiply.listIntro',
    activities: multiplyActivities,
    icons: ['×', '.×.', '▤', '≈'],
    lessons: [MULTIPLY_LESSON],
    motif: '0.×',
  },
];

function gamesFor(entry: Grade6DecimalOpsTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6DecimalOpsActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_DECIMAL_OPS_TOPICS.flatMap((entry) => entry.activities);

export const grade6DecimalOpsTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_DECIMAL_OPS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'decimalOps',
  topics: GRADE6_DECIMAL_OPS_TOPICS.map((entry) => entry.topic),
  topicGames: grade6DecimalOpsTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_DECIMAL_OPS_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6DecimalOpsActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6DecimalOpsTopic(topicId: string | undefined): Grade6DecimalOpsTopicDefinition | undefined {
  return GRADE6_DECIMAL_OPS_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6DecimalOpsTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
