import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getActiveBand } from '../../bands/bands';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingMode, TrainingQuestion } from '../../types/training';
import { formatDuration } from '../metrics';
import type { TrainingPhase, TrainingSessionState } from '../useTrainingSession';
import './TrainingActivity.css';

/**
 * What a custom question renderer is handed. Deliberately the same
 * `submit(answer: string)` contract the built-in choice buttons use, so a
 * scene that lets the child assemble an answer (shading parts, tapping a
 * number line, shooting a balloon) needs nothing extra — and generic over the
 * question's payload, so an activity whose question carries structured data
 * (e.g. a fraction model) gets it back fully typed.
 */
export interface TrainingQuestionRenderProps<TPayload = never> {
  question: TrainingQuestion<TPayload>;
  phase: TrainingPhase;
  /** The answer just given, while `phase` is `feedback`. */
  lastAnswer: TrainingSessionState<TPayload>['lastAnswer'];
  mode: TrainingMode;
  /** 0-based position of the current question, and how many there are. */
  index: number;
  total: number;
  /** Already-translated prompt line for this activity. */
  promptLabel: string;
  /** Records the answer. Ignored unless the session is still answering. */
  submit: (answer: string) => void;
  /**
   * Moves on without a correct resubmission. A no-op outside `feedback`/
   * `retry` — most scenes never call this (the built-in choice buttons
   * don't offer it at all); it exists for a scene that wants to let a child
   * stuck on one question move on rather than retry it indefinitely.
   */
  advance: () => void;
}

/** How often the displayed time is refreshed. It is re-read, never counted. */
const TIMER_REFRESH_MS = 500;

/**
 * The challenge clock. It only ever *displays* what the session engine
 * measured: every refresh re-reads the tracked active duration, so a throttled
 * or missed interval tick cannot make the shown time drift from the recorded
 * one, and hidden or paused spans never appear on it.
 */
