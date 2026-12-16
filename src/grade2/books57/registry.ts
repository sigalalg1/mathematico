import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { factsActivities } from './facts';
import { measuresActivities } from './measures';
import { multActivities } from './mult';
import { numbersActivities } from './numbers';
import { opsActivities } from './ops';
import type { B57Payload } from './types';

/**
 * Registry of the Grade 2 "books 5-7" gap-filling topics (see docs/grade-2-progress-books57.md).
 * The shared data files only spread what is exported here.
 */

export interface Grade2Books57TopicDefinition {
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<B57Payload>[];
  /** One glyph per activity, in order. */
  icons: string[];
}

const GRADE = 2;

export const GRADE2BOOKS57_TOPICS: Grade2Books57TopicDefinition[] = [
  {
    topic: { id: 'grade2Books57Facts', gradeId: GRADE, enabled: true, path: '/grade/2/books57-facts20' },
    titleKey: 'grade2books57.facts.title',
    introKey: 'grade2books57.facts.listIntro',
    activities: factsActivities,
    icons: ['▲▽', '⌒', '−=', '+10', '+▦', '=+='],
  },
  {
    topic: { id: 'grade2Books57Numbers', gradeId: GRADE, enabled: true, path: '/grade/2/books57-numbers' },
    titleKey: 'grade2books57.numbers.title',
    introKey: 'grade2books57.numbers.listIntro',
    activities: numbersActivities,
    icons: ['30·40', '·?', '↦?', '101', '<<'],
  },
  {
    topic: { id: 'grade2Books57Ops', gradeId: GRADE, enabled: true, path: '/grade/2/books57-ops' },
    titleKey: 'grade2books57.ops.title',
    introKey: 'grade2books57.ops.listIntro',
    activities: opsActivities,
    icons: ['100−', '⤻+', '⤺−', '30+5'],
  },
  {
    topic: { id: 'grade2Books57Mult', gradeId: GRADE, enabled: true, path: '/grade/2/books57-mult' },
    titleKey: 'grade2books57.mult.title',
    introKey: 'grade2books57.mult.listIntro',
    activities: multActivities,
    icons: ['▥▥', '▦'],
  },
  {
    topic: { id: 'grade2Books57Measures', gradeId: GRADE, enabled: true, path: '/grade/2/books57-measures' },
    titleKey: 'grade2books57.measures.title',
    introKey: 'grade2books57.measures.listIntro',
    activities: measuresActivities,
    icons: ['cm', '≶', '⌐', '✎', '◷', '24h', '◐', '⏱', '①②'],
  },
];

export const grade2Books57Topics: Topic[] = GRADE2BOOKS57_TOPICS.map((entry) => entry.topic);

export const grade2Books57TopicMotifs: Record<string, string> = {
  grade2Books57Facts: '20',
  grade2Books57Numbers: '200',
  grade2Books57Ops: '100−',
  grade2Books57Mult: '×',
  grade2Books57Measures: 'cm',
};

function gamesFor(entry: Grade2Books57TopicDefinition): Game[] {
  return entry.activities.map((activity, index) => ({
    id: activity.id,
    enabled: true,
    path: `${entry.topic.path}/${activity.id}`,
    nameKey: `${activity.i18nPrefix}.gameName`,
    descriptionKey: `${activity.i18nPrefix}.gameDescription`,
    icon: entry.icons[index],
  }));
}

export const grade2Books57TopicGames: Record<string, Game[]> = Object.fromEntries(GRADE2BOOKS57_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));
export const grade2Books57Activities: TrainingActivityDefinition<B57Payload>[] = GRADE2BOOKS57_TOPICS.flatMap((entry) => entry.activities);

export function findGrade2Books57Topic(topicId: string | undefined): Grade2Books57TopicDefinition | undefined {
  return GRADE2BOOKS57_TOPICS.find((entry) => entry.topic.id === topicId);
}
