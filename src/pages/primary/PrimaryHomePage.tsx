import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { LegalLinks } from '../../components/LegalLinks';
import { ArrowIcon, ClipboardIcon, RacketIcon } from '../../components/primary/PrimaryIcons';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { NICKNAME_MAX_LENGTH, sanitizeNickname } from '../../profile/profileSettings';
import { useAuth } from '../../auth/useAuth';
import { findGame } from '../../data/games';
import { useLastSession } from '../useLastSession';

/**
 * In-app home of the primary app (/home): a heading and two big, clear choices, practice (the topic list) and
 * test prep (the exam builder). The fox and the token balance live in the header, next to the trophy.
 */
export function PrimaryHomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { nickname, save } = useProfileSettings();
  const lastSession = useLastSession();
  const hasHistory = Boolean(lastSession && findGame(lastSession.gameId)?.path);

  const greeting = nickname
    ? t(hasHistory ? 'primary.home.greetingNamedReturning' : 'primary.home.greetingNamedNew', { name: nickname })
    : null;

  return (
    <PageLayout title={t('primary.home.pageTitle')} home>
      <div className="cx-home cx-home-simple" data-testid="primary-home">
        <section className="cx-home-heading">
          {greeting && (
            <div className="cx-welcome-inline" data-testid="home-greeting">
              {greeting}
            </div>
          )}
          <h1>{t('primary.notebook.home.headingLine1')}</h1>
        </section>

        {!user && !nickname && <NamePrompt onSave={(name) => void save({ nickname: name })} />}

        <nav className="cx-big-choices" aria-label={t('primary.home.routesLabel')}>
          <Link className="cx-big-choice is-practice" to="/topics" data-testid="home-practice">
            <span className="cx-big-choice-icon" aria-hidden="true">
              <RacketIcon />
            </span>
            <span className="cx-big-choice-text">
              <span className="cx-big-choice-title">{t('primary.notebook.home.big.practiceTitle')}</span>
              <span className="cx-big-choice-body">{t('primary.notebook.home.big.practiceBody')}</span>
            </span>
            <ArrowIcon className="cx-big-choice-arrow" />
          </Link>
          <Link className="cx-big-choice is-exam" to="/exam" data-testid="home-exam">
            <span className="cx-big-choice-icon" aria-hidden="true">
              <ClipboardIcon />
            </span>
            <span className="cx-big-choice-text">
              <span className="cx-big-choice-title">{t('primary.notebook.home.big.examTitle')}</span>
              <span className="cx-big-choice-body">{t('primary.notebook.home.big.examBody')}</span>
            </span>
            <ArrowIcon className="cx-big-choice-arrow" />
          </Link>
        </nav>

        <div className="cx-home-bottom">
          <p>
            <Link className="cx-text-link" to="/account" data-testid="home-parents-link">
              {t('primary.welcome.parentsEntry')}
            </Link>
          </p>
          <LegalLinks />
        </div>
      </div>
    </PageLayout>
  );
}

/** A guest with no name yet is asked for one first; the two choices stay open below, so practice never waits for it. */
function NamePrompt({ onSave }: { onSave: (name: string) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const name = sanitizeNickname(draft);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name) onSave(name);
  };
  return (
    <form className="cx-name-prompt" onSubmit={submit} data-testid="home-name-prompt">
      <label className="cx-name-prompt-title" htmlFor="home-name-input">
        {t('primary.notebook.home.big.nameTitle')}
      </label>
      <div className="cx-name-prompt-row">
        <input
          id="home-name-input"
          type="text"
          value={draft}
          maxLength={NICKNAME_MAX_LENGTH}
          autoComplete="nickname"
          placeholder={t('primary.notebook.home.big.namePlaceholder')}
          onChange={(event) => setDraft(event.target.value)}
          data-testid="home-name-input"
        />
        <button type="submit" className="btn btn-primary" disabled={!name} data-testid="home-name-save">
          {t('primary.notebook.home.big.nameSave')}
        </button>
      </div>
    </form>
  );
}
