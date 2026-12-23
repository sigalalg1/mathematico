import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { getActiveBand } from '../../bands/bands';
import { subjectToneForActivity } from '../../topicsPicker/subjectTone';
import { useIsDifficultyLocked } from '../../licensing/access';
import { useGameSessionTracking } from '../../hooks/useGameSessionTracking';
import type {
  TrainingActivityDefinition,
  TrainingConfiguration,
  TrainingImprovement,
  TrainingMode,
} from '../../types/training';
import { isChallengeEligible, resolveConfiguration } from '../configuration';
import { useTrainingRecords } from '../useTrainingRecords';
import { useTrainingSession } from '../useTrainingSession';
import type { TrainingClock } from '../clock';
import { useTestModePracticeRun } from '../../testmode/hooks';
import { CompanionFox } from '../../wardrobe/CompanionFox';
import { emitCompanionAnswer } from '../../wardrobe/companionReactions';
import { TrainingPlayScreen, type TrainingQuestionRenderProps } from './TrainingPlayScreen';
import { TrainingResultsScreen } from './TrainingResultsScreen';
import { TrainingSetupScreen } from './TrainingSetupScreen';
import { useLocalProfileId } from '../../profile/useChildProfiles';
import { initialPracticeSetup, readPracticeSetup, rememberPracticeSetup } from '../practiceSetup';
import './TrainingActivity.css';

/**
 * How long the answer feedback stays on screen before the next question. These
 * pauses are app-controlled, so the engine deliberately excludes them from the
 * child's measured think time — a wrong answer showing for longer can never
 * make the next question look slower.
 */
const CORRECT_FEEDBACK_MS = 450;
const WRONG_FEEDBACK_MS = 1200;

/** How long the answer feedback stays on screen, per outcome. */
export interface TrainingFeedbackTiming {
  correct: number;
  wrong: number;
}

interface TrainingActivityScreenProps<TPayload = never> {
  activity: TrainingActivityDefinition<TPayload>;
  /** Activity title, back link and grade pill for the page shell. */
  titleKey: string;
  contextLabel: string;
  backTo: string;
  backLabel: string;
  /** Shown above the fact on every question. */
  promptKey: string;
  /**
   * Lets an activity draw its own question scene (a game scene, a shaded
   * model, a number line) in place of the default fact-and-choices layout.
   * Everything else — setup, session, timing, results — stays shared.
   */
  renderQuestion?: (props: TrainingQuestionRenderProps<TPayload>) => ReactNode;
  /**
   * Lengthens the feedback beat for a renderer whose answer animation needs
   * longer than the plain buttons do. Excluded from the child's measured think
   * time either way, so a slower beat can never make their pace look worse.
   */
  feedbackTiming?: TrainingFeedbackTiming;
  /** See `TrainingPlayScreen`'s prop of the same name. */
  hideBuiltinFeedback?: boolean;
  /** Injected in tests so timings are exact. */
  clock?: TrainingClock;
}

/**
 * The full practice / personal-challenge experience for any activity that
 * declares training capabilities: configuration, the session itself, records
 * and results. A second activity needs a question generator and its own copy —
 * not another copy of this screen.
 */
