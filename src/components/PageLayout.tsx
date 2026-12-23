import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandHomeLink } from './BrandHomeLink';
import { HeaderNav } from './HeaderNav';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PrimaryPageLayout } from './primary/PrimaryPageLayout';
import { getActiveBand } from '../bands/bands';
import './PageLayout.css';

interface PageLayoutProps {
  title: string;
  subtitle?: ReactNode;
  backTo?: string;
  backLabel?: string;
  /** Small pill in the header bar showing where the learner is (e.g. the grade). */
  context?: string;
  /** `game` shrinks the page chrome and widens the content so a game scene can own the viewport. */
  variant?: 'default' | 'game';
  /** Optional decorative mark rendered beside the title. Purely ornamental. */
  titleAccent?: ReactNode;
  brandTitle?: boolean;
  /** Primary band: a short line above the title (greeting). */
  eyebrow?: ReactNode;
  /** Primary band: lime underline under the title. */
  titleUnderline?: boolean;
  /** Primary band: subject tone (`data-subject`) that tints the page's panels (see src/styles/primary-colorful.css). */
  subject?: string;
  /** Primary band: buttons on the end side of the top action bar. */
  actions?: ReactNode;
  /** Primary band: panel that opens under the top action bar. */
  settings?: ReactNode;
  /** Primary band: the page's main button ("מתחילים"), in a bar held to the bottom of the window. */
  bottomBar?: ReactNode;
  /** Primary band: the home screen (no tabs, no top action bar). */
  home?: boolean;
  children: ReactNode;
}

export function PageLayout({
  title,
  subtitle,
  backTo,
  backLabel,
  context,
  variant = 'default',
  titleAccent,
  brandTitle = false,
  eyebrow,
  titleUnderline = false,
  subject,
  actions,
  settings,
  bottomBar,
  home,
  children,
}: PageLayoutProps) {
  // The primary app has its own page shell (the owner's prototype); the full app and the middle band keep this one.
  if (getActiveBand() === 'primary') {
    return (
      <PrimaryPageLayout
        title={title}
        subtitle={subtitle}
        backTo={backTo}
        backLabel={backLabel}
        context={context}
        variant={variant}
        eyebrow={eyebrow}
        subject={subject}
        actions={actions}
        settings={settings}
        bottomBar={bottomBar}
        home={home}
      >
        {children}
      </PrimaryPageLayout>
    );
  }
  return (
    <div className={`page${variant === 'game' ? ' page-game' : ''}`} data-subject={subject}>
      <header className="page-header">
        <div className="page-header-bar">
          <div className="page-header-start">
            {backTo && (
              <Link className="back-link" to={backTo}>
                <span className="back-link-arrow" aria-hidden="true">
                  ←
                </span>
                <span className="back-link-text">{backLabel ?? 'Back'}</span>
              </Link>
            )}
          </div>
          <div className="page-header-center">
            {!brandTitle && <BrandHomeLink responsiveMark size="sm" />}
          </div>
          <div className="page-header-actions">
            <HeaderNav />
            <LanguageSwitcher />
          </div>
        </div>
        <div className="page-header-titles">
          {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
          {context && <span className="context-pill">{context}</span>}
          {brandTitle ? (
            <h1 className="page-brand-title" aria-label={title}>
              <BrandHomeLink size="lg" tagline />
            </h1>
          ) : titleAccent ? (
            <div className="page-title-row">
              <h1 className="page-title">{title}</h1>
              {titleAccent}
            </div>
          ) : (
            <h1 className={`page-title${titleUnderline ? ' is-underlined' : ''}`}>{title}</h1>
          )}
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </header>
      <main className="page-content">
        {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>{actions}</div>}
        {settings}
        {children}
        {bottomBar}
      </main>
    </div>
  );
}
