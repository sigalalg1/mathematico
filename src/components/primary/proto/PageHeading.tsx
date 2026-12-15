import type { ReactNode } from 'react';

interface PageHeadingProps {
  title: string;
  subtitle?: string;
  /** Small line above the title (greeting, breadcrumb). */
  eyebrow?: ReactNode;
  /** Lime hand-drawn underline under the title (prototype home). */
  underline?: boolean;
  as?: 'h1' | 'h2';
}

/** In-page heading block of the prototype: eyebrow, large title, muted subtitle. */
export function PageHeading({ title, subtitle, eyebrow, underline = false, as: Tag = 'h1' }: PageHeadingProps) {
  return (
    <div className="cx-page-heading">
      {eyebrow && <p className="cx-eyebrow">{eyebrow}</p>}
      <Tag className="cx-heading-title">
        <span className={underline ? 'cx-underline cx-underline-draw' : undefined}>{title}</span>
      </Tag>
      {subtitle && <p className="cx-heading-sub">{subtitle}</p>}
    </div>
  );
}
