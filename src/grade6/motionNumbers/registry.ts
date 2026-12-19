import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { motionActivities } from './motion';
import { mixedActivities } from './mixed';
import { multiActivities } from './multi';
import { MIXED_LESSON, MOTION_LESSON, MULTI_LESSON } from './lessons';

/**
 * Grade 6 package `motionNumbers` (work package WP9, without the signed-numbers topic): distance, time and speed, whole numbers, decimals and
 * fractions together, and word problems of several steps. Practice only, three levels, the same training engine and question view as the Grade 5 decimals and percent.
 * The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing.
 */

export interface Grade6MotionNumbersTopicDefinition {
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

export const GRADE6_MOTION_NUMBERS_TOPICS: Grade6MotionNumbersTopicDefinition[] = [
  {
    bookRefs: ['18 pp. 78-100'],
    topic: { id: 'grade6Motion', gradeId: GRADE, enabled: true, path: '/grade/6/motion' },
    titleKey: 'grade6MotionNumbers.motion.title',
    introKey: 'grade6MotionNumbers.motion.listIntro',
    activities: motionActivities,
    icons: ['➜', '⏱', '⚡', '⚖'],
    lessons: [MOTION_LESSON],
    motif: 'km/h',
  },
  {
    bookRefs: ['18 pp. 110-134'],
    topic: { id: 'grade6MixedNumbers', gradeId: GRADE, enabled: true, path: '/grade/6/mixed-numbers' },
    titleKey: 'grade6MotionNumbers.mixed.title',
    introKey: 'grade6MotionNumbers.mixed.listIntro',
    activities: mixedActivities,
    icons: ['<', '＋', '( )', '?'],
    lessons: [MIXED_LESSON],
    motif: '½0.5',
  },
  {
    bookRefs: ['17 pp. 180-203'],
    topic: { id: 'grade6MultiStep', gradeId: GRADE, enabled: true, path: '/grade/6/multi-step' },
    titleKey: 'grade6MotionNumbers.multi.title',
    introKey: 'grade6MotionNumbers.multi.listIntro',
    activities: multiActivities,
    icons: ['①', '②', '③'],
    lessons: [MULTI_LESSON],
    motif: '①②',
  },
];

function gamesFor(entry: Grade6MotionNumbersTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6MotionNumbersActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_MOTION_NUMBERS_TOPICS.flatMap((entry) => entry.activities);

export const grade6MotionNumbersTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_MOTION_NUMBERS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'motionNumbers',
  topics: GRADE6_MOTION_NUMBERS_TOPICS.map((entry) => entry.topic),
  topicGames: grade6MotionNumbersTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_MOTION_NUMBERS_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6MotionNumbersActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6MotionNumbersTopic(topicId: string | undefined): Grade6MotionNumbersTopicDefinition | undefined {
  return GRADE6_MOTION_NUMBERS_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6MotionNumbersTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