export function TrainingActivityScreen<TPayload = never>({
  activity,
  titleKey,
  contextLabel,
  backTo,
  backLabel,
  promptKey,
  renderQuestion,
  feedbackTiming,
  hideBuiltinFeedback,
  clock,
}: TrainingActivityScreenProps<TPayload>) {
  const { t } = useTranslation();
  const { capabilities } = activity;

  // A "beat this record" link from the activity page arrives as query params
  // (see `buildRecordLaunchPath`) rather than route state, so a page refresh
  // or a shared link still lands on the exact same configuration.
  const [searchParams] = useSearchParams();
  const presetDifficultyId = searchParams.get('difficulty');
  const presetQuestionCount = Number(searchParams.get('count'));
  const shouldAutoStart = searchParams.get('start') === '1';

  const [mode, setMode] = useState<TrainingMode>(searchParams.get('mode') === 'challenge' ? 'challenge' : 'practice');
  // Primary band: without a preset in the link, the setup opens on the child's last choice, else 10 questions on the easiest
  // level (owner's request). Other bands keep the activity's own defaults.
  const localId = useLocalProfileId();
  const isPrimary = getActiveBand() === 'primary';
  // Only for the setup step itself: a link that starts at once (start=1) keeps the activity's own defaults.
  const [primarySetup] = useState(() => (isPrimary && !shouldAutoStart ? initialPracticeSetup(activity.id, capabilities, readPracticeSetup(localId)) : null));
  const [chosenDifficultyId, setDifficultyId] = useState<string | null>(
    presetDifficultyId && capabilities.difficulties.some((option) => option.id === presetDifficultyId)
      ? presetDifficultyId
      : (primarySetup ? primarySetup.difficultyId : capabilities.defaultDifficultyId),
  );
  // Licensing: a level the plan does not include (default, URL preset or stale
  // choice) falls back to the first free one. Derived, so it follows the plan.
  const isDifficultyLocked = useIsDifficultyLocked();
  const difficultyId =
    chosenDifficultyId !== null && isDifficultyLocked(chosenDifficultyId)
      ? (capabilities.difficulties.find((option) => !isDifficultyLocked(option.id))?.id ?? chosenDifficultyId)
      : chosenDifficultyId;
  const [questionCount, setQuestionCount] = useState(
    capabilities.questionCounts.includes(presetQuestionCount) ? presetQuestionCount : (primarySetup?.count ?? capabilities.defaultQuestionCount),
  );
  const [run, setRun] = useState<{ configuration: TrainingConfiguration; mode: TrainingMode; key: number } | null>(null);

  // Switching to challenge mode may leave a length that is not challenge-eligible.
  const chooseMode = useCallback(
    (next: TrainingMode) => {
      setMode(next);
      if (next === 'challenge' && !isChallengeEligible(capabilities, questionCount)) {
        setQuestionCount(capabilities.challengeQuestionCounts[0] ?? capabilities.defaultQuestionCount);
      }
    },
    [capabilities, questionCount],
  );

  const start = useCallback(() => {
    setRun((previous) => ({
      configuration: resolveConfiguration(activity.id, capabilities, { difficultyId, questionCount }),
      mode,
      key: (previous?.key ?? 0) + 1,
    }));
  }, [activity.id, capabilities, difficultyId, mode, questionCount]);

  // Started by the child from the setup screen: that is the choice to remember (a link that auto-starts is not).
  const startFromSetup = useCallback(() => {
    if (isPrimary) rememberPracticeSetup(localId, activity.id, questionCount, difficultyId);
    start();
  }, [isPrimary, localId, activity.id, questionCount, difficultyId, start]);

  // Jumps straight past the setup screen for a "beat this record" link, so the
  // child doesn't have to re-pick settings they already chose once.
  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (!shouldAutoStart || hasAutoStarted.current) return;
    hasAutoStarted.current = true;
    start();
  }, [shouldAutoStart, start]);

  // A quiet "your record" preview for the currently selected settings — never
  // a live comparison, just what's already true before the child presses
  // start. Reuses the same records lookup a run itself uses, so it can never
  // disagree with what the results screen later shows.
  const previewConfiguration = resolveConfiguration(activity.id, capabilities, { difficultyId, questionCount });
  const { personalBest: previewBest } = useTrainingRecords(
    previewConfiguration,
    capabilities.paceRecordMinAccuracy,
    run === null && mode === 'challenge',
  );

  // Primary app: the setup screen's start button sits in the bar held to the bottom of the window (#227, #228).
  const setupInBar = isPrimary && run === null;
  const chosenDifficulty = capabilities.difficulties.find((option) => option.id === difficultyId);
  const bottomBar = setupInBar ? (
    <>
      <p className="cx-bottom-bar-text" data-testid="tr-bottom-summary">
        {[chosenDifficulty ? t(chosenDifficulty.labelKey) : null, t('primary.practice.questionsCount', { count: questionCount })]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <button type="button" className="btn btn-primary cx-bottom-start" data-testid="tr-start" onClick={startFromSetup}>
        {t(`primary.practice.${mode === 'challenge' ? 'startChallenge' : 'startPractice'}`)}
      </button>
    </>
  ) : undefined;

  return (
    <PageLayout
      bottomBar={bottomBar}
      title={t(titleKey)}
      context={contextLabel}
      backTo={backTo}
      backLabel={backLabel}
      subtitle={run ? undefined : t(`${activity.i18nPrefix}.intro`)}
      variant="game"
      subject={getActiveBand() === 'primary' ? subjectToneForActivity(activity.id) : undefined}
    >
      {run === null ? (
        <TrainingSetupScreen
          activity={activity}
          mode={mode}
          difficultyId={difficultyId}
          questionCount={questionCount}
          onModeChange={chooseMode}
          onDifficultyChange={setDifficultyId}
          onQuestionCountChange={setQuestionCount}
          onStart={startFromSetup}
          startInBar={setupInBar}
          targetPaceMs={mode === 'challenge' ? (previewBest?.bestAverageMsPerQuestion ?? null) : null}
        />
      ) : (
        <TrainingRun
          // A fresh configuration is a fresh run, never a mutated one.
          key={run.key}
          activity={activity}
          configuration={run.configuration}
          mode={run.mode}
          promptKey={promptKey}
          renderQuestion={renderQuestion}
          feedbackTiming={feedbackTiming}
          hideBuiltinFeedback={hideBuiltinFeedback}
          backTo={backTo}
          backLabel={backLabel}
          clock={clock}
          onChangeSettings={() => setRun(null)}
        />
      )}
    </PageLayout>
  );
}

