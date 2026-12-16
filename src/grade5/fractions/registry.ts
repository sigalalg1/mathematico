import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { addSubActivities } from './addSub';
import { compareActivities } from './compare';
import { equalActivities } from './equal';
import { reviewActivities } from './review';
import { wordsActivities } from './words';
import { ADD_LESSON, COMMON_LESSON, EQUAL_LESSON, MIXED_LESSON, STORY_LESSON } from './lessons';
import type { G5Lesson, G5Payload } from './types';

/**
 * Registry of the Grade 5 fractions topics (book 14 chapters A-G and a review of the book 13 fractions that the later
 * chapters rely on). The shared data files (`topics.ts`, the training registry, the route table, the topic motifs)
 * only spread what is exported here, so the other Grade 5 branches can add their own topics without touching these.
 */

export interface Grade5FractionsTopicDefinition {
  /** Book references of the chapters this topic covers, for the progress document. */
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

const GRADE = 5;

export const GRADE5_FRACTIONS_TOPICS: Grade5FractionsTopicDefinition[] = [
  {
    bookRefs: ['14A', '14B', '14C', '14D'],
    topic: { id: 'grade5FractionsEqual', gradeId: GRADE, enabled: true, path: '/grade/5/equal-fractions' },
    titleKey: 'grade5Fractions.equal.title',
    introKey: 'grade5Fractions.equal.listIntro',
    activities: equalActivities,
    icons: ['▦', '×', '÷', '⇄'],
    lessons: [EQUAL_LESSON],
    motif: '½',
  },
  {
    bookRefs: ['14E'],
    topic: { id: 'grade5FractionsCompare', gradeId: GRADE, enabled: true, path: '/grade/5/common-denominator' },
    titleKey: 'grade5Fractions.compare.title',
    introKey: 'grade5Fractions.compare.listIntro',
    activities: compareActivities,
    icons: ['≡', '<', '↕'],
    lessons: [COMMON_LESSON],
    motif: '<>',
  },
  {
    bookRefs: ['14F'],
    topic: { id: 'grade5FractionsAddSub', gradeId: GRADE, enabled: true, path: '/grade/5/add-subtract-fractions' },
    titleKey: 'grade5Fractions.addSub.title',
    introKey: 'grade5Fractions.addSub.listIntro',
    activities: addSubActivities,
    icons: ['+', '?', '1½'],
    lessons: [ADD_LESSON],
    motif: '+ −',
  },
  {
    bookRefs: ['14G'],
    topic: { id: 'grade5FractionsWords', gradeId: GRADE, enabled: true, path: '/grade/5/fraction-word-problems' },
    titleKey: 'grade5Fractions.words.title',
    introKey: 'grade5Fractions.words.listIntro',
    activities: wordsActivities,
    icons: ['📖', '⚖', '#'],
    lessons: [STORY_LESSON],
    motif: '📖',
  },
  {
    bookRefs: ['13A (review)'],
    topic: { id: 'grade5FractionsReview', gradeId: GRADE, enabled: true, path: '/grade/5/fractions-review' },
    titleKey: 'grade5Fractions.review.title',
    introKey: 'grade5Fractions.review.listIntro',
    activities: reviewActivities,
    icons: ['1½', '+', '×', '÷'],
    lessons: [MIXED_LESSON],
    motif: '1½',
  },
];

export const grade5FractionsTopics: Topic[] = GRADE5_FRACTIONS_TOPICS.map((entry) => entry.topic);

export const grade5FractionsTopicMotifs: Record<string, string> = Object.fromEntries(GRADE5_FRACTIONS_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade5FractionsTopicDefinition): Game[] {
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
export const grade5FractionsTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE5_FRACTIONS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade5FractionsActivities: TrainingActivityDefinition<G5Payload>[] = GRADE5_FRACTIONS_TOPICS.flatMap((entry) => entry.activities);

export function findGrade5FractionsTopic(topicId: string | undefined): Grade5FractionsTopicDefinition | undefined {
  return GRADE5_FRACTIONS_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade5FractionsTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
