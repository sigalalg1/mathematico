import type { ReactElement } from 'react';
import type { Game, Topic } from '../types';
import type { TrainingActivityDefinition } from '../types/training';

/**
 * What one Grade 6 package (a folder `src/grade6/<package>/`) hands to the Grade 6 shell. A package exports it as
 * `grade6Package` from its `registry.ts`, and its routes as `grade6PackageRoutes` from its `routes.tsx`; the shell
 * (`./registry.ts`, `./routes.tsx`) discovers both with `import.meta.glob`, so adding a package never touches a shared file.
 */
export interface Grade6Package {
  /** The package folder name, e.g. `fractions`. */
  id: string;
  topics: Topic[];
  /** Topic id -> its listed activities (merged into `TOPIC_GAMES`). */
  topicGames: Record<string, Game[]>;
  /** Topic id -> the glyph on its grade page card. */
  topicMotifs: Record<string, string>;
  activities: TrainingActivityDefinition<unknown>[];
}

export type Grade6PackageRoutes = () => ReactElement[];
