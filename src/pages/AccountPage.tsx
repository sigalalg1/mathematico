import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { LegalLinks } from '../components/LegalLinks';
import { useAuth } from '../auth/useAuth';
import { getActiveBand } from '../bands/bands';
import { PrimaryAuthShell } from '../components/primary/PrimaryAuthHero';
import { ResetStatisticsSection } from './ResetStatisticsSection';
import './AccountPage.css';

type Mode = 'signIn' | 'signUp' | 'forgotPassword';

export function AccountPage() {
  const { t } = useTranslation();
  const { user, isConfigured, signIn, signUp, signOut, deleteAccount, resetPassword } = useAuth();
  const [consent, setConsent] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm'>('idle');
  const [deleteWord, setDeleteWord] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);
  // `?mode=signUp` (used by the primary welcome screen's "create a family account" link) opens the sign-up tab.
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<Mode>(searchParams.get('mode') === 'signUp' ? 'signUp' : 'signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  function describeError(code: string): string {
    if (code === 'unavailable') return t('auth.unavailable');
    if (code === 'unexpected') return t('auth.unexpectedError');
    return code;
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setMessage(null);
    setResetSent(false);
    setConsentMissing(false);
    setDeletedNotice(false);
  }

  async function handleDelete(event: FormEvent) {
    event.preventDefault();
    if (deleteWord.trim().toLocaleLowerCase() !== t('legal.deleteAccount.confirmWord').toLocaleLowerCase()) return;
    setDeleteError(false);
    setDeleting(true);
    const result = await deleteAccount();
    setDeleting(false);
    if (result.error) {
      setDeleteError(true);
      return;
    }
    setDeleteStep('idle');
    setDeleteWord('');
    setDeletedNotice(true);
  }

  function cancelDelete() {
    setDeleteStep('idle');
    setDeleteWord('');
    setDeleteError(false);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    if (mode === 'forgotPassword') {
      const result = await resetPassword(email);
      setSubmitting(false);
      if (result.error) {
        setError(describeError(result.error));
        return;
      }
      setResetSent(true);
      return;
    }

    if (mode === 'signUp' && !consent) {
      // A parent/guardian must agree before an account is created.
      setConsentMissing(true);
      setSubmitting(false);
      return;
    }

    const result = mode === 'signIn' ? await signIn(email, password) : await signUp(email, password);

    setSubmitting(false);
    if (result.error) {
      setError(describeError(result.error));
      return;
    }
    setPassword('');
    if (mode === 'signUp') {
      setMessage(result.needsEmailConfirmation ? t('auth.signUpConfirmEmail') : t('auth.signUpSuccess'));
    }
  }

  async function handleSignOut() {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    const result = await signOut();
    setSubmitting(false);
    if (result.error) setError(describeError(result.error));
  }

  return (
    <PageLayout title={t('auth.title')} backTo="/" backLabel={t('app.title')}>
      {!isConfigured && <p className="account-notice">{t('auth.unavailable')}</p>}

      <PrimaryAuthShell primary={getActiveBand() === 'primary' && !user} kind={mode === 'forgotPassword' ? 'forgot' : mode}>
      {user ? (
        <div className="account-panel">
          <p className="account-email">{user.email}</p>
          {error && <p className="account-error">{error}</p>}
          <button type="button" className="btn btn-primary" onClick={handleSignOut} disabled={submitting}>
            {t('auth.signOut')}
          </button>

          {getActiveBand() === 'primary' && <ResetStatisticsSection />}

          <section className="account-delete" aria-labelledby="account-delete-title">
            <h2 className="account-subtitle" id="account-delete-title">
              {t('legal.deleteAccount.title')}
            </h2>
            <p className="account-guest-note">{t('legal.deleteAccount.intro')}</p>
            {deleteStep === 'idle' ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setDeleteStep('confirm')}
                disabled={!isConfigured}
              >
                {t('legal.deleteAccount.start')}
              </button>
            ) : (
              <form className="account-form" onSubmit={handleDelete}>
                <label className="account-field">
                  <span>{t('legal.deleteAccount.confirmLabel')}</span>
                  <input
                    type="text"
                    value={deleteWord}
                    onChange={(event) => setDeleteWord(event.target.value)}
                    autoComplete="off"
                    aria-describedby="account-delete-prompt"
                  />
                </label>
                <p className="account-guest-note" id="account-delete-prompt">
                  {t('legal.deleteAccount.confirmPrompt', { word: t('legal.deleteAccount.confirmWord') })}
                </p>
                {deleteError && (
                  <p className="account-error" role="alert">
                    {t('legal.deleteAccount.error')}
                  </p>
                )}
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={
                    deleting ||
                    deleteWord.trim().toLocaleLowerCase() !== t('legal.deleteAccount.confirmWord').toLocaleLowerCase()
                  }
                >
                  {deleting ? t('legal.deleteAccount.working') : t('legal.deleteAccount.confirmAction')}
                </button>
                <button type="button" className="btn btn-link" onClick={cancelDelete} disabled={deleting}>
                  {t('legal.deleteAccount.cancel')}
                </button>
              </form>
            )}
          </section>
          <LegalLinks />
        </div>
      ) : mode === 'forgotPassword' ? (
        <div className="account-panel">
          <h2 className="account-subtitle">{t('auth.forgotPasswordTitle')}</h2>
          {resetSent ? (
            <p className="account-message">{t('auth.resetPasswordSent')}</p>
          ) : (
            <form className="account-form" onSubmit={handleSubmit}>
              <label className="account-field">
                <span>{t('auth.email')}</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                />
              </label>

              {error && <p className="account-error">{error}</p>}

              <button type="submit" className="btn btn-primary" disabled={submitting || !isConfigured}>
                {t('auth.resetPasswordAction')}
              </button>
            </form>
          )}
          <button type="button" className="btn btn-link account-back-link" onClick={() => switchMode('signIn')}>
            {t('auth.backToSignIn')}
          </button>
        </div>
      ) : (
        <div className="account-panel">
          <div className="account-tabs">
            <button
              type="button"
              className={`account-tab ${mode === 'signIn' ? 'is-active' : ''}`}
              onClick={() => switchMode('signIn')}
            >
              {t('auth.signIn')}
            </button>
            <button
              type="button"
              className={`account-tab ${mode === 'signUp' ? 'is-active' : ''}`}
              onClick={() => switchMode('signUp')}
            >
              {t('auth.signUp')}
            </button>
          </div>

          <form className="account-form" onSubmit={handleSubmit}>
            <label className="account-field">
              <span>{t('auth.email')}</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
              />
            </label>
            <label className="account-field">
              <span>{t('auth.password')}</span>
              {/* Intentionally no length/complexity rules: any non-empty password
                  is accepted so young students can pick something simple. */}
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              />
            </label>

            {mode === 'signIn' && (
              <button type="button" className="btn btn-link account-forgot-link" onClick={() => switchMode('forgotPassword')}>
                {t('auth.forgotPasswordLink')}
              </button>
            )}

            {mode === 'signUp' && (
              <div className="account-consent">
                <label className="account-consent-row">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => {
                      setConsent(event.target.checked);
                      if (event.target.checked) setConsentMissing(false);
                    }}
                    aria-required="true"
                    aria-invalid={consentMissing}
                    aria-describedby={consentMissing ? 'account-consent-error' : undefined}
                  />
                  <span>
                    <Trans
                      i18nKey="auth.consentLabel"
                      components={{
                        terms: <Link to="/terms" target="_blank" />,
                        privacy: <Link to="/privacy" target="_blank" />,
                      }}
                    />
                  </span>
                </label>
                {consentMissing && (
                  <p className="account-error" id="account-consent-error" role="alert">
                    {t('auth.consentRequired')}
                  </p>
                )}
              </div>
            )}

            {error && <p className="account-error">{error}</p>}
            {message && <p className="account-message">{message}</p>}

            <button type="submit" className="btn btn-primary" disabled={submitting || !isConfigured}>
              {mode === 'signIn' ? t('auth.signIn') : t('auth.signUp')}
            </button>
          </form>

          {deletedNotice && <p className="account-message">{t('legal.deleteAccount.done')}</p>}
          <p className="account-guest-note">{t('auth.guestNote')}</p>
          {getActiveBand() === 'primary' && <ResetStatisticsSection />}
          <LegalLinks />
        </div>
      )}
      </PrimaryAuthShell>
    </PageLayout>
  );
}
