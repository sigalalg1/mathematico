import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G5Lesson, G5Payload } from '../../grade5/fractions/types';
import type { Grade6Package } from '../types';
import { timesFractionActivities } from './timesFraction';
import { divFractionActivities } from './divFraction';
import { HOW_MANY_FIT_LESSON, PART_OF_PART_LESSON } from './lessons';

/**
 * Grade 6 package `fractionMulDiv` (work package WP2): a fraction times a fraction, and a fraction divided by a fraction.
 * Practice only, three levels, the same training engine and question view as the Grade 5 fractions. The Grade 6 shell
 * (`src/grade6/registry.ts`) discovers this file by convention; nothing shared needs editing to add a package.
 */

export interface Grade6FracMulDivTopicDefinition {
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

export const GRADE6_FRAC_MULDIV_TOPICS: Grade6FracMulDivTopicDefinition[] = [
  {
    bookRefs: ['17 pp. 41-60'],
    topic: { id: 'grade6FractionTimesFraction', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-times-fraction' },
    titleKey: 'grade6FracMulDiv.times.title',
    introKey: 'grade6FracMulDiv.times.listIntro',
    activities: timesFractionActivities,
    icons: ['▭', '×', '1½', '<>', '📖'],
    lessons: [PART_OF_PART_LESSON],
    motif: '×',
  },
  {
    bookRefs: ['17 pp. 61-90'],
    topic: { id: 'grade6FractionDivFraction', gradeId: GRADE, enabled: true, path: '/grade/6/fraction-div-fraction' },
    titleKey: 'grade6FracMulDiv.div.title',
    introKey: 'grade6FracMulDiv.div.listIntro',
    activities: divFractionActivities,
    icons: ['🥛', '÷', '?×', '1½', '📖'],
    lessons: [HOW_MANY_FIT_LESSON],
    motif: '÷',
  },
];

function gamesFor(entry: Grade6FracMulDivTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade6FracMulDivActivities: TrainingActivityDefinition<G5Payload>[] = GRADE6_FRAC_MULDIV_TOPICS.flatMap((entry) => entry.activities);

export const grade6FracMulDivTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE6_FRAC_MULDIV_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade6Package: Grade6Package = {
  id: 'fractionMulDiv',
  topics: GRADE6_FRAC_MULDIV_TOPICS.map((entry) => entry.topic),
  topicGames: grade6FracMulDivTopicGames,
  topicMotifs: Object.fromEntries(GRADE6_FRAC_MULDIV_TOPICS.map((entry) => [entry.topic.id, entry.motif])),
  activities: grade6FracMulDivActivities as TrainingActivityDefinition<unknown>[],
};

export function findGrade6FracMulDivTopic(topicId: string | undefined): Grade6FracMulDivTopicDefinition | undefined {
  return GRADE6_FRAC_MULDIV_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade6FracMulDivTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
