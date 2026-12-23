import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getActiveBand } from '../../bands/bands';
import { FoxDanceReplay } from '../../components/primary/FoxDance';
import { MathText } from '../../components/MathText';
import { FoxHappy, TokenIcon } from '../../wardrobe/tokenArt';
import { useFox } from '../../wardrobe/useFox';
import { balanceOf, type PracticeOutcome } from '../../wardrobe/foxStore';
import { RANDOM_DANCE, danceIndex } from '../../wardrobe/manifest';
import { PercentRing } from '../../components/primary/PercentRing';
import { MistakesReview } from '../../components/primary/MistakesReview';
import { reviewItemsFromPractice } from '../../components/primary/summaryReview';
import type {
  TrainingAnswerRecord,
  TrainingImprovement,
  TrainingMode,
  TrainingPersonalBest,
  TrainingSessionResult,
} from '../../types/training';
import { accuracyPercent, formatDuration, secondsPerQuestion } from '../metrics';
import './TrainingActivity.css';

interface TrainingResultsScreenProps {
  result: TrainingSessionResult;
  /** This session's answers, in memory only (not stored). Enables the primary "review my mistakes" view. */
  answers?: TrainingAnswerRecord[];
  mode: TrainingMode;
  /** `null` in practice mode and until a challenge result has been compared. */
  improvement: TrainingImprovement | null;
  /** Bests including the session just played — shown as "what to beat next time". */
  personalBest: TrainingPersonalBest | null;
  onRetrySameConfiguration: () => void;
  onChangeSettings: () => void;
  backTo: string;
  backLabel: string;
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="tr-stat">
      <span className="tr-stat-label">{label}</span>
      <MathText className="tr-stat-value">{value}</MathText>
      {detail && <span className="tr-stat-detail">{detail}</span>}
    </div>
  );
}

/**
 * The one results screen every training activity uses.
 *
 * Accuracy, pace and streak are three separate numbers and stay that way —
 * there is no combined score. Records are celebrated only when something was
 * genuinely beaten; otherwise the result is simply shown next to what there is
 * to aim at next time.
 */
