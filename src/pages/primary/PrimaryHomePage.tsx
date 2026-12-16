import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { LegalLinks } from '../../components/LegalLinks';
import { CourtScene } from '../../components/primary/CourtScene';
import { NotebookIcon, type NotebookIconName } from '../../components/primary/NotebookIcon';
import { ContinueCard } from '../../components/primary/proto';
import { useAuth } from '../../auth/useAuth';
import { findGame } from '../../data/games';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { readSavedList, restoreSavedList } from '../../exam/examComposer';
import { getExamGrades } from '../../exam/examCatalog';
import { PERSONAL_QUESTION_COUNT, personalPracticeGrade } from '../../exam/personalPractice';
import { personalStartPath, readPersonalChoice, writePersonalChoice, type PersonalChoice } from '../../exam/practiceLevel';
import { useIsDifficultyLocked } from '../../licensing/access';
import { PersonalChooser } from './PersonalChooser';
import { buildStartPath, findPickerChoice, getPickerGrades, locateActivity, resolveCount } from '../../topicsPicker/catalog';
import { readLastChoices } from '../../topicsPicker/lastChoices';
import { useLastSession } from '../useLastSession';

interface HomeCardProps {
  testId: string;
  icon: NotebookIconName;
  tone: 'teal' | 'orange' | 'lime';
  title: string;
  body: string;
  label: string;
  children: ReactNode;
}

/** One of the three equal entry cards of the home screen: tinted icon tile, title, line, default label, actions. */
function HomeCard({ testId, icon, tone, title, body, label, children }: HomeCardProps) {
  return (
    <article className={`cx-home-card cx-home-card-${tone}`} data-testid={testId}>
      <div className="cx-card-symbol" aria-hidden="true">
        <NotebookIcon name={icon} size={65} />
      </div>
      <h2>{title}</h2>
      <p className="cx-home-card-body">{body}</p>
      <p className="cx-default-label" data-testid={`${testId}-label`}>
        {label}
      </p>
      {children}
    </article>
  );
}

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
  const navigate = useNavigate();
  const isDifficultyLocked = useIsDifficultyLocked();
  const [chooserOpen, setChooserOpen] = useState(false);
  const [savedChoice, setSavedChoice] = useState<PersonalChoice | null>(() => readPersonalChoice(userId));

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
  // A grade and level the learner chose before (remembered in localStorage) win; "personalPracticeGrade" validates every grade.
  const examGrades = useMemo(() => getExamGrades(), []);
  const rememberedGrade = savedChoice && examGrades.includes(savedChoice.gradeId) ? savedChoice : null;
  const personalGrade = useMemo(() => {
    if (rememberedGrade) return rememberedGrade.gradeId;
    const located = lastSession ? locateActivity(lastSession.gameId) : undefined;
    return personalPracticeGrade(located?.gradeId ?? quick?.gradeId ?? null);
  }, [lastSession, quick, rememberedGrade]);
  const personalLevel = rememberedGrade?.level ?? null;

  const startChosen = (choice: PersonalChoice) => {
    writePersonalChoice(userId, choice);
    setSavedChoice(choice);
    setChooserOpen(false);
    navigate(personalStartPath(choice));
  };

  const greeting = nickname
    ? t(hasHistory ? 'primary.home.greetingNamedReturning' : 'primary.home.greetingNamedNew', { name: nickname })
    : null;

  const topicLabel = quick
    ? [t(quick.topicNameKey), t(`grades.${quick.gradeId}`), quick.count !== null ? t('primary.notebook.home.questions', { count: quick.count }) : null]
        .filter(Boolean)
        .join(' · ')
    : t('primary.notebook.home.topic.labelNone');

  return (
    <PageLayout title={t('primary.home.pageTitle')} home>
      <div className="cx-home" data-testid="primary-home">
        <section className="cx-home-heading">
          {greeting && (
            <div className="cx-welcome-inline" data-testid="home-greeting">
              {greeting}
            </div>
          )}
          <h1>
            {t('primary.notebook.home.headingLine1')}
            <br />
            {t('primary.notebook.home.headingLine2')}
          </h1>
          <p>{t('primary.notebook.home.subtitle')}</p>
        </section>

        <CourtScene />

        <section className="cx-home-cards" aria-label={t('primary.home.routesLabel')}>
          <HomeCard
            testId="home-card-topic"
            icon="target"
            tone="teal"
            title={t('primary.notebook.home.topic.title')}
            body={t('primary.notebook.home.topic.body')}
            label={topicLabel}
          >
            <Link className="btn btn-primary" to={quick?.path ?? '/topics'} data-testid="home-topic-start">
              {t(quick ? 'primary.notebook.home.topic.action' : 'primary.home.topic.action')}
            </Link>
            <Link className="cx-mini-link" to="/topics">
              {t('primary.notebook.home.topic.other')}
            </Link>
          </HomeCard>

          <HomeCard
            testId="home-card-exam"
            icon="test"
            tone="orange"
            title={t('primary.notebook.home.exam.title')}
            body={t('primary.notebook.home.exam.body')}
            label={savedCount > 0 ? t('primary.notebook.home.exam.labelSaved', { count: savedCount }) : t('primary.notebook.home.exam.labelNone')}
          >
            <Link className="btn" to="/exam" data-testid="home-exam-build">
              {t('primary.notebook.home.exam.action')}
            </Link>
            {savedCount > 0 ? (
              <Link className="cx-mini-link" to="/exam?start=saved" data-testid="home-exam-saved">
                {t('primary.notebook.home.exam.quick')}
              </Link>
            ) : (
              <span className="cx-mini-link cx-mini-link-spacer" aria-hidden="true">{'\u00a0'}</span>
            )}
          </HomeCard>

          <HomeCard
            testId="home-card-personal"
            icon="path"
            tone="lime"
            title={t('primary.notebook.home.personal.title')}
            body={t('primary.notebook.home.personal.body')}
            label={
              personalGrade === null
                ? t('primary.notebook.home.personal.labelNone')
                : personalLevel
                  ? t('primary.notebook.home.personal.labelLevel', {
                      grade: t(`grades.${personalGrade}`),
                      level: t(`primary.notebook.home.personal.level.${personalLevel}`),
                      count: PERSONAL_QUESTION_COUNT,
                    })
                  : t('primary.notebook.home.personal.label', { grade: t(`grades.${personalGrade}`), count: PERSONAL_QUESTION_COUNT })
            }
          >
            {personalGrade === null ? (
              <span className="btn btn-soft is-disabled" aria-disabled="true">
                {t('primary.notebook.home.personal.action')}
              </span>
            ) : (
              <Link className="btn btn-soft" to={personalStartPath({ gradeId: personalGrade, level: personalLevel })} data-testid="home-personal-start">
                {t('primary.notebook.home.personal.action')}
              </Link>
            )}
            {personalGrade === null ? (
              <span className="cx-mini-link cx-mini-link-spacer" aria-hidden="true">{'\u00a0'}</span>
            ) : (
              <button type="button" className="cx-mini-link" data-testid="home-personal-choose" onClick={() => setChooserOpen(true)}>
                {t('primary.notebook.home.personal.choose')}
              </button>
            )}
          </HomeCard>
        </section>

        {chooserOpen && personalGrade !== null && (
          <PersonalChooser
            grades={examGrades}
            initial={{ gradeId: personalGrade, level: personalLevel }}
            levelsLocked={isDifficultyLocked('intermediate')}
            onStart={startChosen}
            onClose={() => setChooserOpen(false)}
          />
        )}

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
