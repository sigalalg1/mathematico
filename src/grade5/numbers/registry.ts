import type { Game, Topic } from '../../types';
import type { TrainingActivityDefinition } from '../../types/training';
import { averageActivities } from './average';
import { addSubActivities, colMulActivities, compareProblemActivities, decimalActivities } from './book13';
import { bigActivities } from './bigNumbers';
import { divisionActivities } from './division';
import { orderActivities } from './order';
import { primeActivities } from './primes';
import { romanActivities } from './roman';
import { times10Activities } from './times10';
import { timeActivities } from './time';
import { wordActivities } from './words';
import type { G5Payload } from './types';

/**
 * Registry of the Grade 5 natural-numbers topics. The shared data files (`topics.ts`, the training registry, the route
 * table, the topic motifs) only spread what is exported here, so other Grade 5 branches add their own topics without
 * touching these.
 */

export interface Grade5NumbersTopicDefinition {
  /** Book and pages the scope was checked against (see docs/grade-5-progress-numbers.md). */
  source: string;
  topic: Topic;
  titleKey: string;
  introKey: string;
  activities: TrainingActivityDefinition<G5Payload>[];
  /** One glyph per activity, in order, for the tile listing. */
  icons: string[];
  /** Glyph on the grade page card. */
  motif: string;
}

const GRADE = 5;

