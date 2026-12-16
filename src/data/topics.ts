import type { Game, Topic } from '../types';
import { isGradeInBand } from '../bands/bands';
import { grade1A04A07Topics } from '../grade1/a04a07/registry';
import {
  algebraGames,
  arithmeticFluencyGames,
  coordinateSystemGames,
  decimalPlaceValueGames,
  divisionWithRemainderGames,
  fractionsPart1Games,
  geometryAnglesTrianglesGames,
  geometryGrade7Games,
  geometry4Games,
  multiplicationGames,
  signedNumbersGames,
  simpleFractionsGames,
} from './games';
import { grade1A01A03Topics, grade1A01A03TopicGames } from '../grade1/activities';
import { grade1LateTopicGames, grade1LateTopics } from '../grade1Late/registry';
import { grade1BooksTopicGames, grade1BooksTopics } from '../grade1/books/registry';
import { grade2MeasuresTopicGames, grade2MeasuresTopics } from '../grade2/measures/registry';
import { grade2bTopicGames, grade2bTopics } from '../grade2/b/registry';
import { grade2Book8TopicGames, grade2Book8Topics } from '../grade2/book8/registry';
import { grade2Books57TopicGames, grade2Books57Topics } from '../grade2/books57/registry';
import { grade2ATopicGames, grade2ATopics } from '../grade2/a/registry';
import { grade3bTopicGames, grade3bTopics } from '../grade3/b/registry';
import { grade3cTopicGames, grade3cTopics } from '../grade3/c/registry';
import { grade3ATopicGames, grade3ATopics } from '../grade3/a/registry';
import { grade5FractionsTopicGames, grade5FractionsTopics } from '../grade5/fractions/registry';
import { grade5NumbersTopicGames, grade5NumbersTopics } from '../grade5/numbers/registry';
import { grade5DecTopicGames, grade5DecTopics } from '../grade5/decimals/registry';

export const topics: Topic[] = [
  // Grade 1 arithmetic, KAN-10 part A01-A03 (own file: src/grade1/activities.ts).
  ...grade1A01A03Topics,
  ...grade1A04A07Topics,
  {
    id: 'arithmeticFluency',
    gradeId: 2,
    enabled: true,
    path: '/grade/2/arithmetic-fluency',
  },
  {
    id: 'geometryAnglesTriangles',
    gradeId: 3,
    enabled: true,
    path: '/grade/3/geometry-angles-triangles',
  },
  {
    id: 'divisionWithRemainder',
    gradeId: 4,
    enabled: true,
    hidden: true,
    path: '/grade/4/division-with-remainder',
  },
  {
    id: 'simpleFractions',
    gradeId: 4,
    enabled: true,
    hidden: true,
    path: '/grade/4/simple-fractions',
  },
  {
    id: 'fractionsPart1',
    gradeId: 4,
    enabled: true,
    path: '/grade/4/fractions-part-1',
  },
  {
    id: 'multiplication',
    gradeId: 4,
    enabled: true,
    path: '/grade/4/multiplication',
  },
  {
    id: 'penaltyShootout',
    gradeId: 4,
    enabled: true,
    path: '/grade/4/penalty-shootout',
  },
  {
    id: 'decimalPlaceValue',
    gradeId: 4,
    enabled: true,
    path: '/grade/4/decimal-place-value',
  },
  {
    id: 'geometry4',
    gradeId: 4,
    enabled: true,
    path: '/grade/4/geometry',
  },
  {
    id: 'coordinateSystem',
    gradeId: 7,
    enabled: true,
    path: '/grade/7/coordinate-system',
  },
  {
    id: 'signedNumbers',
    gradeId: 7,
    enabled: true,
    path: '/grade/7/signed-numbers',
  },
  {
    id: 'fractions',
    gradeId: 7,
    enabled: false,
  },
  {
    id: 'geometry',
    gradeId: 7,
    enabled: true,
    path: '/grade/7/geometry',
  },
  {
    id: 'algebraBasics',
    gradeId: 7,
    enabled: true,
    path: '/grade/7/algebra',
  },
  // Grade 1: A08 numbers to 100, A09 whole tens, A10 data and time (see src/grade1Late).
  ...grade1LateTopics,
  ...grade1BooksTopics,
  ...grade2MeasuresTopics,
  ...grade2bTopics,
  ...grade2Book8Topics,
  ...grade2Books57Topics,
  // Grade 2 base arithmetic B01-B04, B09, B10 (see src/grade2/a).
  ...grade2ATopics,
  ...grade3bTopics,
  // Grade 3 part C: C10 distributive, C11 division by one digit, C13 gematria, C16 time (see src/grade3/c).
  ...grade3cTopics,
  ...grade3ATopics,
  ...grade5FractionsTopics,
  ...grade5NumbersTopics,
  ...grade5DecTopics,
];

/** Topics of the grades the active app band serves (all topics when no band is active). */
export function getTopics(): Topic[] {
  return topics.filter((topic) => isGradeInBand(topic.gradeId));
}

/** Topics a student can see for a grade; hidden units stay routable but unlisted. */
export function getTopicsForGrade(gradeId: number): Topic[] {
  return getTopics().filter((topic) => topic.gradeId === gradeId && !topic.hidden);
}

/**
 * Topics that list their activities via a dedicated `Game[]` array (as
 * opposed to a topic whose path routes straight to a single game page, e.g.
 * `penaltyShootout`). Only listed here so `topicHasActivity` can check that
 * the array actually contains a playable game, not just that the topic is
 * flagged enabled.
 */
export const TOPIC_GAMES: Partial<Record<string, Game[]>> = {
  ...grade1A01A03TopicGames,
  arithmeticFluency: arithmeticFluencyGames,
  geometryAnglesTriangles: geometryAnglesTrianglesGames,
  divisionWithRemainder: divisionWithRemainderGames,
  simpleFractions: simpleFractionsGames,
  fractionsPart1: fractionsPart1Games,
  multiplication: multiplicationGames,
  coordinateSystem: coordinateSystemGames,
  signedNumbers: signedNumbersGames,
  algebraBasics: algebraGames,
  decimalPlaceValue: decimalPlaceValueGames,
  geometry: geometryGrade7Games,
  geometry4: geometry4Games,
  ...grade1LateTopicGames,
  ...grade1BooksTopicGames,
  ...grade2MeasuresTopicGames,
  ...grade2bTopicGames,
  ...grade2Book8TopicGames,
  ...grade2Books57TopicGames,
  ...grade2ATopicGames,
  ...grade3bTopicGames,
  ...grade3cTopicGames,
  ...grade3ATopicGames,
  ...grade5FractionsTopicGames,
  ...grade5NumbersTopicGames,
  ...grade5DecTopicGames,
};

function topicHasActivity(topic: Topic): boolean {
  if (!topic.enabled) return false;
  const games = TOPIC_GAMES[topic.id];
  // A topic with no listing array (e.g. one whose path routes straight to a
  // single game page) is playable as soon as it's enabled.
  if (games === undefined) return true;
  return games.some((game) => game.enabled && Boolean(game.path));
}

/** Whether a grade has at least one enabled topic that actually contains a playable activity. */
export function gradeHasContent(gradeId: number): boolean {
  return getTopicsForGrade(gradeId).some(topicHasActivity);
}
