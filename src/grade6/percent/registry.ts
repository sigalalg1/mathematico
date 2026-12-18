import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { ofQuantityActivities } from './ofQuantity';
import { whatPercentActivities } from './whatPercent';
import { problemsActivities } from './problems';
import { OF_QUANTITY_LESSON, PROBLEMS_LESSON, WHAT_PERCENT_LESSON } from './lessons';

/**
 * Grade 6 package `percent` (work package WP4): a percent of a quantity, which percent one quantity is of another, and price
 * problems (discount, rise, final and earlier price, the better offer). Practice only, three levels, the same training engine
 * and question view as the Grade 5 decimals and percent. The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by
 * convention; nothing shared needs editing to add a package.
 */

export interface Grade6PercentTopicDefinition {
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

export const GRADE6_PERCENT_TOPICS: Grade6PercentTopicDefinition[] = [
  {
    bookRefs: ['16 pp. 142-159'],
    topic: { id: 'grade6PercentOfQuantity', gradeId: GRADE, enabled: true, path: '/grade/6/percent-of-quantity' },
    titleKey: 'grade6Percent.ofQuantity.title',
    introKey: 'grade6Percent.ofQuantity.listIntro',
    activities: ofQuantityActivities,
    icons: ['▦', '%', '⚡', '▤', '📖'],
    lessons: [OF_QUANTITY_LESSON],
    motif: '%',
  },
  {
    bookRefs: ['16 pp. 142-146', '16 pp. 160-166'],
    topic: { id: 'grade6WhatPercent', gradeId: GRADE, enabled: true, path: '/grade/6/what-percent' },
    titleKey: 'grade6Percent.whatPercent.title',
    introKey: 'grade6Percent.whatPercent.listIntro',
    activities: whatPercentActivities,
    icons: ['?%', '⇄', '<>', '📖'],
    lessons: [WHAT_PERCENT_LESSON],
    motif: '?%',
  },
  {
    bookRefs: ['16 pp. 167-185'],
    topic: { id: 'grade6PercentProblems', gradeId: GRADE, enabled: true, path: '/grade/6/percent-problems' },
    titleKey: 'grade6Percent.problems.title',
    introKey: 'grade6Percent.problems.listIntro',
    activities: problemsActivities,
    icons: ['−%', '+%', '₪', '⟲', '⚖'],
    lessons: [PROBLEMS_LESSON],
    motif: '₪%',
  },
];

function gamesFor(entry: Grade6PercentTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6PercentActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_PERCENT_TOPICS.flatMap((entry) => entry.activities);

export const grade6PercentTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_PERCENT_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'percent',
  topics: GRADE6_PERCENT_TOPICS.map((entry) => entry.topic),
  topicGames: grade6PercentTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_PERCENT_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6PercentActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6PercentTopic(topicId: string | undefined): Grade6PercentTopicDefinition | undefined {
  return GRADE6_PERCENT_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6PercentTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
