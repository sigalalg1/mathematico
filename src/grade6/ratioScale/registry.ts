import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { ratioActivities } from './ratio';
import { splitActivities } from './ratioSplit';
import { scaleActivities } from './scale';
import { RATIO_LESSON, SCALE_LESSON, SPLIT_LESSON } from './lessons';

/**
 * Grade 6 package `ratioScale` (work package WP8): ratio, splitting an amount by a ratio, and scale.
 * Practice only, three levels, the same training engine and question view as the Grade 5 decimals and percent. The Grade 6
 * shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing to add a package.
 */

export interface Grade6RatioScaleTopicDefinition {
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

export const GRADE6_RATIO_SCALE_TOPICS: Grade6RatioScaleTopicDefinition[] = [
  {
    bookRefs: ['18 pp. 5-26'],
    topic: { id: 'grade6Ratio', gradeId: GRADE, enabled: true, path: '/grade/6/ratio' },
    titleKey: 'grade6RatioScale.ratio.title',
    introKey: 'grade6RatioScale.ratio.listIntro',
    activities: ratioActivities,
    icons: ['⁚', '÷', '=', '⚖', '📖'],
    lessons: [RATIO_LESSON],
    motif: '⁚',
  },
  {
    bookRefs: ['18 pp. 27-40'],
    topic: { id: 'grade6RatioSplit', gradeId: GRADE, enabled: true, path: '/grade/6/ratio-split' },
    titleKey: 'grade6RatioScale.split.title',
    introKey: 'grade6RatioScale.split.listIntro',
    activities: splitActivities,
    icons: ['▦', '✂', '%', '−', '📖'],
    lessons: [SPLIT_LESSON],
    motif: '✂',
  },
  {
    bookRefs: ['18 pp. 43-71 (no drawing)'],
    topic: { id: 'grade6Scale', gradeId: GRADE, enabled: true, path: '/grade/6/scale' },
    titleKey: 'grade6RatioScale.scale.title',
    introKey: 'grade6RatioScale.scale.listIntro',
    activities: scaleActivities,
    icons: ['🗺', '?', '🔍', '▭', '📖'],
    lessons: [SCALE_LESSON],
    motif: '1:',
  },
];

function gamesFor(entry: Grade6RatioScaleTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6RatioScaleActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_RATIO_SCALE_TOPICS.flatMap((entry) => entry.activities);

export const grade6RatioScaleTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_RATIO_SCALE_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'ratioScale',
  topics: GRADE6_RATIO_SCALE_TOPICS.map((entry) => entry.topic),
  topicGames: grade6RatioScaleTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_RATIO_SCALE_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6RatioScaleActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6RatioScaleTopic(topicId: string | undefined): Grade6RatioScaleTopicDefinition | undefined {
  return GRADE6_RATIO_SCALE_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6RatioScaleTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