export const GRADE5_NUMBERS_TOPICS: Grade5NumbersTopicDefinition[] = [
  {
    source: 'book 13 pp. 110-113 (printed)',
    topic: { id: 'grade5DecimalStructure', gradeId: GRADE, enabled: true, path: '/grade/5/decimal-structure' },
    titleKey: 'grade5N.decimal.title',
    introKey: 'grade5N.decimal.listIntro',
    activities: decimalActivities,
    icons: ['3·10⁶', '2', '±1'],
    motif: '10⁶',
  },
  {
    source: 'book 13 pp. 121-123 (printed)',
    topic: { id: 'grade5ColAddSub', gradeId: GRADE, enabled: true, path: '/grade/5/column-add-subtract' },
    titleKey: 'grade5N.colAddSub.title',
    introKey: 'grade5N.colAddSub.listIntro',
    activities: addSubActivities,
    icons: ['+', '−', '?'],
    motif: '+ −',
  },
  {
    source: 'book 13 pp. 139-141 (printed)',
    topic: { id: 'grade5ColMultiply', gradeId: GRADE, enabled: true, path: '/grade/5/column-multiplication' },
    titleKey: 'grade5N.colMul.title',
    introKey: 'grade5N.colMul.listIntro',
    activities: colMulActivities,
    icons: ['×', '≈', '×·×'],
    motif: '×',
  },
  {
    source: 'book 13 pp. 165-166 (printed)',
    topic: { id: 'grade5CompareProblems', gradeId: GRADE, enabled: true, path: '/grade/5/comparison-problems' },
    titleKey: 'grade5N.compare.title',
    introKey: 'grade5N.compare.listIntro',
    activities: compareProblemActivities,
    icons: ['(a,b)', '×k'],
    motif: '⇄',
  },
  {
    source: 'book 15 pp. 26-45',
    topic: { id: 'grade5LongDivision', gradeId: GRADE, enabled: true, path: '/grade/5/long-division' },
    titleKey: 'grade5N.division.title',
    introKey: 'grade5N.division.listIntro',
    activities: divisionActivities,
    icons: ['÷', '÷÷', '✓'],
    motif: '÷',
  },
  {
    source: 'book 15 pp. 10-12',
    topic: { id: 'grade5Times10', gradeId: GRADE, enabled: true, path: '/grade/5/multiply-divide-10-100-1000' },
    titleKey: 'grade5N.times10.title',
    introKey: 'grade5N.times10.listIntro',
    activities: times10Activities,
    icons: ['×10', '÷10', '×40', '÷='],
    motif: '×10',
  },
  {
    source: 'book 15 pp. 46-53',
    topic: { id: 'grade5OrderOps', gradeId: GRADE, enabled: true, path: '/grade/5/order-of-operations' },
    titleKey: 'grade5N.order.title',
    introKey: 'grade5N.order.listIntro',
    activities: orderActivities,
    icons: ['( )', '1.', '+−', '(·)'],
    motif: '( )',
  },
  {
    source: 'book 15 p. 39 and the practice that follows (needs verification of the page range)',
    topic: { id: 'grade5Primes', gradeId: GRADE, enabled: true, path: '/grade/5/primes-factors' },
    titleKey: 'grade5N.primes.title',
    introKey: 'grade5N.primes.listIntro',
    activities: primeActivities,
    icons: ['2', '×', '{ }', '#'],
    motif: '2·3',
  },
  {
    source: 'book 15 pp. 117-155 (pp. 118-120, 134-135, 151-153 viewed)',
    topic: { id: 'grade5Average', gradeId: GRADE, enabled: true, path: '/grade/5/average-median' },
    titleKey: 'grade5N.average.title',
    introKey: 'grade5N.average.listIntro',
    activities: averageActivities,
    icons: ['x̄', '▮', '?', '✓'],
    motif: 'x̄',
  },
  {
    source: 'book 15 pp. 6-9 (book 13 is the fractions book, not natural numbers)',
    topic: { id: 'grade5BigNumbers', gradeId: GRADE, enabled: true, path: '/grade/5/big-numbers' },
    titleKey: 'grade5N.big.title',
    introKey: 'grade5N.big.listIntro',
    activities: bigActivities,
    icons: ['1,000,000', '<', '≈', '~'],
    motif: '10⁶',
  },
  {
    source: 'book 14 pp. 115-126',
    topic: { id: 'grade5Roman', gradeId: GRADE, enabled: true, path: '/grade/5/roman-numerals' },
    titleKey: 'grade5N.roman.title',
    introKey: 'grade5N.roman.listIntro',
    activities: romanActivities,
    icons: ['XIV', '14', '+', '…'],
    motif: 'XIV',
  },
  {
    source: 'book 15 pp. 54-58',
    topic: { id: 'grade5TimeCalc', gradeId: GRADE, enabled: true, path: '/grade/5/time-calculations' },
    titleKey: 'grade5N.time.title',
    introKey: 'grade5N.time.listIntro',
    activities: timeActivities,
    icons: ['⏱', '+', '24'],
    motif: '◔',
  },
  {
    source: 'book 13 pp. 170-199 (printed): review, two-step and multi-step problems',
    topic: { id: 'grade5WordProblems', gradeId: GRADE, enabled: true, path: '/grade/5/word-problems' },
    titleKey: 'grade5N.words.title',
    introKey: 'grade5N.words.listIntro',
    activities: wordActivities,
    icons: ['A', '2', '3+'],
    motif: '✎',
  },
];

export const grade5NumbersTopics: Topic[] = GRADE5_NUMBERS_TOPICS.map((entry) => entry.topic);

export const grade5NumbersTopicMotifs: Record<string, string> = Object.fromEntries(GRADE5_NUMBERS_TOPICS.map((entry) => [entry.topic.id, entry.motif]));

function gamesFor(entry: Grade5NumbersTopicDefinition): Game[] {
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
export const grade5NumbersTopicGames: Record<string, Game[]> = Object.fromEntries(GRADE5_NUMBERS_TOPICS.map((entry) => [entry.topic.id, gamesFor(entry)]));

export const grade5NumbersActivities: TrainingActivityDefinition<G5Payload>[] = GRADE5_NUMBERS_TOPICS.flatMap((entry) => entry.activities);

export function findGrade5NumbersTopic(topicId: string | undefined): Grade5NumbersTopicDefinition | undefined {
  return GRADE5_NUMBERS_TOPICS.find((entry) => entry.topic.id === topicId);
}
