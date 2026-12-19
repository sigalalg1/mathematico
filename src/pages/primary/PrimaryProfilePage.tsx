import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { Panel } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { useChildProfiles } from '../../profile/useChildProfiles';
import { childErrorKey } from '../../profile/childProfiles';
import { ChildProfilesCard, GradeSelect } from './ChildProfilesCard';
import { PROFILE_FIELDS, type ProfileSettings, type TextFieldDef, type ToggleFieldDef } from '../../profile/profileSettings';
import { useCompanionPref } from '../../wardrobe/companionPref';
import { vibrateForAnswer } from '../../audio/answerFeedback';
import { playSoundEffect } from '../../audio/soundEffects';

const TEXT_FIELDS = PROFILE_FIELDS.filter((field): field is TextFieldDef => field.type === 'text');
const TOGGLE_FIELDS = PROFILE_FIELDS.filter((field): field is ToggleFieldDef => field.type === 'toggle');

type Status = 'idle' | 'saved' | 'failed';

/**
 * /profile (primary band): "my profile" for the signed-in user, or for this
 * device when not signed in. The form is rendered from PROFILE_FIELDS
 * (src/profile/profileSettings.ts), so a new setting is a new list entry, not a
 * new screen. Email, password and account deletion stay on /account.
 */
