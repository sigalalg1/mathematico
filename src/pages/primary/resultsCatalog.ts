import { buildStartPath, getPickerGrades, getPickerTopics, resolveCount, type PickerActivity } from '../../topicsPicker/catalog';
import type { ActivityResolver } from '../../scoreboard/results';

/**
 * Maps stored activity ids to grade/topic and "practice" links, from the same catalog the topic picker uses,
 * so a link here always opens a real practice screen. Built once; the catalog is static.
 */
interface Index {
  byActivity: Map<string, { gradeId: number; topicId: string; activity: PickerActivity }>;
  topicCounts: Record<number, number>;
}

let cached: Index | null = null;

function index(): Index {
  if (cached) return cached;
  const byActivity: Index['byActivity'] = new Map();
  const topicCounts: Record<number, number> = {};
  for (const gradeId of getPickerGrades()) {
    const topics = getPickerTopics(gradeId);
    topicCounts[gradeId] = topics.length;
    for (const topic of topics) {
      for (const activity of topic.activities) {
        if (!byActivity.has(activity.id)) byActivity.set(activity.id, { gradeId, topicId: topic.id, activity });
      }
    }
  }
  cached = { byActivity, topicCounts };
  return cached;
}

export const resolveActivity: ActivityResolver = (gameId) => {
  const found = index().byActivity.get(gameId);
  return found ? { gradeId: found.gradeId, topicId: found.topicId } : undefined;
};

export function gradeTopicCounts(): Record<number, number> {
  return index().topicCounts;
}

/** Route that starts practice for a stored activity id (training-engine activities start at once with a default count). */
export function practicePathFor(gameId: string): string | null {
  const found = index().byActivity.get(gameId);
  if (!found) return null;
  return buildStartPath(found.activity, resolveCount(found.activity, null));
}
