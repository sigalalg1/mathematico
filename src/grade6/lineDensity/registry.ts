import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/decimals/types';
import type { Grade6Package } from '../types';
import { lineActivities } from './line';
import { densityActivities } from './density';
import { DENSITY_LESSON, LINE_LESSON } from './lessons';

/**
 * Grade 6 package `lineDensity` (work package WP7): decimals on the number line, and the density of numbers (always another number
 * between two numbers). Practice only, three levels, the same training engine and question view as the Grade 5 decimals and percent.
 * The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing.
 */

export interface Grade6LineDensityTopicDefinition {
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

export const GRADE6_LINE_DENSITY_TOPICS: Grade6LineDensityTopicDefinition[] = [
  {
    bookRefs: ['17 pp. 4-24'],
    topic: { id: 'grade6DecimalLine', gradeId: GRADE, enabled: true, path: '/grade/6/decimal-line' },
    titleKey: 'grade6LineDensity.line.title',
    introKey: 'grade6LineDensity.line.listIntro',
    activities: lineActivities,
    icons: ['⟷', '▮', 'A', '%'],
    lessons: [LINE_LESSON],
    motif: '⟷',
  },
  {
    bookRefs: ['17 pp. 25-33'],
    topic: { id: 'grade6Density', gradeId: GRADE, enabled: true, path: '/grade/6/density' },
    titleKey: 'grade6LineDensity.density.title',
    introKey: 'grade6LineDensity.density.listIntro',
    activities: densityActivities,
    icons: ['⋯', '#', '½'],
    lessons: [DENSITY_LESSON],
    motif: '⋯',
  },
];

function gamesFor(entry: Grade6LineDensityTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6LineDensityActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_LINE_DENSITY_TOPICS.flatMap((entry) => entry.activities);

export const grade6LineDensityTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_LINE_DENSITY_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'lineDensity',
  topics: GRADE6_LINE_DENSITY_TOPICS.map((entry) => entry.topic),
  topicGames: grade6LineDensityTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_LINE_DENSITY_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6LineDensityActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6LineDensityTopic(topicId: string | undefined): Grade6LineDensityTopicDefinition | undefined {
  return GRADE6_LINE_DENSITY_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6LineDensityTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
