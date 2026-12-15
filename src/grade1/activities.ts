import type { Game, Topic } from '../types';
import type { TrainingActivityDefinition } from '../types/training';
import { G1_RULES_VERSION, G1_LEVELS, sessionRandom, type G1Payload, type G1Question, type Rand } from './common';
import {
  buildComposeSession,
  buildCompareSession,
  buildLineSession,
  buildMatchSession,
  buildSequenceSession,
  type SessionInput,
} from './numbersTo10';
import {
  buildDrawSession,
  buildFactsSession,
  buildFamilySession,
  buildLineSolveSession,
  buildPartsSession,
  buildStorySession,
} from './addSubTo10';
import {
  buildDoublesSession,
  buildMakeTenSession,
  buildUseFiveSession,
  buildZeroOneSession,
} from './basicFacts';

/**
 * Registry of the Grade 1 arithmetic activities of KAN-10 part A01-A03: three
 * topics (numbers to 10, adding and subtracting to 10, basic facts), each a
 * list of training activities that run on the shared practice engine.
 */

export type G1TopicId = 'g1NumbersTo10' | 'g1AddSubTo10' | 'g1BasicFacts';

export interface G1TopicConfig {
  id: G1TopicId;
  slug: string;
  path: string;
  /** The math glyph on the grade page card. */
  motif: string;
  /** A short lesson page exists for this topic. */
  lesson: boolean;
}

const topicPath = (slug: string) => `/grade/1/${slug}`;

export const G1_TOPIC_CONFIGS: G1TopicConfig[] = [
  { id: 'g1NumbersTo10', slug: 'numbers-to-10', path: topicPath('numbers-to-10'), motif: '10', lesson: false },
  { id: 'g1AddSubTo10', slug: 'add-subtract-10', path: topicPath('add-subtract-10'), motif: '+−', lesson: true },
  { id: 'g1BasicFacts', slug: 'basic-facts', path: topicPath('basic-facts'), motif: '5+5', lesson: false },
];

export function g1TopicById(id: string): G1TopicConfig | undefined {
  return G1_TOPIC_CONFIGS.find((topic) => topic.id === id);
}

export const G1_LESSON_SLUG = 'lesson';

interface G1ActivitySpec {
  id: string;
  slug: string;
  topic: G1TopicId;
  icon: string;
  build: (input: SessionInput, rng: Rand) => G1Question[];
}

export const G1_ACTIVITY_SPECS: G1ActivitySpec[] = [
  // A01
  { id: 'g1Match', slug: 'match', topic: 'g1NumbersTo10', icon: '●', build: buildMatchSession },
  { id: 'g1Sequence', slug: 'sequence', topic: 'g1NumbersTo10', icon: '123', build: buildSequenceSession },
  { id: 'g1NumberLine', slug: 'number-line', topic: 'g1NumbersTo10', icon: '↔', build: buildLineSession },
  { id: 'g1Compose', slug: 'compose', topic: 'g1NumbersTo10', icon: '◐', build: buildComposeSession },
  { id: 'g1Compare', slug: 'compare', topic: 'g1NumbersTo10', icon: '<>', build: buildCompareSession },
  // A02
  { id: 'g1Story', slug: 'story', topic: 'g1AddSubTo10', icon: '+−', build: buildStorySession },
  { id: 'g1Parts', slug: 'whole-parts', topic: 'g1AddSubTo10', icon: '◑', build: buildPartsSession },
  { id: 'g1Family', slug: 'fact-family', topic: 'g1AddSubTo10', icon: '△', build: buildFamilySession },
  { id: 'g1Draw', slug: 'draw', topic: 'g1AddSubTo10', icon: '✎', build: buildDrawSession },
  { id: 'g1LineSolve', slug: 'number-line-jumps', topic: 'g1AddSubTo10', icon: '⤻', build: buildLineSolveSession },
  { id: 'g1Facts', slug: 'facts', topic: 'g1AddSubTo10', icon: '=', build: buildFactsSession },
  // A03
  { id: 'g1MakeTen', slug: 'make-ten', topic: 'g1BasicFacts', icon: '10', build: buildMakeTenSession },
  { id: 'g1ZeroOne', slug: 'zero-one', topic: 'g1BasicFacts', icon: '0 1', build: buildZeroOneSession },
  { id: 'g1Doubles', slug: 'doubles', topic: 'g1BasicFacts', icon: '2×', build: buildDoublesSession },
  { id: 'g1UseFive', slug: 'use-five', topic: 'g1BasicFacts', icon: '5', build: buildUseFiveSession },
];

