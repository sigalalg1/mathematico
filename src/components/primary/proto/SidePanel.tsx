import type { ReactNode } from 'react';

interface SidePanelProps {
  title: string;
  /** Small lavender badge next to the title (e.g. the grade). */
  badge?: string;
  /** Accessible name of the region. */
  label?: string;
  id?: string;
  children: ReactNode;
}

/** White rounded card used for the settings/summary column beside a list (sticky on wide screens). */
export function SidePanel({ title, badge, label, id, children }: SidePanelProps) {
  return (
    <aside id={id} className="cx-panel cx-side" aria-label={label ?? title}>
      <div className="cx-side-title">
        <h2>{title}</h2>
        {badge && <span className="cx-badge">{badge}</span>}
      </div>
      {children}
    </aside>
  );
}

/** Plain white rounded card (no sticky behaviour). */
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`cx-panel ${className}`.trim()}>{children}</section>;
}
