import type { ReactElement } from 'react';
import type { Grade6PackageRoutes } from './types';

/** Routes of every Grade 6 package (each `src/grade6/<package>/routes.tsx` exports `grade6PackageRoutes`), spread into the primary route table. */
const modules = import.meta.glob<{ grade6PackageRoutes?: Grade6PackageRoutes }>('./*/routes.tsx', { eager: true });

export function grade6Routes(): ReactElement[] {
  return Object.entries(modules)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, module]) => (module.grade6PackageRoutes ? module.grade6PackageRoutes() : []));
}
