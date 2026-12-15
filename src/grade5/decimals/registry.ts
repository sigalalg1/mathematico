import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { calcActivity, missingActivity, verticalActivity } from './addSub';
import { compareActivity } from './compare';
import { convertActivity } from './convert';
import { lineActivity } from './line';
import { commonActivity, convertPctActivity, meaningActivity, ofActivity } from './percent';
import { placeActivity } from './place';
import { readActivity } from './read';
import { roundTenthActivity, roundWholeActivity } from './round';
import { seqActivity } from './sequence';
import { storyActivity } from './story';
import { ALIGN_LESSON, COMPARE_LESSON, PERCENT_LESSON, ROUNDING_LESSON, TENTHS_LESSON } from './lessons';
import type { G5Lesson, G5Payload } from './types';

/**
 * Registry of the Grade 5 decimals and percent topics (books 14 and 15 of the "Shvilim Plus" series). The shared
 * data files (`topics.ts`, the training registry, the route table, the topic motifs) only spread what is exported
 * here, so the other Grade 5 branches can add their own topics without touching these.
 */

export interface Grade5DecTopicDefinition {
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

export const GRADE5_DEC_TOPICS: Grade5DecTopicDefinition[] = [
  {
    topic: { id: 'grade5DecimalNumbers', gradeId: GRADE, enabled: true, path: '/grade/5/decimal-numbers' },
    titleKey: 'grade5Dec.numbers.title',
    introKey: 'grade5Dec.numbers.listIntro',
    activities: [readActivity, placeActivity, lineActivity, compareActivity, seqActivity],
    icons: ['0.1', '0.25', '↔', '<', '…'],
    lessons: [TENTHS_LESSON, COMPARE_LESSON],
    motif: '0.1',
  },
  {
    topic: { id: 'grade5DecimalAddSub', gradeId: GRADE, enabled: true, path: '/grade/5/decimals-add-subtract' },
    titleKey: 'grade5Dec.addSub.title',
    introKey: 'grade5Dec.addSub.listIntro',
    activities: [calcActivity, missingActivity, verticalActivity, storyActivity],
    icons: ['+ −', '?', '▯', '₪'],
    lessons: [ALIGN_LESSON],
    motif: '0.5+',
  },
  {
    topic: { id: 'grade5DecimalConvert', gradeId: GRADE, enabled: true, path: '/grade/5/decimals-fractions-rounding' },
    titleKey: 'grade5Dec.convert.title',
    introKey: 'grade5Dec.convert.listIntro',
    activities: [convertActivity, roundWholeActivity, roundTenthActivity],
    icons: ['⇄', '≈', '≈'],
    lessons: [ROUNDING_LESSON],
    motif: '≈',
  },
  {
    topic: { id: 'grade5Percent', gradeId: GRADE, enabled: true, path: '/grade/5/percent' },
    titleKey: 'grade5Dec.percent.title',
    introKey: 'grade5Dec.percent.listIntro',
    activities: [meaningActivity, convertPctActivity, commonActivity, ofActivity],
    icons: ['%', '⇄', '½', '×'],
    lessons: [PERCENT_LESSON],
    motif: '%',
  },
];

export const grade5DecTopics: Topic[] = GRADE5_DEC_TOPICS.map((entry) => entry.topic);

export const grade5DecTopicMotifs: Record<string, string> = Object.fromEntries(GRADE5_DEC_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade5DecTopicDefinition): Game[] {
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
export const grade5DecTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE5_DEC_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade5DecActivities: TrainingActivityDefinition<G5Payload>[] = GRADE5_DEC_TOPICS.flatMap((entry) => entry.activities);

export function findGrade5DecTopic(topicId: string | undefined): Grade5DecTopicDefinition | undefined {
  return GRADE5_DEC_TOPICS.find((entry) => entry.topic.id === topicId);
}

export function lessonPath(entry: Grade5DecTopicDefinition, lessonId: string): string {
  return `${entry.topic.path}/learn/${lessonId}`;
}
