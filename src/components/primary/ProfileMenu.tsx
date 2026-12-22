import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/useAuth';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { useChildProfiles } from '../../profile/useChildProfiles';
import { childDisplayName, childFoxScope } from '../../profile/childProfiles';
import { useFox } from '../../wardrobe/useFox';
import { readFox } from '../../wardrobe/foxStore';
import { FoxStage } from '../../wardrobe/FoxStage';
import { setLanguage } from '../../i18n';

/** Menu items hidden by CSS (the language item on wide screens) are skipped by the keyboard. */
const isShown = (item: HTMLElement) => getComputedStyle(item).display !== 'none';

/** A child's own fox (its saved look), small. */
function MiniFox({ look, online = false }: { look: Record<string, string>; online?: boolean }) {
  return (
    <span className="cx-user-fox" aria-hidden="true">
      <FoxStage look={look} label="" className="cx-user-fox-box" mini />
      {online && <span className="cx-user-online" data-testid="user-chip-signed-in" />}
    </span>
  );
}

/**
 * The profile part of the header pill: the active learner's fox (wearing their accessories), which opens "my fox", and
 * their name, a button that opens a menu.
 * Signed in (the account is the parent's), the menu lists the children to switch between, each with their own fox,
 * then a link to manage the profiles. A guest gets their profile and the parents' entry.
 */
export function ProfileMenu() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { nickname } = useProfileSettings();
  const profiles = useChildProfiles();
  const fox = useFox();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const name = nickname || t('primary.chip.guestName');
  const base = nickname ? t('primary.chip.profileLabelNamed', { name: nickname }) : t('primary.chip.profileLabel');
  const label = user ? `${base} (${t('primary.chip.signedIn')})` : base;
  const fallback = (n: number) => t('primary.profile.children.fallbackName', { n });
  const children = user ? profiles.children : [];

  // Close on an outside press, a menu choice, or Escape (focus goes back to the button).
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
    items.find(isShown)?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    // Only the shown items (the language item is shown on narrow phones only).
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []).filter(isShown);
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="cx-profile-menu" ref={rootRef}>
      {/* The learner's fox is the way to dress it up ("my fox"); the name next to it opens the menu. */}
      <Link className="cx-me-fox" to="/activity?tab=fox" aria-label={t('myFox.upgradeFox')} data-testid="header-fox-link">
        <MiniFox look={fox.state.look} online={Boolean(user)} />
        <span className="cx-me-fox-caption" aria-hidden="true" data-testid="header-fox-caption">
          {t('myFox.upgradeFox')}
        </span>
      </Link>
      <button
        ref={buttonRef}
        type="button"
        className={`cx-user-chip${user ? ' is-signed-in' : ''}${open ? ' is-open' : ''}`}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        data-testid="user-chip"
      >
        <span className="cx-user-name">{name}</span>
        <svg className="cx-user-caret" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="cx-profile-menu-panel" id={menuId} role="menu" aria-label={t('primary.chip.menuLabel')} ref={menuRef} onKeyDown={onMenuKey} data-testid="user-menu">
          {children.length > 0 && (
            <>
              <p className="cx-profile-menu-title" aria-hidden="true">
                {t('primary.profile.children.title')}
              </p>
              {children.map((child, index) => {
                const isActive = child.id === profiles.active?.id;
                const look = isActive ? fox.state.look : user ? readFox(childFoxScope(user.id, child.id)).look : {};
                return (
                  <button
                    key={child.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    className={`cx-profile-menu-item${isActive ? ' is-active' : ''}`}
                    data-testid={`user-menu-child-${child.id}`}
                    onClick={() => {
                      if (!isActive) profiles.select(child.id);
                      close();
                    }}
                  >
                    <MiniFox look={look} />
                    <span className="cx-profile-menu-name">{childDisplayName(child, index, fallback)}</span>
                    {child.grade !== null && <span className="cx-profile-menu-grade">{t(`grades.${child.grade}`)}</span>}
                    {isActive && (
                      <svg className="cx-profile-menu-check" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                        <path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                );
              })}
              <div className="cx-profile-menu-sep" role="separator" />
            </>
          )}
          <Link role="menuitem" className="cx-profile-menu-link" to="/profile" onClick={() => setOpen(false)} data-testid="user-menu-profile">
            {t(user ? 'primary.chip.manage' : 'primary.chip.profileLabel')}
          </Link>
          {/* On narrow phones the header has no room for the language button, so it lives here (CSS shows it). */}
          <button
            type="button"
            role="menuitem"
            className="cx-profile-menu-link cx-profile-menu-lang"
            aria-label={t('language.label')}
            onClick={() => {
              setOpen(false);
              setLanguage(i18n.language === 'he' ? 'en' : 'he');
            }}
            data-testid="user-menu-language"
          >
            {t('language.switchTo')}
          </button>
          {!user && (
            <Link role="menuitem" className="cx-profile-menu-link" to="/account" onClick={() => setOpen(false)} data-testid="user-menu-parents">
              {t('primary.welcome.parentsEntry')}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
