import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { LegalLinks } from '../../components/LegalLinks';
import { Mascot } from '../../components/primary/Mascot';
import { ContinueCard } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { findGame } from '../../data/games';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { readSavedList, restoreSavedList } from '../../exam/examComposer';
import { PERSONAL_QUESTION_COUNT, personalPracticeGrade } from '../../exam/personalPractice';
import { buildStartPath, findPickerChoice, getPickerGrades, locateActivity, resolveCount } from '../../topicsPicker/catalog';
import { readLastChoices } from '../../topicsPicker/lastChoices';
import { useLastSession } from '../useLastSession';

/**
 * In-app home of the primary app (/home), laid out like the owner's colorful-notebook prototype: a centred
 * two-line heading, the tennis-court scene, three equal entry cards (a specific topic, test prep, my practice),
 * the "continue" strip when there is a real last session, and the closing line with the profile and progress links.
 *
 * "My practice" is real: a short mixed practice of five questions from the learner's grade, built from the
 * existing exam engine (`/exam?start=personal`). It is not adaptive, and the card says so.
 */
export function PrimaryHomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { nickname } = useProfileSettings();
  const lastSession = useLastSession();
  const lastGame = lastSession ? findGame(lastSession.gameId) : undefined;
  const hasHistory = Boolean(lastSession && lastGame?.path);
  const [aboutOpen, setAboutOpen] = useState(false);

  // The learner's last practice choice (a real, validated one) is the default of the first card.
  const quick = useMemo(() => {
    const stored = readLastChoices(userId);
    if (!stored || !getPickerGrades().includes(stored.gradeId)) return null;
    const choice = findPickerChoice(stored.gradeId, stored.topicId, stored.activityId);
    if (!choice) return null;
    const count = resolveCount(choice.activity, stored.count);
    return { gradeId: stored.gradeId, topicNameKey: choice.topic.nameKey, count, path: buildStartPath(choice.activity, count) };
  }, [userId]);

  const savedCount = useMemo(() => {
    const saved = readSavedList(userId);
    return saved ? restoreSavedList(saved).activityIds.length : 0;
  }, [userId]);

  // My practice: the grade of the last real session, else the grade of the last topic choice, else the first with content.
  const personalGrade = useMemo(() => {
    const located = lastSession ? locateActivity(lastSession.gameId) : undefined;
    return personalPracticeGrade(located?.gradeId ?? quick?.gradeId ?? null);
  }, [lastSession, quick]);

  const greeting = nickname
    ? t(hasHistory ? 'primary.home.greetingNamedReturning' : 'primary.home.greetingNamedNew', { name: nickname })
    : null;

  const topicLabel = quick
    ? [t(quick.topicNameKey), t(`grades.${quick.gradeId}`), quick.count !== null ? t('primary.notebook.home.questions', { count: quick.count }) : null]
        .filter(Boolean)
        .join(' · ')
    : t('primary.notebook.home.topic.labelNone');

  const personalLabel =
    personalGrade === null
      ? t('primary.notebook.home.personal.labelNone')
      : t('primary.notebook.home.personal.label', { grade: t(`grades.${personalGrade}`), count: PERSONAL_QUESTION_COUNT });

  return (
    <PageLayout title={t('primary.home.pageTitle')} home>
      <div className="cx-home" data-testid="primary-home">
        <section className="cx-home-heading">
          {greeting && (
            <div className="cx-welcome-inline" data-testid="home-greeting">
              {greeting}
            </div>
          )}
          <h1>{t('primary.notebook.home.headingLine1')}</h1>
          <p>{t('primary.notebook.home.subtitle')}</p>
        </section>

        <section className="cx-calm-routes" aria-label={t('primary.home.routesLabel')}>
          <article className="cx-calm-main" data-testid="home-card-topic">
            <div className="cx-calm-copy">
              <p className="cx-calm-eyebrow">{t('primary.notebook.home.startHere')}</p>
              <h2>{t('primary.notebook.home.topic.title')}</h2>
              <p className="cx-home-card-body">{t('primary.notebook.home.topic.body')}</p>
              <div className="cx-calm-actions">
                <Link className="btn btn-primary" to={quick?.path ?? '/topics'} data-testid="home-topic-start">
                  {t(quick ? 'primary.notebook.home.topic.action' : 'primary.home.topic.action')}
                </Link>
                <Link className="cx-mini-link" to="/topics">
                  {t('primary.notebook.home.topic.other')}
                </Link>
              </div>
              <p className="cx-default-label" data-testid="home-card-topic-label">
                {topicLabel}
              </p>
            </div>
            <div className="cx-calm-art" aria-hidden="true">
              <Mascot />
            </div>
          </article>

          <div className="cx-calm-row">
            <article className="cx-calm-card" data-testid="home-card-personal">
              <h2>{t('primary.notebook.home.personal.title')}</h2>
              <p className="cx-home-card-body">{t('primary.notebook.home.personal.body')}</p>
              <p className="cx-default-label" data-testid="home-card-personal-label">
                {personalLabel}
              </p>
              <div className="cx-calm-actions">
                {personalGrade === null ? (
                  <span className="btn btn-soft is-disabled" aria-disabled="true">
                    {t('primary.notebook.home.personal.action')}
                  </span>
                ) : (
                  <Link className="btn btn-soft" to={`/exam?start=personal&grade=${personalGrade}`} data-testid="home-personal-start">
                    {t('primary.notebook.home.personal.action')}
                  </Link>
                )}
                <button
                  type="button"
                  className="cx-mini-link"
                  aria-expanded={aboutOpen}
                  aria-controls="home-personal-about"
                  data-testid="home-personal-about-toggle"
                  onClick={() => setAboutOpen((open) => !open)}
                >
                  {t('primary.notebook.home.personal.how')}
                </button>
              </div>
              {aboutOpen && (
                <p className="cx-home-card-note" id="home-personal-about" data-testid="home-personal-about">
                  {t('primary.notebook.home.personal.howBody', { count: PERSONAL_QUESTION_COUNT })}
                </p>
              )}
            </article>

            <article className="cx-calm-card" data-testid="home-card-exam">
              <h2>{t('primary.notebook.home.exam.title')}</h2>
              <p className="cx-home-card-body">{t('primary.notebook.home.exam.body')}</p>
              <p className="cx-default-label" data-testid="home-card-exam-label">
                {savedCount > 0 ? t('primary.notebook.home.exam.labelSaved', { count: savedCount }) : t('primary.notebook.home.exam.labelNone')}
              </p>
              <div className="cx-calm-actions">
                <Link className="btn btn-soft" to="/exam" data-testid="home-exam-build">
                  {t('primary.notebook.home.exam.action')}
                </Link>
                {savedCount > 0 && (
                  <Link className="cx-mini-link" to="/exam?start=saved" data-testid="home-exam-saved">
                    {t('primary.notebook.home.exam.quick')}
                  </Link>
                )}
              </div>
            </article>
          </div>
        </section>

        {hasHistory && lastSession && lastGame?.path && (
          <ContinueCard
            testId="home-continue"
            title={t('primary.home.continueTitle')}
            body={`${t(lastGame.nameKey)} · ${t('app.lastResult', { correct: lastSession.correctCount, total: lastSession.questionsCount })}`}
            actionLabel={t('primary.home.continueAction')}
            to={lastGame.path}
          />
        )}

        <div className="cx-home-bottom">
          <strong>{t('primary.notebook.home.bottomTitle')}</strong>
          <p>
            <Link className="cx-text-link" to="/profile" data-testid="home-profile-link">
              {t(nickname ? 'primary.home.changeNickname' : 'primary.home.addNickname')}
            </Link>
            {' · '}
            <Link className="cx-text-link" to="/activity" data-testid="home-progress-link">
              {t('primary.tabs.achievements')}
            </Link>
            {' · '}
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
