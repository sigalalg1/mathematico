import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type RouteCardTone = 'teal' | 'orange' | 'lime';

interface RouteCardProps {
  title: string;
  description: string;
  tone: RouteCardTone;
  /** Decorative artwork shown in the coloured panel. */
  art: ReactNode;
  actionLabel: string;
  /** Destination. Omit together with `soon` for a card that is not available yet. */
  to?: string;
  /** Not built yet: shown disabled with a "coming soon" tag and never as a link. */
  soon?: boolean;
  soonLabel?: string;
  /** Visually emphasised action (the main entry). */
  primary?: boolean;
  testId?: string;
}

/**
 * Entry card of the primary home (prototype "route-card"): artwork panel, title,
 * one line of copy and one action. A card without a working route is rendered
 * as a disabled block, so it can never be mistaken for a link.
 */
export function RouteCard({ title, description, tone, art, actionLabel, to, soon = false, soonLabel, primary = false, testId }: RouteCardProps) {
  const available = Boolean(to) && !soon;
  return (
    <article className={`cx-route-card cx-route-card-${tone}${soon ? ' is-soon' : ''}`} data-testid={testId} aria-disabled={available ? undefined : true}>
      <div className={`cx-route-art cx-route-art-${tone}`} aria-hidden="true">
        {art}
      </div>
      <div className="cx-route-copy">
        <div className="cx-route-title-row">
          <h2 className="cx-route-title">{title}</h2>
          {soon && soonLabel && <span className="cx-tag cx-tag-orange">{soonLabel}</span>}
        </div>
        <p className="cx-route-desc">{description}</p>
        {available ? (
          <Link className={`btn cx-route-action${primary ? ' btn-primary' : ' cx-btn-outline'}`} to={to as string}>
            {actionLabel}
          </Link>
        ) : (
          <span className="btn cx-route-action cx-btn-outline is-disabled" aria-disabled="true">
            {actionLabel}
          </span>
        )}
      </div>
    </article>
  );
}