export function TrainingResultsScreen({
  result,
  answers,
  mode,
  improvement,
  personalBest,
  onRetrySameConfiguration,
  onChangeSettings,
  backTo,
  backLabel,
}: TrainingResultsScreenProps) {
  const { t } = useTranslation();
  const [reviewing, setReviewing] = useState(false);
  const reviewItems = answers ? reviewItemsFromPractice(answers) : [];
  const isChallenge = mode === 'challenge';
  const isPrimary = getActiveBand() === 'primary';
  const fox = useFox();
  const [earnedNow, setEarnedNow] = useState<PracticeOutcome | null>(null);
  const { recordPractice } = fox;
  // A practice that reached this screen with at least 5 answered questions counts once (per session id) towards the
  // fox's rewards. Only the primary app has the fox; mastery and stored results are not touched.
  useEffect(() => {
    if (!isPrimary) return;
    const outcome = recordPractice(result.id, result.correctCount + result.incorrectCount, result.correctCount);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the outcome only exists once the practice has been counted
    if (outcome.counted) setEarnedNow(outcome);
  }, [isPrimary, recordPractice, result.id, result.correctCount, result.incorrectCount]);
  const balance = balanceOf(fox.state);
  // The child's chosen celebration dance replaces the random pick; "random" keeps today's behaviour.
  const chosenDance = fox.state.dance !== RANDOM_DANCE ? danceIndex(fox.state.dance) : -1;
  const praiseKey =
    result.accuracy === 1 ? 'praisePerfect' : result.accuracy >= 0.7 ? 'praiseGood' : 'praiseTry';

  const records: string[] = [];
  if (improvement?.accuracy.isRecord) {
    records.push(t('training.results.record.accuracy', { percent: accuracyPercent(result.accuracy) }));
  }
  if (improvement?.pace.isRecord && improvement.pace.improvement !== null) {
    const margin = secondsPerQuestion(improvement.pace.improvement);
    // A gain too small to show as a number is still a record, but claiming an
    // "improvement of 0 seconds" would read as empty hype.
    records.push(
      margin > 0
        ? t('training.results.record.pace', {
            seconds: secondsPerQuestion(result.averageMsPerQuestion),
            improvement: margin,
          })
        : t('training.results.record.paceNarrow', { seconds: secondsPerQuestion(result.averageMsPerQuestion) }),
    );
  }
  if (improvement?.streak.isRecord) {
    records.push(t('training.results.record.streak', { value: result.longestStreak }));
  }

  return (
    <div className="tr-results" data-testid="tr-results">
      {isPrimary && <FoxDanceReplay className="tr-results-mascot" variant={chosenDance >= 0 ? chosenDance : undefined} />}
      <h2 className="tr-results-title">
        {isPrimary
          ? t(isChallenge ? 'primary.practice.resultsChallenge' : 'primary.practice.resultsPractice')
          : t(isChallenge ? 'training.results.challengeTitle' : 'training.results.practiceTitle')}
      </h2>
      {isPrimary && (
        <p className="tr-step-line" data-testid="tr-step-line">
          {t('primary.practice.stepLine')} {t(`primary.practice.${praiseKey}`)}
        </p>
      )}

      <div className="tr-stats">
        {isPrimary && (
          <div className="tr-stat tr-stat-ring">
            <PercentRing
              percent={accuracyPercent(result.accuracy)}
              label={t('primary.practice.percentLabel', { percent: accuracyPercent(result.accuracy) })}
              testId="practice-percent"
            />
          </div>
        )}
        <Stat
          label={t('training.results.accuracyLabel')}
          value={`${result.correctCount}/${result.totalQuestions}`}
          detail={t('training.results.accuracyDetail', { percent: accuracyPercent(result.accuracy) })}
        />
        {isChallenge && (
          <Stat
            label={t('training.results.paceLabel')}
            // Number and unit are split so the three tiles read alike and the
            // unit never wraps down the middle of a narrow phone column.
            value={String(secondsPerQuestion(result.averageMsPerQuestion))}
            detail={t('training.results.paceUnit')}
          />
        )}
        <Stat
          label={t('training.results.streakLabel')}
          value={String(result.longestStreak)}
          detail={t('training.results.streakDetail')}
        />
      </div>

      {/* Total time is context, not a result: one quiet line under the three
          figures that actually matter, and only where time is part of the game. */}
      {isChallenge && (
        <p className="tr-total-time" data-testid="tr-total-time">
          {t('training.results.totalTime', { time: formatDuration(result.totalDurationMs) })}
        </p>
      )}

      {isPrimary && (
        <div className="tr-fox-progress" data-testid="summary-fox-progress">
          {earnedNow && earnedNow.earned > 0 && (
            <div className="tr-fox-earn-row">
              <FoxHappy height={64} className="tr-fox-happy" />
              <p className="tr-fox-earned" role="status" data-testid="summary-tokens-earned">
                <TokenIcon size={22} />
                {t('myFox.earned', { count: earnedNow.earned })}
              </p>
            </div>
          )}
          {earnedNow?.capped && (
            <p className="tr-fox-cap" data-testid="summary-tokens-cap">
              {t('myFox.capReached')}
            </p>
          )}
          <p className="tr-fox-balance" data-testid="summary-tokens-balance">
            <Link className="tr-fox-balance-link" to="/activity?tab=fox" data-testid="summary-fox-link">
              {t('myFox.balanceToFox', { tokens: t('myFox.tokens', { count: balance }) })}
              <span className="tr-fox-balance-chevron" aria-hidden="true">›</span>
            </Link>
          </p>
        </div>
      )}

      {result.accuracy === 1 && !isPrimary && <p className="tr-perfect">{t('training.results.perfect', { total: result.totalQuestions })}</p>}

      {isChallenge && improvement && (
        <section className="tr-improvement" data-testid="tr-improvement">
          {improvement.isFirstAttempt ? (
            <p className="tr-baseline">{t('training.results.firstAttempt')}</p>
          ) : records.length > 0 ? (
            <ul className="tr-records">
              {records.map((line) => (
                <li key={line} className="tr-record">
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tr-neutral">{t('training.results.noNewRecords')}</p>
          )}

          {!improvement.pace.isEligible && (
            <p className="tr-note">{t('training.results.paceNeedsPerfect')}</p>
          )}

          {personalBest && !improvement.isFirstAttempt && (
            <dl className="tr-bests">
              <div className="tr-best">
                <dt>{t('training.results.bestAccuracy')}</dt>
                <dd>
                  <MathText>{`${accuracyPercent(personalBest.bestAccuracy)}%`}</MathText>
                </dd>
              </div>
              {personalBest.bestAverageMsPerQuestion !== null && (
                <div className="tr-best">
                  <dt>{t('training.results.bestPace')}</dt>
                  <dd>
                    {t('training.results.paceValue', {
                      seconds: secondsPerQuestion(personalBest.bestAverageMsPerQuestion),
                    })}
                  </dd>
                </div>
              )}
              <div className="tr-best">
                <dt>{t('training.results.bestStreak')}</dt>
                <dd>
                  <MathText>{String(personalBest.bestLongestStreak)}</MathText>
                </dd>
              </div>
            </dl>
          )}
        </section>
      )}

      {isPrimary && answers && answers.length > 0 && reviewItems.length === 0 && (
        <p className="sr-praise" data-testid="review-praise">{t('primary.exam.review.praise')}</p>
      )}
      {isPrimary ? (
        // Primary (#229): one big "again", a medium "review my mistakes", and a small "change settings" at the bottom side.
        // No link back to the topic: the bottom of the page is for going on.
        <div className="tr-results-actions cx-results-actions">
          <button type="button" className="btn btn-primary tr-again cx-again" onClick={onRetrySameConfiguration}>
            {isChallenge ? t('training.actions.tryAgainSame') : t('primary.practice.again')}
          </button>
          {reviewItems.length > 0 && (
            <button
              type="button"
              className="btn cx-btn-outline tr-review-toggle cx-review-button"
              aria-expanded={reviewing}
              data-testid="tr-review-toggle"
              onClick={() => setReviewing((v) => !v)}
            >
              {t('primary.exam.review.button')}
            </button>
          )}
          {reviewing && reviewItems.length > 0 && (
            <div className="sr-region" data-testid="tr-review">
              <MistakesReview items={reviewItems} />
            </div>
          )}
          <button type="button" className="cx-inline-link cx-change-settings" data-testid="tr-change-settings" onClick={onChangeSettings}>
            {t('training.actions.changeSettings')}
          </button>
        </div>
      ) : (
      <div className="tr-results-actions">
        <button type="button" className="btn btn-primary tr-again" onClick={onRetrySameConfiguration}>
          {isPrimary && !isChallenge
            ? t('primary.practice.again')
            : t(isChallenge ? 'training.actions.tryAgainSame' : 'training.actions.practiceAgain')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onChangeSettings}>
          {t('training.actions.changeSettings')}
        </button>
        <Link className="btn btn-ghost tr-back" to={backTo}>
          {backLabel}
        </Link>
      </div>
      )}
    </div>
  );
}