export function PrimaryProfilePage() {
  const { t } = useTranslation();
  const { user, isConfigured, signOut } = useAuth();
  const { settings, save } = useProfileSettings();
  const profiles = useChildProfiles();
  const gradeFieldId = 'profile-grade';
  const companion = useCompanionPref();
  const navigate = useNavigate();
  const location = useLocation();
  const [draft, setDraft] = useState<Partial<ProfileSettings>>({});
  const [gradeDraft, setGradeDraft] = useState<number | null | undefined>(undefined);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  const valueOf = (key: TextFieldDef['key']): string => draft[key] ?? settings[key];

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const patch: Partial<ProfileSettings> = {};
    for (const field of TEXT_FIELDS) patch[field.key] = field.sanitize(valueOf(field.key));
    setErrorKey(null);
    let result: { ok: boolean };
    if (profiles.enabled && profiles.active) {
      // Signed in: the name and grade belong to the active child profile.
      const changed = await profiles.update(profiles.active.id, { name: patch.nickname ?? '', grade: gradeDraft === undefined ? profiles.active.grade : gradeDraft });
      if (!changed.ok) setErrorKey(childErrorKey(changed.error));
      result = changed;
    } else {
      result = await save(patch);
    }
    setSaving(false);
    if (result.ok) {
      setDraft({});
      setGradeDraft(undefined);
      setStatus('saved');
      // Saving closes the page: back to where the user came from, or home when opened directly (no in-app history entry).
      if (location.key !== 'default') navigate(-1);
      else navigate('/home');
    } else {
      setStatus('failed');
    }
  }

  async function onSignOut() {
    setSignOutError(false);
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);
    if (result.error) setSignOutError(true);
    else navigate('/home');
  }

  /** A switch takes effect at once (no Save needed); turning one on gives a short preview, as it is a user gesture. */
  async function onToggle(key: ToggleFieldDef['key'], value: boolean) {
    const result = await save({ [key]: value });
    setStatus(result.ok ? 'saved' : 'failed');
    if (!result.ok || !value) return;
    if (key === 'soundEnabled') playSoundEffect('correct');
    else vibrateForAnswer(true);
  }

  return (
    <PageLayout title={t('primary.profile.pageTitle')} subtitle={t('primary.profile.pageSubtitle')} backTo="/home" backLabel={t('primary.tabs.home')}>
      <div className="cx-profile" data-testid="profile-page">
        {profiles.enabled && (
          <ChildProfilesCard
            profiles={profiles}
            onSwitched={() => {
              setDraft({});
              setGradeDraft(undefined);
              setStatus('idle');
              setErrorKey(null);
            }}
          />
        )}
        <Panel className="cx-profile-card">
          <h2>{t('primary.profile.cardTitle')}</h2>
          <form onSubmit={(event) => void onSubmit(event)} noValidate>
            {TEXT_FIELDS.map((field) => {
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
            {profiles.enabled && profiles.active && (
              <div className="cx-field">
                <label className="cx-field-label" htmlFor={gradeFieldId}>
                  {t('primary.profile.children.gradeFieldLabel')}
                </label>
                <GradeSelect
                  id={gradeFieldId}
                  value={gradeDraft === undefined ? profiles.active.grade : gradeDraft}
                  onChange={(g) => {
                    setGradeDraft(g);
                    setStatus('idle');
                  }}
                  testId={gradeFieldId}
                />
              </div>
            )}
            <fieldset className="cx-field cx-toggle-group">
              <legend className="cx-field-label">{t('primary.profile.feedbackTitle')}</legend>
              {TOGGLE_FIELDS.map((field) => {
                const id = `profile-${field.key}`;
                return (
                  <div className="cx-toggle-row" key={field.key}>
                    <input
                      id={id}
                      type="checkbox"
                      role="switch"
                      checked={settings[field.key]}
                      aria-describedby={`${id}-hint`}
                      data-testid={id}
                      onChange={(event) => void onToggle(field.key, event.target.checked)}
                    />
                    <label htmlFor={id}>{t(field.labelKey)}</label>
                    <p className="cx-field-note" id={`${id}-hint`}>
                      {t(field.hintKey)}
                    </p>
                  </div>
                );
              })}
              <div className="cx-toggle-row">
                <input
                  id="profile-companionFox"
                  type="checkbox"
                  role="switch"
                  checked={companion.enabled}
                  aria-describedby="profile-companionFox-hint"
                  data-testid="profile-companionFox"
                  onChange={(event) => companion.setEnabled(event.target.checked)}
                />
                <label htmlFor="profile-companionFox">{t('primary.profile.companionLabel')}</label>
                <p className="cx-field-note" id="profile-companionFox-hint">
                  {t('primary.profile.companionHint')}
                </p>
              </div>
            </fieldset>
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
                {status === 'failed' && t(errorKey ? `primary.profile.children.${errorKey}` : 'primary.profile.saveFailed')}
              </p>
            </div>
            <p className="cx-field-note" style={{ marginTop: 'var(--space-3)' }}>
              {t(user ? 'primary.profile.storedAccount' : 'primary.profile.storedGuest')}
            </p>
          </form>
        </Panel>
        <Panel className="cx-account-card">
          <h2>{t('primary.profile.accountCardTitle')}</h2>
          {user ? (
            <>
              <p className="cx-account-line">
                {t('primary.profile.accountSignedInAs')} <bdi dir="ltr" data-testid="profile-account-email">{user.email}</bdi>
              </p>
              <div className="cx-account-actions">
                <button type="button" className="btn btn-secondary" disabled={signingOut} onClick={() => void onSignOut()} data-testid="profile-signout">
                  {t('auth.signOut')}
                </button>
              </div>
              {signOutError && (
                <p className="cx-save-status is-error" role="alert" data-testid="profile-signout-error">
                  {t('auth.unexpectedError')}
                </p>
              )}
            </>
          ) : isConfigured ? (
            <>
              <p className="cx-account-line">{t('primary.profile.accountGuest')}</p>
              <div className="cx-account-actions">
                <Link className="btn btn-primary" to="/account" data-testid="profile-signin">
                  {t('auth.signIn')}
                </Link>
                <Link className="btn btn-secondary" to="/account?mode=signUp" data-testid="profile-signup">
                  {t('auth.signUp')}
                </Link>
              </div>
            </>
          ) : (
            <p className="cx-account-line" data-testid="profile-account-unavailable">
              {t('auth.unavailable')}
            </p>
          )}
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
