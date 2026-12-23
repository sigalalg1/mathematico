import { useRef, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BrandHomeLink } from '../BrandHomeLink';
import { InstallAppAction } from '../InstallAppAction';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { PrimaryHeaderNav, PrimaryMeChip, PrimarySignInLink, PrimaryTrophyLink } from './PrimaryHeaderNav';
import { useFitToWindow } from './useFitToWindow';
import { AppBackButton } from './AppBackButton';

export interface PrimaryPageLayoutProps {
  title: string;
  subtitle?: ReactNode;
  backTo?: string;
  backLabel?: string;
  context?: string;
  variant?: 'default' | 'game';
  eyebrow?: ReactNode;
  subject?: string;
  /** Buttons on the end side of the top action bar (options, start). */
  actions?: ReactNode;
  /** Panel that opens under the top action bar (the "training options"). */
  settings?: ReactNode;
  /** The page's main button ("מתחילים"), in a bar held to the bottom of the window (always in view, never scrolled away). */
  bottomBar?: ReactNode;
  /** The home screen: no inner-page tabs and no top action bar (it brings its own heading). */
  home?: boolean;
  children: ReactNode;
}

/**
 * The page shell of the primary app, after the owner's colorful-notebook prototype: a compact header (brand on the
 * start edge, the four inner-page tabs, English + the profile button on the end edge), then a sticky "top action"
 * bar with the back button, the page title and subtitle, and the page's main buttons, then the content.
 */
export function PrimaryPageLayout({
  title,
  subtitle,
  backTo,
  backLabel,
  context,
  variant = 'default',
  eyebrow,
  subject,
  actions,
  settings,
  bottomBar,
  home = false,
  children,
}: PrimaryPageLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // Single-exercise pages and the short account screens never need page scroll on a laptop window.
  useFitToWindow(mainRef, variant === 'game' || pathname === '/account' || pathname === '/profile' || pathname === '/reset-password');
  return (
    <div className={`cx-shell${variant === 'game' ? ' is-game' : ''}${bottomBar ? ' has-bottom-bar' : ''}`} data-subject={subject}>
      <header className="cx-site-header">
        <div className="cx-brand">
          <BrandHomeLink size="md" />
        </div>
        {!home && <PrimaryHeaderNav />}
        <div className="cx-header-tools">
          <InstallAppAction />
          <LanguageSwitcher short />
          <PrimarySignInLink />
          <PrimaryTrophyLink />
          <PrimaryMeChip />
        </div>
      </header>
      <main className="cx-container" ref={mainRef}>
        {home ? (
          children
        ) : (
          <>
            <section className={`cx-top-action${variant === 'game' ? ' is-game' : ''}`}>
              {backTo ? (
                <Link className="back-link cx-back-button" to={backTo}>
                  <span className="back-link-arrow" aria-hidden="true">
                    ←
                  </span>
                  <span className="back-link-text">{backLabel ?? 'Back'}</span>
                </Link>
              ) : (
                <AppBackButton />
              )}
              <div className="cx-top-action-inner">
                <div className="cx-top-action-text">
                  {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
                  {context && <span className="context-pill">{context}</span>}
                  <h1 className="page-title">{title}</h1>
                  {subtitle && <p className="page-subtitle">{subtitle}</p>}
                </div>
                {actions && <div className="cx-top-actions">{actions}</div>}
              </div>
              {settings}
            </section>
            {children}
            {bottomBar && (
              <div className="cx-bottom-bar" data-testid="bottom-bar">
                <div className="cx-bottom-bar-inner">{bottomBar}</div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
