import { getActiveBand, type BandId } from '../bands/bands';
import { TOPIC_GAMES, getTopics } from '../data/topics';

export interface ActivityLicenseInfo {
  topicId: string;
  gradeId: number;
  topicPath: string | undefined;
  /** Zero-based position among the topic's playable activities, in registry order. */
  index: number;
  free: boolean;
}

let cache: Map<string, ActivityLicenseInfo> | null = null;
let cacheBand: BandId | null = null;

function build(): Map<string, ActivityLicenseInfo> {
  const map = new Map<string, ActivityLicenseInfo>();
  // Only the active band's topics are registered (all of them when no band is active).
  for (const topic of getTopics()) {
    const games = TOPIC_GAMES[topic.id];
    if (!games) continue;
    let index = 0;
    for (const game of games) {
      // Coming-soon entries must not use up a free slot.
      if (!game.enabled || !game.path) continue;
      if (!map.has(game.path)) {
        map.set(game.path, {
          topicId: topic.id,
          gradeId: topic.gradeId,
          topicPath: topic.path,
          index,
          free: game.free === true,
        });
      }
      index += 1;
    }
  }
  return map;
}

/** Looks up an activity route. Paths that are not in a topic's activity list are not licensed (undefined). */
export function getActivityLicenseInfo(path: string): ActivityLicenseInfo | undefined {
  const band = getActiveBand();
  if (cache === null || cacheBand !== band) {
    cache = build();
    cacheBand = band;
  }
  return cache.get(path.length > 1 ? path.replace(/\/+$/, '') : path);
}
