import type { Game, Topic } from '../types';
import type { TrainingCapabilities } from '../types/training';
import { getGrades } from '../data/grades';
import { TOPIC_GAMES, getTopicsForGrade } from '../data/topics';
import { gameNameKey } from '../data/games';
import { getTrainingActivity } from '../training/registry';
import { GRADE1_A04_A07_PATHS } from '../grade1/a04a07/registry';
import { numbersTo20Activity } from '../grade1/a04a07/numbersTo20';
import { addSubTo20Activity } from '../grade1/a04a07/addSubTo20';
import { firstCompoundActivity } from '../grade1/a04a07/firstCompound';
import { wordProblemsActivity } from '../grade1/a04a07/wordProblems';

/**
 * The topic -> activity mapping of the "practice by topic" picker (docs/primary-design/prototype-mapping.md).
 *
 * The prototype's "sub-topic" is a real, playable ACTIVITY inside a topic:
 *  - a topic that lists its activities (`TOPIC_GAMES`): every enabled game with a route, except short lessons
 *    (a lesson is not practice, and has no question count);
 *  - a topic with no listing (its route is itself the practice): one activity, the topic itself. The three
 *    Grade 1 units whose topic page is not the practice screen name their practice route below.
 * A topic with no playable activity, a hidden topic and a disabled topic are never offered.
 */

export interface PickerActivity {
  /** Game id, or the topic id for a single-activity topic. Stable: it is what "last choices" stores. */
  id: string;
  topicId: string;
  /** Route that starts the real practice; licensing gates it exactly like the existing lists. */
  path: string;
  /** i18n key of the activity name. */
  nameKey: string;
  /** Question counts the activity really supports; empty when the practice screen sets its own length. */
  counts: number[];
  /** Count to preselect (10 when allowed, else the activity's own default); null when `counts` is empty. */
  defaultCount: number | null;
  /** The activity runs on the shared training engine, so the existing setup screen offers difficulty and more. */
  hasSetup: boolean;
  /** Difficulty levels the activity offers (same ids/labels as the setup screen); empty when it has none. */
  difficulties: { id: string; labelKey: string }[];
  /** The difficulty the engine starts with; null when `difficulties` is empty. */
  defaultDifficultyId: string | null;
}

export interface PickerTopic {
  id: string;
  gradeId: number;
  nameKey: string;
  descriptionKey: string;
  activities: PickerActivity[];
}

export const PREFERRED_COUNT = 10;

/** Single-activity topics whose practice screen is not the topic route itself, or that run on the training engine. */
const SINGLE_ACTIVITY_TOPICS: Record<string, { path?: string; trainingId?: string }> = {
  grade1NumbersTo20: { trainingId: numbersTo20Activity.id },
  grade1AddSubTo20: { path: GRADE1_A04_A07_PATHS.addSubTo20Practice, trainingId: addSubTo20Activity.id },
  grade1FirstCompound: { trainingId: firstCompoundActivity.id },
  grade1WordProblems: { trainingId: wordProblemsActivity.id },
};

function isLessonPath(path: string): boolean {
  return /\/(learn|lesson)$/.test(path);
}

/** The default count of a picker choice: 10 where the activity allows it, otherwise the activity's own default. */
export function defaultCountFor(capabilities: Pick<TrainingCapabilities, 'questionCounts' | 'defaultQuestionCount'>): number {
  return capabilities.questionCounts.includes(PREFERRED_COUNT) ? PREFERRED_COUNT : capabilities.defaultQuestionCount;
}

function activityFor(topic: Topic, id: string, path: string, nameKey: string, trainingId: string): PickerActivity {
  const capabilities = getTrainingActivity(trainingId)?.capabilities;
  return {
    id,
    topicId: topic.id,
    path,
    nameKey,
    counts: capabilities ? [...capabilities.questionCounts] : [],
    defaultCount: capabilities ? defaultCountFor(capabilities) : null,
    hasSetup: capabilities !== undefined,
    difficulties: capabilities ? capabilities.difficulties.map((option) => ({ id: option.id, labelKey: option.labelKey })) : [],
    defaultDifficultyId: capabilities?.defaultDifficultyId ?? null,
  };
}

function playableGames(games: Game[]): Game[] {
  return games.filter((game) => game.enabled && Boolean(game.path) && !isLessonPath(game.path as string));
}

