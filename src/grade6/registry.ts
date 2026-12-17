import type { Game, Topic } from '../types';
import type { TrainingActivityDefinition } from '../types/training';
import type { Grade6Package } from './types';

/**
 * The aggregate registry of Grade 6. Every package folder (`src/grade6/<package>/registry.ts`) is discovered here, so the
 * shared data files (`topics.ts`, the training registry, the topic motifs) spread these exports once and never change again
 * when a package is added.
 */
const modules = import.meta.glob<{ grade6Package?: Grade6Package }>('./*/registry.ts', { eager: true });

export const grade6Packages: Grade6Package[] = Object.entries(modules)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([, module]) => (module.grade6Package ? [module.grade6Package] : []));

export const grade6Topics: Topic[] = grade6Packages.flatMap((pkg) => pkg.topics);

export const grade6TopicGames: Record<string, Game[]> = Object.assign({}, ...grade6Packages.map((pkg) => pkg.topicGames));

export const grade6TopicMotifs: Record<string, string> = Object.assign({}, ...grade6Packages.map((pkg) => pkg.topicMotifs));

export const grade6Activities: TrainingActivityDefinition<unknown>[] = grade6Packages.flatMap((pkg) => pkg.activities);
