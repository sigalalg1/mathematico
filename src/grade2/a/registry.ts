import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { addSub20Activities } from './addSub20';
import { evenOddActivities } from './evenOdd';
import { placeValueActivities } from './placeValue';
import { plainActivities, regroupActivities } from './calc100';
import { to1000Activities } from './numbersTo1000';
import { verticalActivities } from './vertical';
import { ADD_SUB_20_LESSON, EVEN_ODD_LESSON, HUNDREDS_LESSON, PLAIN_LESSON, REGROUP_LESSON, TENS_ONES_LESSON, VERTICAL_LESSON } from './lessons';
import type { G2Lesson, G2Payload } from './types';

/**
 * Registry of the Grade 2 base-arithmetic topics B01-B04, B09 and B10. The shared data files (`topics.ts`, the
 * training registry, the route table, the topic motifs) only spread what is exported here, so the other Grade 2
 * branches can add their own topics without touching these.
 */

export interface Grade2ATopicDefinition {
  /** Curriculum ids from the coverage audit that this topic covers. */
  auditIds: string[];
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<G2Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  lessons: G2Lesson[];
  /** Glyph on the grade page card. */
  motif: string;
}

const GRADE = 2;

export const GRADE2_A_TOPICS: Grade2ATopicDefinition[] = [
  {
    auditIds: ['B01'],
    topic: { id: 'grade2AddSub20', gradeId: GRADE, enabled: true, path: '/grade/2/add-subtract-20' },
    titleKey: 'grade2A.addSub20.title',
    introKey: 'grade2A.addSub20.listIntro',
    activities: addSub20Activities,
    icons: ['?', '2×'],
    lessons: [ADD_SUB_20_LESSON],
    motif: '20',
  },
  {
    auditIds: ['B02'],
    topic: { id: 'grade2PlaceValue', gradeId: GRADE, enabled: true, path: '/grade/2/place-value-even-odd' },
    titleKey: 'grade2A.placeValue.title',
    introKey: 'grade2A.placeValue.listIntro',
    activities: [...placeValueActivities, ...evenOddActivities],
    icons: ['10', '…', '<', '2', '±'],
    lessons: [TENS_ONES_LESSON, EVEN_ODD_LESSON],
    motif: '10 | 2',
  },
  {
    auditIds: ['B03'],
    topic: { id: 'grade2AddSubPlain', gradeId: GRADE, enabled: true, path: '/grade/2/add-subtract-100' },
    titleKey: 'grade2A.addSubPlain.title',
    introKey: 'grade2A.addSubPlain.listIntro',
    activities: plainActivities,
    icons: ['+', '−', '?'],
    lessons: [PLAIN_LESSON],
    motif: '+ −',
  },
  {
    auditIds: ['B04'],
    topic: { id: 'grade2AddSubRegroup', gradeId: GRADE, enabled: true, path: '/grade/2/add-subtract-regroup' },
    titleKey: 'grade2A.regroup.title',
    introKey: 'grade2A.regroup.listIntro',
    activities: regroupActivities,
    icons: ['+', '−', '⇄'],
    lessons: [REGROUP_LESSON],
    motif: '+1',
  },
  {
    auditIds: ['B09'],
    topic: { id: 'grade2NumbersTo1000', gradeId: GRADE, enabled: true, path: '/grade/2/numbers-to-1000' },
    titleKey: 'grade2A.to1000.title',
    introKey: 'grade2A.to1000.listIntro',
    activities: to1000Activities,
    icons: ['100', '…', '<', '▦'],
    lessons: [HUNDREDS_LESSON],
    motif: '1000',
  },
  {
    auditIds: ['B10'],
    topic: { id: 'grade2Vertical', gradeId: GRADE, enabled: true, path: '/grade/2/vertical-calc' },
    titleKey: 'grade2A.vertical.title',
    introKey: 'grade2A.vertical.listIntro',
    activities: verticalActivities,
    icons: ['+', '−', '▯'],
    lessons: [VERTICAL_LESSON],
    motif: '⊕',
  },
];

export const grade2ATopics: Topic[] = GRADE2_A_TOPICS.map((entry) => entry.topic);

export const grade2ATopicMotifs: Record<string, string> = Object.fromEntries(GRADE2_A_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade2ATopicDefinition): Game[] {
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
export const grade2ATopicGames: Record<string, Game[]> = Object.fromEntries(GRADE2_A_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade2AActivities: TrainingActivityDefinition<G2Payload>[] = GRADE2_A_TOPICS.flatMap((entry) => entry.activities);

/** Activity id -> route (for "beat this record" links; practice only here, but kept for symmetry with grade 1). */
export const grade2AActivityRoutes: Record<string, string> = Object.fromEntries(
  GRADE2_A_TOPICS.flatMap((entry) => entry.activities.map((activity) => [activity.id, `${entry.topic.path}/${activity.id}`])),
);

export function findGrade2ATopic(topicId: string | undefined): Grade2ATopicDefinition | undefined {
  return GRADE2_A_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade2ATopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