export const G1_ACTIVITY_IDS = G1_ACTIVITY_SPECS.map((spec) => spec.id);

export function g1SpecById(id: string | undefined): G1ActivitySpec | undefined {
  return G1_ACTIVITY_SPECS.find((spec) => spec.id === id);
}

export function g1SpecBySlug(topic: G1TopicId, slug: string | undefined): G1ActivitySpec | undefined {
  return G1_ACTIVITY_SPECS.find((spec) => spec.topic === topic && spec.slug === slug);
}

export function g1ActivityPath(spec: G1ActivitySpec): string {
  const topic = g1TopicById(spec.topic);
  return `${topic?.path ?? ''}/${spec.slug}`;
}

function definitionFor(spec: G1ActivitySpec): TrainingActivityDefinition<G1Payload> {
  const prefix = `g1a.activities.${spec.id}`;
  return {
    id: spec.id,
    i18nPrefix: prefix,
    capabilities: {
      questionCounts: [5, 10, 20],
      defaultQuestionCount: 5,
      difficulties: G1_LEVELS.map((id) => ({
        id,
        labelKey: `training.difficulty.${id}`,
        descriptionKey: `${prefix}.difficulty.${id}`,
      })),
      defaultDifficultyId: 'basic',
      // A timed personal record is not a fit for a six-year-old: practice only.
      supportsChallenge: false,
      challengeQuestionCounts: [],
      paceRecordMinAccuracy: 1,
      rulesVersion: G1_RULES_VERSION,
    },
    generateQuestions: (input) => spec.build({ difficultyId: input.difficultyId, count: input.count }, sessionRandom()),
  };
}

export const grade1A01A03Activities: TrainingActivityDefinition<G1Payload>[] = G1_ACTIVITY_SPECS.map(definitionFor);

export function getGrade1Activity(id: string): TrainingActivityDefinition<G1Payload> | undefined {
  return grade1A01A03Activities.find((activity) => activity.id === id);
}

// --- registry entries (games listing, topics, record links) ------------------------------------

const gamesOf = (topic: G1TopicId): Game[] =>
  G1_ACTIVITY_SPECS.filter((spec) => spec.topic === topic).map((spec) => ({
    id: spec.id,
    enabled: true,
    path: g1ActivityPath(spec),
    nameKey: `g1a.activities.${spec.id}.gameName`,
    descriptionKey: `g1a.activities.${spec.id}.gameDescription`,
    icon: spec.icon,
  }));

export const grade1NumbersTo10Games: Game[] = gamesOf('g1NumbersTo10');
export const grade1AddSubTo10Games: Game[] = gamesOf('g1AddSubTo10');
export const grade1BasicFactsGames: Game[] = gamesOf('g1BasicFacts');
export const grade1A01A03Games: Game[] = [...grade1NumbersTo10Games, ...grade1AddSubTo10Games, ...grade1BasicFactsGames];

export const grade1A01A03Topics: Topic[] = G1_TOPIC_CONFIGS.map((topic) => ({
  id: topic.id,
  gradeId: 1,
  enabled: true,
  path: topic.path,
}));

export const grade1A01A03TopicGames: Record<string, Game[]> = {
  g1NumbersTo10: grade1NumbersTo10Games,
  g1AddSubTo10: grade1AddSubTo10Games,
  g1BasicFacts: grade1BasicFactsGames,
};

export const grade1A01A03TopicMotifs: Record<string, string> = Object.fromEntries(
  G1_TOPIC_CONFIGS.map((topic) => [topic.id, topic.motif]),
);

/** Where each activity's page lives, for record deep links. */
export const grade1A01A03ActivityRoutes: Record<string, string> = Object.fromEntries(
  G1_ACTIVITY_SPECS.map((spec) => [spec.id, g1ActivityPath(spec)]),
);
