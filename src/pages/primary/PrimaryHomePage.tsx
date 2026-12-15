import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { LegalLinks } from '../../components/LegalLinks';
import { Mascot } from '../../components/primary/Mascot';
import { ChecklistArt, ContinueCard, RouteCard, TargetArt } from '../../components/primary/proto';
import { findGame } from '../../data/games';
import { useProfileSettings } from '../../profile/useProfileSettings';
import { useLastSession } from '../useLastSession';

/**
 * In-app home of the primary app (/home): three entry cards, a "continue" strip
 * only when a real last session exists (otherwise an inviting message), and a
 * link to the real progress screen. Greets by the profile nickname when set.
 *
 * "Exam prep" and "My practice" have no working screen yet, so their cards are
 * disabled with a "soon" tag (docs/primary-design/prototype-mapping.md).
 */
export function PrimaryHomePage() {
  const { t } = useTranslation();
  const { nickname } = useProfileSettings();
  const lastSession = useLastSession();
  const lastGame = lastSession ? findGame(lastSession.gameId) : undefined;
  const hasHistory = Boolean(lastSession && lastGame?.path);
  const soon = t('primary.tabs.soon');

  const greeting = nickname
    ? t(hasHistory ? 'primary.home.greetingNamedReturning' : 'primary.home.greetingNamedNew', { name: nickname })
    : t(hasHistory ? 'primary.home.greetingReturning' : 'primary.home.greetingNew');

  return (
    <PageLayout
      title={t('primary.home.pageTitle')}
      titleUnderline
      eyebrow={
        <>
          <span data-testid="home-greeting">{greeting}</span>
          <Link className="cx-inline-link" to="/profile" data-testid="home-profile-link">
            {t(nickname ? 'primary.home.changeNickname' : 'primary.home.addNickname')}
          </Link>
        </>
      }
    >
      <div className="cx-home" data-testid="primary-home">
        <section className="cx-route-cards" aria-label={t('primary.home.routesLabel')}>
          <RouteCard
            testId="home-card-topic"
            tone="purple"
            art={<TargetArt />}
            title={t('primary.home.topic.title')}
            description={t('primary.home.topic.body')}
            actionLabel={t('primary.home.topic.action')}
            to="/topics"
            primary
          />
          <RouteCard
            testId="home-card-exam"
            tone="orange"
            art={<ChecklistArt />}
            title={t('primary.home.exam.title')}
            description={t('primary.home.exam.body')}
            actionLabel={t('primary.home.exam.action')}
            soon
            soonLabel={soon}
          />
          <RouteCard
            testId="home-card-personal"
            tone="lime"
            art={<Mascot pose="cheer" />}
            title={t('primary.home.personal.title')}
            description={t('primary.home.personal.body')}
            actionLabel={t('primary.home.personal.action')}
            soon
            soonLabel={soon}
          />
        </section>

        {hasHistory && lastSession && lastGame?.path ? (
          <ContinueCard
            testId="home-continue"
            title={t('primary.home.continueTitle')}
            body={`${t(lastGame.nameKey)} · ${t('app.lastResult', { correct: lastSession.correctCount, total: lastSession.questionsCount })}`}
            actionLabel={t('primary.home.continueAction')}
            to={lastGame.path}
          />
        ) : (
          <ContinueCard testId="home-invite" title={t('primary.home.inviteTitle')} body={t('primary.home.inviteBody')} />
        )}

        <p className="cx-home-foot">
          <span>{t('primary.home.footLine')}</span>
          <Link className="cx-inline-link" to="/activity" data-testid="home-progress-link">
            {t('primary.home.progressLink')}
          </Link>
        </p>
        <LegalLinks />
      </div>
    </PageLayout>
  );
}
