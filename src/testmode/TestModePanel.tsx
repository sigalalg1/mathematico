import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { useActiveProfile } from '../profile/useChildProfiles';
import { TEST_ACTIONS, TEST_ACTION_GROUPS, type TestAction, type TestActionContext } from './actions';
import { useRunningHandles } from './bridge';
import './testMode.css';

/**
 * The floating "מצב בדיקה" panel: a small badge button in the bottom corner that opens a list of shortcuts.
 * Rendered only when test mode is on (see TestModeHost); every shortcut comes from the actions registry.
 */
export default function TestModePanel() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = useActiveProfile();
  const running = useRunningHandles();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [, refresh] = useState(0);
  const bodyId = useId();

  const ctx: TestActionContext = { scope: profile.foxScope, isGuest: user === null, running };

  const run = (action: TestAction) => {
    const result = action.run(ctx);
    setStatus(t(result.messageKey, result.values));
    refresh((n) => n + 1); // availability may have changed (e.g. undo)
  };

  return (
    <aside className="tm-panel" data-testid="testmode-panel" aria-label={t('testMode.title')} data-open={open}>
      <button
        type="button"
        className="tm-toggle"
        data-testid="testmode-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="tm-badge" data-testid="testmode-badge">
          {t('testMode.badge')}
        </span>
        <span className="tm-title">{t('testMode.title')}</span>
        <span aria-hidden="true" className="tm-chevron">
          {open ? '▾' : '▴'}
        </span>
      </button>

      <div id={bodyId} className="tm-body" hidden={!open}>
        <p className="tm-note">{t('testMode.active')}</p>
        {TEST_ACTION_GROUPS.map((group) => {
          const actions = TEST_ACTIONS.filter((action) => action.group === group);
          if (actions.length === 0) return null;
          const anyAvailable = actions.some((action) => action.available(ctx));
          return (
            <section key={group} className="tm-group" aria-labelledby={`${bodyId}-${group}`}>
              <h2 id={`${bodyId}-${group}`} className="tm-group-title">
                {t(`testMode.groups.${group}`)}
              </h2>
              <div className="tm-actions">
                {actions.map((action) => (
                  <button
                    key={action.id}
                    type="button"
                    className="tm-action"
                    data-testid={`testmode-${action.id}`}
                    disabled={!action.available(ctx)}
                    onClick={() => run(action)}
                  >
                    {t(action.labelKey)}
                  </button>
                ))}
              </div>
              {!anyAvailable && <p className="tm-hint">{t(`testMode.hints.${group}`)}</p>}
            </section>
          );
        })}
        <p className="tm-status" role="status" aria-live="polite" data-testid="testmode-status">
          {status}
        </p>
      </div>
    </aside>
  );
}
