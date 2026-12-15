import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { distributiveActivities } from './distributive';
import { divisionActivities } from './division';
import { gematriaActivities } from './gematria';
import type { G3LessonId } from './lessons';
import { timeActivities } from './time';
import type { G3Payload } from './types';

/**
 * Registry of the Grade 3 topics of part C: C10 (distributive property), C11
 * (division by one digit), C13 (gematria) and C16 (time). The shared data
 * files (`topics.ts`, the training registry, the route table, the topic
 * motifs) only spread what is exported here, so another Grade 3 branch can
 * add its own topics without touching these.
 */

export interface Grade3cTopicDefinition {
  /** Curriculum ids from the coverage audit that this topic covers. */
  auditIds: string[];
  topic: Topic;
  titleKey: string;
  introKey: string;
  lesson: G3LessonId;
  lessonPath: string;
  activities: TrainingActivityDefinition<G3Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  /** Glyph on the topic card. */
  motif: string;
}

const GRADE = 3;

export const GRADE3C_TOPICS: Grade3cTopicDefinition[] = [
  {
    auditIds: ['C10'],
    topic: { id: 'grade3Distributive', gradeId: GRADE, enabled: true, path: '/grade/3/distributive' },
    titleKey: 'grade3Distributive.title',
    introKey: 'grade3Distributive.listIntro',
    lesson: 'dist',
    lessonPath: '/grade/3/distributive/lesson',
    activities: distributiveActivities,
    icons: ['▥', '?', '✓'],
    motif: '▥',
  },
  {
    auditIds: ['C11'],
    topic: { id: 'grade3DivOneDigit', gradeId: GRADE, enabled: true, path: '/grade/3/division-one-digit' },
    titleKey: 'grade3Division.title',
    introKey: 'grade3Division.listIntro',
    lesson: 'div',
    lessonPath: '/grade/3/division-one-digit/lesson',
    activities: divisionActivities,
    icons: ['÷', '⟌', '=', '✎'],
    motif: '⟌',
  },
  {
    auditIds: ['C13'],
    topic: { id: 'grade3Gematria', gradeId: GRADE, enabled: true, path: '/grade/3/gematria' },
    titleKey: 'grade3Gematria.title',
    introKey: 'grade3Gematria.listIntro',
    lesson: 'gem',
    lessonPath: '/grade/3/gematria/lesson',
    activities: gematriaActivities,
    icons: ['\u05D0', '+', '?'],
    motif: '\u05D0',
  },
  {
    auditIds: ['C16'],
    topic: { id: 'grade3Time', gradeId: GRADE, enabled: true, path: '/grade/3/time' },
    titleKey: 'grade3Time.title',
    introKey: 'grade3Time.listIntro',
    lesson: 'time',
    lessonPath: '/grade/3/time/lesson',
    activities: timeActivities,
    icons: ['◔', '≈', '⇢', '⇄', '▦'],
    motif: '◔',
  },
];

export const grade3cTopics: Topic[] = GRADE3C_TOPICS.map((entry) => entry.topic);

export const grade3cTopicMotifs: Record<string, string> = Object.fromEntries(GRADE3C_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade3cTopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

/** Topic id -> its listed activities (merged into `TOPIC_GAMES`). */
export const grade3cTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE3C_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade3cActivities: TrainingActivityDefinition<G3Payload>[] = GRADE3C_TOPICS.flatMap((entry) => entry.activities);

export function findGrade3cTopic(topicId: string | undefined): Grade3cTopicDefinition | undefined {
  return GRADE3C_TOPICS.find((entry) => entry.topic.id === topicId);
}