function activitiesOf(topic: Topic): PickerActivity[] {
  if (!topic.enabled) return [];
  const games = TOPIC_GAMES[topic.id];
  if (games !== undefined) {
    return playableGames(games).map((game) => activityFor(topic, game.id, game.path as string, gameNameKey(game), game.id));
  }
  if (!topic.path) return [];
  const single = SINGLE_ACTIVITY_TOPICS[topic.id];
  return [activityFor(topic, topic.id, single?.path ?? topic.path, `topics.${topic.id}.name`, single?.trainingId ?? topic.id)];
}

/** Topics of a grade (this band) that have at least one really playable activity. */
export function getPickerTopics(gradeId: number): PickerTopic[] {
  return getTopicsForGrade(gradeId)
    .map((topic) => ({
      id: topic.id,
      gradeId: topic.gradeId,
      nameKey: `topics.${topic.id}.name`,
      descriptionKey: `topics.${topic.id}.description`,
      activities: activitiesOf(topic),
    }))
    .filter((topic) => topic.activities.length > 0);
}

/** Grades that have real practice content in this band, ascending. */
export function getPickerGrades(): number[] {
  return getGrades()
    .filter((grade) => grade.enabled && getPickerTopics(grade.id).length > 0)
    .map((grade) => grade.id);
}

/** Resolves a stored/URL choice back to a real topic and activity; undefined when it no longer exists. */
export function findPickerChoice(
  gradeId: number,
  topicId: string | null | undefined,
  activityId: string | null | undefined,
): { topic: PickerTopic; activity: PickerActivity } | undefined {
  const topic = getPickerTopics(gradeId).find((candidate) => candidate.id === topicId);
  if (!topic) return undefined;
  const activity = topic.activities.find((candidate) => candidate.id === activityId) ?? topic.activities[0];
  return { topic, activity };
}

/** Finds the grade/topic/activity of a stored game id (e.g. from the last session), if it is in the picker. */
export function locateActivity(activityId: string): { gradeId: number; topicId: string } | undefined {
  for (const gradeId of getPickerGrades()) {
    for (const topic of getPickerTopics(gradeId)) {
      if (topic.activities.some((activity) => activity.id === activityId)) return { gradeId, topicId: topic.id };
    }
  }
  return undefined;
}

/** Query parameter of /topics that opens the picker on one activity (grade, topic and activity selected). */
export const TOPICS_ACTIVITY_PARAM = 'activity';

/** `/topics?activity=<id>` for an activity that is in the picker; undefined for any other game id. */
export function topicsPathForActivity(activityId: string): string | undefined {
  return locateActivity(activityId) ? `/topics?${TOPICS_ACTIVITY_PARAM}=${encodeURIComponent(activityId)}` : undefined;
}

/** Resolves a requested activity id (from the URL) to its grade and real choice; undefined when unknown. */
export function resolveRequestedActivity(
  activityId: string | null | undefined,
): { gradeId: number; topic: PickerTopic; activity: PickerActivity } | undefined {
  if (!activityId) return undefined;
  const located = locateActivity(activityId);
  if (!located) return undefined;
  const choice = findPickerChoice(located.gradeId, located.topicId, activityId);
  return choice ? { gradeId: located.gradeId, ...choice } : undefined;
}

/** A count the activity really supports: the wanted one when allowed, otherwise the default. null when it has no count control. */
export function resolveCount(activity: PickerActivity, wanted: number | null | undefined): number | null {
  if (activity.counts.length === 0) return null;
  return wanted !== null && wanted !== undefined && activity.counts.includes(wanted) ? wanted : activity.defaultCount;
}

/**
 * Where "start" goes. Training-engine activities start at once with the chosen count (`start=1`, the same
 * query contract the record links use); the others open their own practice page, which has its own length.
 * `difficultyId` (a level the activity really offers) is passed as `difficulty`.
 * `withSetup` opens the existing setup screen instead (count preselected, nothing started).
 */
export function buildStartPath(
  activity: PickerActivity,
  count: number | null,
  options: { withSetup?: boolean; difficultyId?: string | null } = {},
): string {
  if (!activity.hasSetup) return activity.path;
  const params = new URLSearchParams();
  if (count !== null) params.set('count', String(count));
  if (options.difficultyId && activity.difficulties.some((option) => option.id === options.difficultyId)) {
    params.set('difficulty', options.difficultyId);
  }
  if (!options.withSetup) params.set('start', '1');
  const query = params.toString();
  return query ? `${activity.path}?${query}` : activity.path;
}
