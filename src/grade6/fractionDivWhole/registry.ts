import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/fractions/types';
import type { Grade6Package } from '../types';
import { divWholeActivities } from './divWhole';
import { DIV_WHOLE_LESSON } from './lessons';

/**
 * Grade 6 package `fractionDivWhole` (the remaining part of work package WP1): a fraction divided by a whole number, and a whole
 * number divided by a fraction. Practice only, three levels, the same training engine and question view as the Grade 5
 * fractions. The Grade 6 shell (`src/grade6/registry.ts`) discovers this file by convention.
 */

export interface Grade6DivWholeTopicDefinition {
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

export const GRADE6_DIV_WHOLE_TOPICS: Grade6DivWholeTopicDefinition[] = [
  {
    bookRefs: ['16 pp. 39-64'],
    topic: { id: 'grade6FractionDivWhole', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-div-whole' },
    titleKey: 'grade6DivWhole.divWhole.title',
    introKey: 'grade6DivWhole.divWhole.listIntro',
    activities: divWholeActivities,
    icons: ['🫙', '÷', '∞', '⇄', '📖'],
    lessons: [DIV_WHOLE_LESSON],
    motif: '⅓',
  },
];

function gamesFor(entry: Grade6DivWholeTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6DivWholeActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_DIV_WHOLE_TOPICS.flatMap((entry) => entry.activities);

export const grade6DivWholeTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_DIV_WHOLE_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'fractionDivWhole',
  topics: GRADE6_DIV_WHOLE_TOPICS.map((entry) => entry.topic),
  topicGames: grade6DivWholeTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_DIV_WHOLE_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6DivWholeActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6DivWholeTopic(topicId: string | undefined): Grade6DivWholeTopicDefinition | undefined {
  return GRADE6_DIV_WHOLE_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6DivWholeTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
