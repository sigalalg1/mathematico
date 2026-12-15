import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { lengthActivities } from './length';
import { timeActivities } from './time';
import type { G2Payload } from './types';

/**
 * Registry of the Grade 2 measures topics B11 (length) and B14 (time). The
 * shared data files (`topics.ts`, the training registry, the route table, the
 * topic motifs) only spread what is exported here, so another Grade 2 branch
 * can add its own topics without touching these.
 */

export interface Grade2MeasuresTopicDefinition {
  /** Curriculum id from the coverage audit. */
  auditId: 'B11' | 'B14';
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<G2Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  /** Glyph on the topic card. */
  motif: string;
}

const GRADE = 2;

export const GRADE2_MEASURES_TOPICS: Grade2MeasuresTopicDefinition[] = [
  {
    auditId: 'B11',
    topic: { id: 'grade2Length', gradeId: GRADE, enabled: true, path: '/grade/2/length' },
    titleKey: 'grade2Length.title',
    introKey: 'grade2Length.listIntro',
    activities: lengthActivities,
    icons: ['⇔', '┣', 'm', '+'],
    motif: '↔',
  },
  {
    auditId: 'B14',
    topic: { id: 'grade2Time', gradeId: GRADE, enabled: true, path: '/grade/2/time' },
    titleKey: 'grade2Time.title',
    introKey: 'grade2Time.listIntro',
    activities: timeActivities,
    icons: ['◔', '≈', '⇢', '▦'],
    motif: '◔',
  },
];

export const grade2MeasuresTopics: Topic[] = GRADE2_MEASURES_TOPICS.map((entry) => entry.topic);

export const grade2MeasuresTopicMotifs: Record<string, string> = Object.fromEntries(GRADE2_MEASURES_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade2MeasuresTopicDefinition): Game[] {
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
export const grade2MeasuresTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE2_MEASURES_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade2MeasuresActivities: TrainingActivityDefinition<G2Payload>[] = GRADE2_MEASURES_TOPICS.flatMap((entry) => entry.activities);

export function findGrade2MeasuresTopic(topicId: string | undefined): Grade2MeasuresTopicDefinition | undefined {
  return GRADE2_MEASURES_TOPICS.find((entry) => entry.topic.id === topicId);
}