function TrainingTimer({ getActiveDurationMs }: { getActiveDurationMs: () => number }) {
  const { t } = useTranslation();
  const [elapsedMs, setElapsedMs] = useState(() => getActiveDurationMs());

  useEffect(() => {
    const id = window.setInterval(() => setElapsedMs(getActiveDurationMs()), TIMER_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [getActiveDurationMs]);

  return (
    <span className="tr-timer" data-testid="tr-timer" aria-label={t('training.hud.timerLabel')}>
      <span aria-hidden="true">⏱</span>
      <span dir="ltr">{formatDuration(elapsedMs)}</span>
    </span>
  );
}

interface TrainingPlayScreenProps<TPayload = never> {
  session: TrainingSessionState<TPayload>;
  mode: TrainingMode;
  /** i18n key for the activity's own question prompt line. */
  promptKey: string;
  /**
   * Replaces the default prompt-and-buttons block with the activity's own
   * visual — a game scene, a diagram, anything that can present a prompt and
   * take one of the options as an answer. The HUD, the feedback line and the
   * whole session lifecycle around it stay exactly as they are, which is the
   * point: a picture-based activity gets the full engine for free.
   */
  renderQuestion?: (props: TrainingQuestionRenderProps<TPayload>) => ReactNode;
  /**
   * Suppresses this screen's own generic "Correct! / Wrong, it was X" line.
   * For a custom `renderQuestion` scene that already shows its own verdict
   * and explanation (richer than this generic one), showing both would just
   * duplicate the feedback — the paragraph still renders, reserving its
   * layout space, just without text.
   */
  hideBuiltinFeedback?: boolean;
}

/**
 * The generic answering screen: progress, an optional streak chip, the fact
 * itself and the answer choices.
 *
 * Practice deliberately shows no clock at all: it is meant to feel unhurried,
 * and the time it quietly records is never put in front of the child. A
 * personal challenge does show one, kept small and next to the progress bar —
 * the fact itself stays the thing being looked at. There is never a countdown:
 * nothing runs out, so the timer informs rather than pressures.
 */
/** How long the "well done" stays before the next question appears (primary band). */
export const AUTO_ADVANCE_MS = 1800;

export function TrainingPlayScreen<TPayload = never>({
  session,
  mode,
  promptKey,
  renderQuestion,
  hideBuiltinFeedback,
}: TrainingPlayScreenProps<TPayload>) {
  const { t } = useTranslation();
  const { question, lastAnswer, phase } = session;
  const isPrimary = getActiveBand() === 'primary';
  const { advance } = session;
  const correctShown = phase === 'feedback' && lastAnswer?.isCorrect === true;

  // Primary band: after a right answer the praise stays a moment, then the next question comes by itself.
  useEffect(() => {
    if (!isPrimary || !correctShown) return;
    const timer = window.setTimeout(advance, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [isPrimary, correctShown, advance, question]);

  return (
    <div className={`tr-play${renderQuestion ? ' tr-play-custom' : ''}`}>
      {isPrimary && (
        <p className="tr-meta" data-testid="tr-meta">
          <span>{t(mode === 'challenge' ? 'primary.notebook.practice.modeChallenge' : 'primary.notebook.practice.modePractice')}</span>
          <span>{t('primary.notebook.practice.questionOf', { current: session.index + 1, total: session.total })}</span>
        </p>
      )}
      <div className="tr-hud">
        <div
          className="tr-progress"
          role="progressbar"
          aria-valuenow={session.index + 1}
          aria-valuemin={1}
          aria-valuemax={session.total}
          aria-label={t('training.hud.progress', { current: session.index + 1, total: session.total })}
        >
          <span className="tr-progress-bar">
            <span
              className="tr-progress-fill"
              style={{ width: `${((session.index + 1) / session.total) * 100}%` }}
            />
          </span>
          <span className="tr-progress-text" dir="ltr">
            {session.index + 1}/{session.total}
          </span>
        </div>
        {mode === 'challenge' && <TrainingTimer getActiveDurationMs={session.getActiveDurationMs} />}
        {mode === 'challenge' && (
          <span className={`tr-streak${session.currentStreak > 0 ? ' tr-streak-on' : ''}`} data-testid="tr-streak">
            {t('training.hud.streak', { value: session.currentStreak })}
          </span>
        )}
      </div>

      {renderQuestion ? (
        renderQuestion({
          question,
          phase,
          lastAnswer,
          mode,
          index: session.index,
          total: session.total,
          promptLabel: t(promptKey),
          submit: session.submit,
          advance: session.advance,
        })
      ) : (
        <>
          <div className="tr-question" data-testid="tr-question">
            <p className="tr-prompt">{t(promptKey)}</p>
            <MathText className="tr-fact">{`${question.prompt} = ?`}</MathText>
          </div>

          <div className="tr-options">
            {question.options.map((option, position) => {
              // Rotating pastel tints, the same device the grade 3–4 activity
              // tiles use, so the answer choices read as playful, not as a form.
              const classes = ['tr-option', `tr-option-${toneForIndex(position)}`];
              if (phase !== 'answering' && lastAnswer) {
                if (option === lastAnswer.correctAnswer) classes.push('tr-option-correct');
                else if (option === lastAnswer.value) classes.push('tr-option-wrong');
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={classes.join(' ')}
                  data-testid={`tr-option-${option}`}
                  // Disabled only for the brief feedback beat — re-enabled during
                  // `retry` so a wrong answer can be corrected in place.
                  disabled={phase === 'feedback'}
                  onClick={() => session.submit(option)}
                >
                  <MathText>{option}</MathText>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/*
        The correct answer is rendered through MathText rather than interpolated
        into the sentence: `<`, `>` and `a/b` are mathematical notation, and
        inside the Hebrew RTL line the comparison signs would be bidi-mirrored
        into their opposite — the feedback would then state the wrong answer.
      */}
      <p
        className="tr-feedback"
        role="status"
        aria-live="polite"
        data-outcome={!hideBuiltinFeedback && (phase === 'feedback' || phase === 'retry') && lastAnswer ? (lastAnswer.isCorrect ? 'correct' : 'wrong') : undefined}
      >
        {!hideBuiltinFeedback && (phase === 'feedback' || phase === 'retry') && lastAnswer ? (
          lastAnswer.isCorrect ? (
            t(isPrimary ? 'primary.practice.feedbackCorrect' : 'training.feedback.correct')
          ) : isPrimary ? (
            <span className="tr-feedback-text">
              {t('primary.practice.feedbackWrong')} <MathText>{lastAnswer.correctAnswer}</MathText>
              {` — ${t('primary.practice.feedbackRetry')}`}
            </span>
          ) : (
            <>
              {t('training.feedback.wrongLabel')} <MathText>{lastAnswer.correctAnswer}</MathText>
            </>
          )
        ) : (
          ' '
        )}
      </p>
      {isPrimary && (
        <div className="tr-session-nav">
          <span className="tr-session-badge">{t('primary.notebook.practice.everyTry')}</span>
        </div>
      )}
    </div>
  );
}
