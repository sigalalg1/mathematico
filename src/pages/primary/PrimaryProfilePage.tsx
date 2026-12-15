import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { Panel } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { PROFILE_FIELDS, type ProfileSettings } from '../../profile/profileSettings';

type Status = 'idle' | 'saved' | 'failed';

/**
 * /profile (primary band): "my profile" for the signed-in user, or for this
 * device when not signed in. The form is rendered from PROFILE_FIELDS
 * (src/profile/profileSettings.ts), so a new setting is a new list entry, not a
 * new screen. Email, password and account deletion stay on /account.
 */
export function PrimaryProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { settings, save } = useProfileSettings();
  const [draft, setDraft] = useState<Partial<ProfileSettings>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [saving, setSaving] = useState(false);

  const valueOf = (key: keyof ProfileSettings) => draft[key] ?? settings[key];

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const patch: Partial<ProfileSettings> = {};
    for (const field of PROFILE_FIELDS) patch[field.key] = field.sanitize(valueOf(field.key));
    const result = await save(patch);
    setSaving(false);
    if (result.ok) {
      setDraft({});
      setStatus('saved');
    } else {
      setStatus('failed');
    }
  }

  return (
    <PageLayout title={t('primary.profile.pageTitle')} subtitle={t('primary.profile.pageSubtitle')} backTo="/home" backLabel={t('primary.tabs.home')}>
      <div className="cx-profile" data-testid="profile-page">
        <Panel className="cx-profile-card">
          <h2>{t('primary.profile.cardTitle')}</h2>
          <form onSubmit={(event) => void onSubmit(event)} noValidate>
            {PROFILE_FIELDS.map((field) => {
              const id = `profile-${field.key}`;
              const value = valueOf(field.key);
              return (
                <div className="cx-field" key={field.key}>
                  <label className="cx-field-label" htmlFor={id}>
                    {t(field.labelKey)}
                  </label>
                  <input
                    id={id}
                    className="cx-field-input"
                    type="text"
                    value={value}
                    maxLength={field.maxLength}
                    autoComplete="nickname"
                    placeholder={t(field.placeholderKey)}
                    aria-describedby={`${id}-hint ${id}-privacy`}
                    data-testid={id}
                    onChange={(event) => {
                      setDraft((current) => ({ ...current, [field.key]: event.target.value }));
                      setStatus('idle');
                    }}
                  />
                  <p className="cx-field-note" id={`${id}-hint`}>
                    {t(field.hintKey, { max: field.maxLength })}{' '}
                    <bdi dir="ltr">{t('primary.profile.countLabel', { current: Array.from(value).length, max: field.maxLength })}</bdi>
                  </p>
                  <p className="cx-field-note" id={`${id}-privacy`} data-testid={`${id}-privacy`}>
                    {t(field.privacyKey)}
                  </p>
                </div>
              );
            })}
            <div className="cx-profile-actions">
              <button type="submit" className="btn btn-primary" disabled={saving} data-testid="profile-save">
                {t('primary.profile.save')}
              </button>
              <p
                className={`cx-save-status${status === 'failed' ? ' is-error' : ''}`}
                role="status"
                aria-live="polite"
                data-testid="profile-status"
              >
                {status === 'saved' && t('primary.profile.saved')}
                {status === 'failed' && t('primary.profile.saveFailed')}
              </p>
            </div>
            <p className="cx-field-note" style={{ marginTop: 'var(--space-3)' }}>
              {t(user ? 'primary.profile.storedAccount' : 'primary.profile.storedGuest')}
            </p>
          </form>
        </Panel>
        <p className="cx-home-foot">
          <Link className="cx-inline-link" to="/account">
            {t('primary.profile.accountLink')}
          </Link>
          <Link className="cx-inline-link" to="/activity">
            {t('primary.profile.progressLink')}
          </Link>
        </p>
      </div>
    </PageLayout>
  );
}
