import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FlagIcon } from './protoIcons';

interface ContinueCardProps {
  title: string;
  body: ReactNode;
  /** When both are given the card shows a link button; otherwise it is an invitation only. */
  actionLabel?: string;
  to?: string;
  testId?: string;
}

/** Strip under the entry cards: "another session on the same topic" or the inviting empty state. */
export function ContinueCard({ title, body, actionLabel, to, testId }: ContinueCardProps) {
  return (
    <section className="cx-continue-card" data-testid={testId} aria-label={title}>
      <FlagIcon className="cx-continue-icon" />
      <div className="cx-continue-text">
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
      {to && actionLabel && (
        <Link className="btn cx-btn-soft" to={to}>
          {actionLabel}
        </Link>
      )}
    </section>
  );
}
