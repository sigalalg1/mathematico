import type { ReactNode } from 'react';

interface SidePanelProps {
  title: string;
  /** Small tinted badge next to the title (e.g. the grade). */
  badge?: string;
  /** Accessible name of the region. */
  label?: string;
  id?: string;
  /** Subject tone (`data-subject`) that tints the panel with the topic's colour. */
  subject?: string;
  children: ReactNode;
}

/** White rounded card used for the settings/summary column beside a list (sticky on wide screens). */
export function SidePanel({ title, badge, label, id, subject, children }: SidePanelProps) {
  return (
    <aside id={id} className="cx-panel cx-side" aria-label={label ?? title} data-subject={subject}>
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
