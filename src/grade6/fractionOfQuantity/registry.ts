import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/fractions/types';
import type { Grade6Package } from '../types';
import { ofQuantityActivities } from './ofQuantity';
import { findWholeActivities } from './findWhole';
import { whatFractionActivities } from './whatFraction';
import { FIND_WHOLE_LESSON, OF_QUANTITY_LESSON, WHAT_FRACTION_LESSON } from './lessons';

/**
 * Grade 6 package `fractionOfQuantity` (work package WP3): a fraction of a quantity, finding the whole from a part, and
 * which fraction a part is. Practice only, three levels, the same training engine and question view as the Grade 5
 * fractions. The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing.
 */

export interface Grade6FoqTopicDefinition {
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

export const GRADE6_FOQ_TOPICS: Grade6FoqTopicDefinition[] = [
  {
    bookRefs: ['16 pp. 89-108'],
    topic: { id: 'grade6FractionOfQuantity', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-of-quantity' },
    titleKey: 'grade6Foq.ofQuantity.title',
    introKey: 'grade6Foq.ofQuantity.listIntro',
    activities: ofQuantityActivities,
    icons: ['▭', '×', '÷×', '➖', '📖'],
    lessons: [OF_QUANTITY_LESSON],
    motif: '½',
  },
  {
    bookRefs: ['16 pp. 109-117'],
    topic: { id: 'grade6FractionFindWhole', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-find-whole' },
    titleKey: 'grade6Foq.findWhole.title',
    introKey: 'grade6Foq.findWhole.listIntro',
    activities: findWholeActivities,
    icons: ['▭', '?', '÷×', '✓', '📖'],
    lessons: [FIND_WHOLE_LESSON],
    motif: '?',
  },
  {
    bookRefs: ['16 pp. 118-134'],
    topic: { id: 'grade6WhatFraction', gradeId: GRADE, enabled: true, path: '/grade/6/what-fraction' },
    titleKey: 'grade6Foq.whatFraction.title',
    introKey: 'grade6Foq.whatFraction.listIntro',
    activities: whatFractionActivities,
    icons: ['▭', '÷', '<>', '📖'],
    lessons: [WHAT_FRACTION_LESSON],
    motif: '¾',
  },
];

function gamesFor(entry: Grade6FoqTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6FoqActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_FOQ_TOPICS.flatMap((entry) => entry.activities);

export const grade6FoqTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_FOQ_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'fractionOfQuantity',
  topics: GRADE6_FOQ_TOPICS.map((entry) => entry.topic),
  topicGames: grade6FoqTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_FOQ_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6FoqActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6FoqTopic(topicId: string | undefined): Grade6FoqTopicDefinition | undefined {
  return GRADE6_FOQ_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6FoqTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
