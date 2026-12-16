import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { buildActivities } from './build';
import { groupsActivities } from './groups';
import { lengthActivities } from './length';
import { placeActivities } from './place';
import { timeTableActivities } from './timeTable';
import type { BPayload } from './types';

/**
 * Registry of the Grade 1 "book gaps" topics: the parts of the four Shvilim Grade 1 books that the earlier Grade 1
 * modules left out (length, place and direction words, mixed groups, scattered counting, build-it tasks, time and a
 * small table). The shared data files (`topics.ts`, the training registry, the route table, the topic motifs) only
 * spread what is exported here.
 */

export interface Grade1BooksTopicDefinition {
  /** Book references of the chapters this topic covers, for the progress document. */
  bookRefs: string[];
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<BPayload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  /** Glyph on the grade page card. */
  motif: string;
}

const GRADE = 1;

export const GRADE1_BOOKS_TOPICS: Grade1BooksTopicDefinition[] = [
  {
    bookRefs: ['2-B', '2-C', '3-B', '3-C'],
    topic: { id: 'grade1BooksLength', gradeId: GRADE, enabled: true, path: '/grade/1/length-measure' },
    titleKey: 'grade1Books.length.title',
    introKey: 'grade1Books.length.listIntro',
    activities: lengthActivities,
    icons: ['↔', '⇄', '▭', 'cm', '⚑'],
    motif: '↔',
  },
  {
    bookRefs: ['2-A', '3-A'],
    topic: { id: 'grade1BooksPlace', gradeId: GRADE, enabled: true, path: '/grade/1/place-direction' },
    titleKey: 'grade1Books.place.title',
    introKey: 'grade1Books.place.listIntro',
    activities: placeActivities,
    icons: ['⇅', '⇆', '◎', '⌗'],
    motif: '⇅',
  },
  {
    bookRefs: ['2-D', '2-A (numbers to 20)'],
    topic: { id: 'grade1BooksGroups', gradeId: GRADE, enabled: true, path: '/grade/1/groups-counting' },
    titleKey: 'grade1Books.groups.title',
    introKey: 'grade1Books.groups.listIntro',
    activities: groupsActivities,
    icons: ['◐', '⁘', '✓'],
    motif: '⁘',
  },
  {
    bookRefs: ['1-D', '3-B', '4-B'],
    topic: { id: 'grade1BooksBuild', gradeId: GRADE, enabled: true, path: '/grade/1/build-it' },
    titleKey: 'grade1Books.build.title',
    introKey: 'grade1Books.build.listIntro',
    activities: buildActivities,
    icons: ['▦', '⇢', '▭'],
    motif: '▦',
  },
  {
    bookRefs: ['3-D', '4-E', '3-C (data)'],
    topic: { id: 'grade1BooksTime', gradeId: GRADE, enabled: true, path: '/grade/1/time-days-table' },
    titleKey: 'grade1Books.time.title',
    introKey: 'grade1Books.time.listIntro',
    activities: timeTableActivities,
    icons: ['◔', '⌛', '7', '12', '▤'],
    motif: '◔',
  },
];

export const grade1BooksTopics: Topic[] = GRADE1_BOOKS_TOPICS.map((entry) => entry.topic);

export const grade1BooksTopicMotifs: Record<string, string> = Object.fromEntries(GRADE1_BOOKS_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade1BooksTopicDefinition): Game[] {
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
export const grade1BooksTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE1_BOOKS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade1BooksActivities: TrainingActivityDefinition<BPayload>[] = GRADE1_BOOKS_TOPICS.flatMap((entry) => entry.activities);

export function findGrade1BooksTopic(topicId: string | undefined): Grade1BooksTopicDefinition | undefined {
  return GRADE1_BOOKS_TOPICS.find((entry) => entry.topic.id === topicId);
}
