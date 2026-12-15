import type { ReactNode } from 'react';

/** Layout wrapper of the prototype's filter bar: a search field and grade pills in one wrapping row. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="cx-filterbar">{children}</div>;
}
