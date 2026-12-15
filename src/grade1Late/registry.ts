import type { Game, Topic } from '../types';
import type { TrainingActivityDefinition } from '../types/training';
import { numbersTo100Activities } from './numbersTo100';
import { wholeTensActivities } from './wholeTens';
import { dataTimeActivities } from './dataTime';
import type { G1Payload } from './types';

/**
 * Registry of the Grade 1 topics A08 (numbers to 100), A09 (whole tens) and
 * A10 (data and time). The shared data files (`topics.ts`, the training
 * registry, the route table) only spread what is exported here, so another
 * Grade 1 branch can add its own topics without touching these.
 */

export interface Grade1LateTopicDefinition {
  /** Curriculum id from the coverage audit. */
  auditId: 'A08' | 'A09' | 'A10';
  topic: Topic;
  /** Where the activities of this topic list their title and the back link. */
  titleKey: string;
  /** One-line introduction shown on the activity list. */
  introKey: string;
  activities: TrainingActivityDefinition<G1Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
}

const GRADE = 1;

export const GRADE1_LATE_TOPICS: Grade1LateTopicDefinition[] = [
  {
    auditId: 'A08',
    topic: { id: 'grade1NumbersTo100', gradeId: GRADE, enabled: true, path: '/grade/1/numbers-to-100' },
    titleKey: 'grade1Late.numbersTo100.title',
    introKey: 'grade1Late.numbersTo100.listIntro',
    activities: numbersTo100Activities,
    icons: ['…', '⊞', '▦', '<'],
  },
  {
    auditId: 'A09',
    topic: { id: 'grade1WholeTens', gradeId: GRADE, enabled: true, path: '/grade/1/whole-tens' },
    titleKey: 'grade1Late.wholeTens.title',
    introKey: 'grade1Late.wholeTens.listIntro',
    activities: wholeTensActivities,
    icons: ['+', '−', '?'],
  },
  {
    auditId: 'A10',
    topic: { id: 'grade1DataTime', gradeId: GRADE, enabled: true, path: '/grade/1/data-time' },
    titleKey: 'grade1Late.dataTime.title',
    introKey: 'grade1Late.dataTime.listIntro',
    activities: dataTimeActivities,
    icons: ['◔', '▥'],
  },
];

export const grade1LateTopics: Topic[] = GRADE1_LATE_TOPICS.map((entry) => entry.topic);

function gamesFor(entry: Grade1LateTopicDefinition): Game[] {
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
export const grade1LateTopicGames: Record<string, Game[]> = Object.fromEntries(
  GRADE1_LATE_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]),
);

export const grade1LateActivities: TrainingActivityDefinition<G1Payload>[] = GRADE1_LATE_TOPICS.flatMap((entry) => entry.activities);

/** Activity id -> route, for "beat this record" links (merged into `recordLink`). */
export const grade1LateActivityRoutes: Record<string, string> = Object.fromEntries(
  GRADE1_LATE_TOPICS.flatMap((entry) => entry.activities.map((activity) => [activity.id, `${entry.topic.path}/${activity.id}`])),
);

export function findGrade1LateTopic(topicId: string | undefined): Grade1LateTopicDefinition | undefined {
  return GRADE1_LATE_TOPICS.find((entry) => entry.topic.id === topicId);
}