interface TrainingRunProps<TPayload> {
  activity: TrainingActivityDefinition<TPayload>;
  configuration: TrainingConfiguration;
  mode: TrainingMode;
  promptKey: string;
  renderQuestion?: (props: TrainingQuestionRenderProps<TPayload>) => ReactNode;
  feedbackTiming?: TrainingFeedbackTiming;
  hideBuiltinFeedback?: boolean;
  backTo: string;
  backLabel: string;
  clock?: TrainingClock;
  onChangeSettings: () => void;
}

/** One session of a fixed configuration, with its records and results. */
function TrainingRun<TPayload>({
  activity,
  configuration,
  mode,
  promptKey,
  renderQuestion,
  feedbackTiming,
  hideBuiltinFeedback,
  backTo,
  backLabel,
  clock,
  onChangeSettings,
}: TrainingRunProps<TPayload>) {
  const session = useTrainingSession({ activity, configuration, mode, clock });
  useTestModePracticeRun(session); // test mode only (?test=1): lets the panel finish the practice
  const isChallenge = mode === 'challenge';
  const { personalBest, save } = useTrainingRecords(
    configuration,
    activity.capabilities.paceRecordMinAccuracy,
    isChallenge,
  );
  const [improvement, setImprovement] = useState<TrainingImprovement | null>(null);

  // Training sessions also land in the app-wide activity log, so the unit's
  // "completed" badge and the progress screen keep working unchanged.
  useGameSessionTracking(activity.id, {
    total: session.total,
    score: session.correctCount,
    completed: session.phase === 'completed',
    mistakes: session.answers
      .filter((answer) => !answer.isCorrect)
      .map((answer) => ({
        questionId: answer.questionId,
        selectedAnswer: answer.answer,
        correctAnswer: answer.correctAnswer,
      })),
    roundKey: session.roundKey,
  });

  // A correct answer's feedback beat, then the next question. A wrong
  // answer's feedback beat instead hands control back to the child on the
  // same question — see `retry` — so they get the chance to pick the right
  // answer themselves rather than being carried past their own mistake.
  const { phase, lastAnswer, advance, retry: retrySameQuestion } = session;
  useEffect(() => {
    if (phase !== 'feedback' || !lastAnswer) return undefined;
    const beat = lastAnswer.isCorrect
      ? (feedbackTiming?.correct ?? CORRECT_FEEDBACK_MS)
      : (feedbackTiming?.wrong ?? WRONG_FEEDBACK_MS);
    const timer = window.setTimeout(lastAnswer.isCorrect ? advance : retrySameQuestion, beat);
    return () => window.clearTimeout(timer);
  }, [phase, lastAnswer, advance, retrySameQuestion, feedbackTiming?.correct, feedbackTiming?.wrong]);

  // The companion fox reacts to each graded answer. The last question's correct answer also says how long the feedback stays,
  // so the fox only starts its end-of-practice dance where it would be seen (the summary has its own dance otherwise).
  const { index: questionIndex, total: questionTotal } = session;
  const correctHoldMs = feedbackTiming?.correct ?? CORRECT_FEEDBACK_MS;
  useEffect(() => {
    if (phase !== 'feedback' || !lastAnswer) return;
    emitCompanionAnswer(lastAnswer.isCorrect ? 'correct' : 'wrong', {
      last: lastAnswer.isCorrect && questionIndex === questionTotal - 1,
      holdMs: correctHoldMs,
    });
  }, [phase, lastAnswer, questionIndex, questionTotal, correctHoldMs]);

  const result = session.result;
  useEffect(() => {
    if (!result || !isChallenge) return;
    let cancelled = false;
    save(result)
      .then((comparison) => {
        if (!cancelled) setImprovement(comparison);
      })
      .catch(() => {
        // The result is still shown; only the comparison is missing.
      });
    return () => {
      cancelled = true;
    };
    // `save` is stable per configuration; the comparison runs once per result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, isChallenge]);

  const retry = useCallback(() => {
    setImprovement(null);
    session.restart();
    // `session.restart` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.restart]);

  if (result) {
    return (
      <TrainingResultsScreen
        result={result}
        answers={session.answers}
        mode={mode}
        improvement={improvement}
        personalBest={personalBest}
        onRetrySameConfiguration={retry}
        onChangeSettings={onChangeSettings}
        backTo={backTo}
        backLabel={backLabel}
      />
    );
  }

  return (
    <>
      <TrainingPlayScreen
        session={session}
        mode={mode}
        promptKey={promptKey}
        renderQuestion={renderQuestion}
        hideBuiltinFeedback={hideBuiltinFeedback}
      />
      <CompanionFox />
    </>
  );
}
