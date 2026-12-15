import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { addSubActivities } from './addSub';
import { compareActivities } from './compare';
import { lineActivities } from './line';
import { placeActivities } from './place';
import { roundActivities } from './rounding';
import { seqActivities } from './sequence';
import { senseActivities } from './sense';
import { times10Activities } from './times10';
import { LINE_10000_LESSON, PLACE_1000_LESSON, REGROUP_1000_LESSON, RELATIONS_LESSON, ROUND_1000_LESSON, SHIFT_LESSON, STRATEGY_LESSON, THOUSANDS_LESSON, VERTICAL_10000_LESSON, ZERO_BORROW_LESSON } from './lessons';
import type { G3Lesson, G3Payload } from './types';

/**
 * Registry of the Grade 3 place-value and add/subtract topics C03, C04, C07, C08, C09 and C12. The shared data files
 * (`topics.ts`, the training registry, the route table, the topic motifs) only spread what is exported here, so the
 * other Grade 3 branches can add their own topics without touching these.
 */

export interface Grade3ATopicDefinition {
  /** Curriculum ids from the coverage audit that this topic covers. */
  auditIds: string[];
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<G3Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  lessons: G3Lesson[];
  /** Glyph on the grade page card. */
  motif: string;
}

const GRADE = 3;
const [place1000, place10000] = placeActivities;
const [seq1000, seq10000] = seqActivities;
const [compare1000, compare10000] = compareActivities;
const [round1000, round10000] = roundActivities;
const [line1000, line10000] = lineActivities;
const [addSub1000, addSub10000] = addSubActivities;

export const GRADE3_A_TOPICS: Grade3ATopicDefinition[] = [
  {
    auditIds: ['C03'],
    topic: { id: 'grade3NumbersTo1000', gradeId: GRADE, enabled: true, path: '/grade/3/numbers-to-1000' },
    titleKey: 'grade3A.numbers1000.title',
    introKey: 'grade3A.numbers1000.listIntro',
    activities: [place1000, seq1000, compare1000, round1000, line1000],
    icons: ['100', '…', '<', '≈', '↔'],
    lessons: [PLACE_1000_LESSON, ROUND_1000_LESSON],
    motif: '1000',
  },
  {
    auditIds: ['C04'],
    topic: { id: 'grade3AddSub1000', gradeId: GRADE, enabled: true, path: '/grade/3/add-subtract-1000' },
    titleKey: 'grade3A.addSub1000.title',
    introKey: 'grade3A.addSub1000.listIntro',
    activities: addSub1000,
    icons: ['+', '−', '≈', '▯'],
    lessons: [REGROUP_1000_LESSON, ZERO_BORROW_LESSON],
    motif: '+ −',
  },
  {
    auditIds: ['C07'],
    topic: { id: 'grade3NumbersTo10000', gradeId: GRADE, enabled: true, path: '/grade/3/numbers-to-10000' },
    titleKey: 'grade3A.numbers10000.title',
    introKey: 'grade3A.numbers10000.listIntro',
    activities: [place10000, seq10000, compare10000, round10000, line10000],
    icons: ['1000', '…', '<', '≈', '↔'],
    lessons: [THOUSANDS_LESSON, LINE_10000_LESSON],
    motif: '10,000',
  },
  {
    auditIds: ['C08'],
    topic: { id: 'grade3AddSub10000', gradeId: GRADE, enabled: true, path: '/grade/3/add-subtract-10000' },
    titleKey: 'grade3A.addSub10000.title',
    introKey: 'grade3A.addSub10000.listIntro',
    activities: addSub10000,
    icons: ['+', '−', '≈', '▯'],
    lessons: [VERTICAL_10000_LESSON],
    motif: '⊕',
  },
  {
    auditIds: ['C09'],
    topic: { id: 'grade3Times10', gradeId: GRADE, enabled: true, path: '/grade/3/multiply-divide-10-100-1000' },
    titleKey: 'grade3A.times10.title',
    introKey: 'grade3A.times10.listIntro',
    activities: times10Activities,
    icons: ['×10', '÷10', '×20'],
    lessons: [SHIFT_LESSON],
    motif: '×10',
  },
  {
    auditIds: ['C12'],
    topic: { id: 'grade3NumberSense', gradeId: GRADE, enabled: true, path: '/grade/3/number-sense' },
    titleKey: 'grade3A.sense.title',
    introKey: 'grade3A.sense.listIntro',
    activities: senseActivities,
    icons: ['⇄', '≈', '~'],
    lessons: [RELATIONS_LESSON, STRATEGY_LESSON],
    motif: '≈',
  },
];

export const grade3ATopics: Topic[] = GRADE3_A_TOPICS.map((entry) => entry.topic);

export const grade3ATopicMotifs: Record<string, string> = Object.fromEntries(GRADE3_A_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade3ATopicDefinition): Game[] {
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
export const grade3ATopicGames: Record<string, Game[]> = Object.fromEntries(GRADE3_A_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade3AActivities: TrainingActivityDefinition<G3Payload>[] = GRADE3_A_TOPICS.flatMap((entry) => entry.activities);

export function findGrade3ATopic(topicId: string | undefined): Grade3ATopicDefinition | undefined {
  return GRADE3_A_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade3ATopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
