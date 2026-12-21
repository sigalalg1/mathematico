import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../../components/MathText';
import { toneForIndex } from '../../../components/activityTones';
import { examActivityLabel, getExamActivity } from '../../../exam/examCatalog';
import { getExamScene, type ExamScene } from '../../../exam/examScenes';
import { answerQuestion, feedbackWhileRunning, skipQuestion, type Exam, type ExamAnswer } from '../../../exam/examSession';
import { giveAnswerFeedback } from '../../../audio/answerFeedback';
import { subjectToneForTopic } from '../../../topicsPicker/subjectTone';
import { AUTO_ADVANCE_MS } from '../../../training/components/TrainingPlayScreen';
import type { TrainingQuestionRenderProps } from '../../../training/components/TrainingPlayScreen';
import { useTestModeExamRun } from '../../../testmode/hooks';
import { CompanionFox } from '../../../wardrobe/CompanionFox';
import { emitCompanionAnswer } from '../../../wardrobe/companionReactions';
import '../../../training/components/TrainingActivity.css';

interface ExamRunProps {
  exam: Exam;
  /** Called with every answer once the last question is done. */
  onFinish: (answers: ExamAnswer[]) => void;
  /** The child confirmed leaving: progress is dropped. */
  onLeave: () => void;
}

/** Draws a custom scene; a component (not a plain call) so the scene's hooks live in their own element. */
function SceneView({ scene, props }: { scene: Extract<ExamScene, { kind: 'custom' }>; props: TrainingQuestionRenderProps<unknown> }) {
  return <>{scene.render(props)}</>;
}

/** "Stop and go back" confirmation: says plainly that the progress is lost. Escape or the stay button keeps going. */
function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const { t } = useTranslation();
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    stayRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onStay();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onStay]);
  return (
    <div className="cxe-backdrop" data-testid="exam-leave-dialog">
      <div className="cxe-dialog" role="dialog" aria-modal="true" aria-labelledby="exam-leave-title" aria-describedby="exam-leave-body">
        <h2 id="exam-leave-title">{t('primary.exam.run.leaveTitle')}</h2>
        <p id="exam-leave-body">{t('primary.exam.run.leaveBody')}</p>
        <div className="cxe-dialog-actions">
          <button type="button" ref={stayRef} className="btn btn-primary" data-testid="exam-leave-stay" onClick={onStay}>
            {t('primary.exam.run.leaveStay')}
          </button>
          <button type="button" className="btn cx-btn-outline" data-testid="exam-leave-confirm" onClick={onLeave}>
            {t('primary.exam.run.leaveConfirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The running exam: one question at a time from the real activities, in the real question views.
 *
 * Feedback at the end (deferred): the question views are only ever handed `phase: 'answering'` and no last
 * answer, so none of them can show a verdict, the right answer or an explanation; an answer moves straight on.
 * Immediate feedback: the view gets `phase: 'feedback'` and the verdict, exactly as in its own practice screen,
 * but there is no retry (an exam takes the first answer) and the child moves on with a button.
 */
export function ExamRun({ exam, onFinish, onLeave }: ExamRunProps) {
  const { t } = useTranslation();
  const total = exam.questions.length;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<ExamAnswer[]>([]);
  const [shown, setShown] = useState<ExamAnswer | null>(null);
  const [announce, setAnnounce] = useState('');
  const [leaving, setLeaving] = useState(false);
  const leaveButtonRef = useRef<HTMLButtonElement>(null);
  const handledRef = useRef(-1);
  useTestModeExamRun(exam, answers, onFinish); // test mode only (?test=1): lets the panel finish the exam

  // Closing the tab or reloading drops the exam, so the browser's own confirmation is asked for.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const { activityId, question } = exam.questions[index];
  const scene = getExamScene(activityId)!;
  const activity = getExamActivity(activityId);

  const goNext = useCallback(
    (nextAnswers: ExamAnswer[]) => {
      if (index === total - 1) {
        onFinish(nextAnswers);
        return;
      }
      setIndex(index + 1);
      setShown(null);
    },
    [index, total, onFinish],
  );

  const record = useCallback(
    (answer: ExamAnswer) => {
      if (handledRef.current === index) return; // a question takes one answer, however fast the taps
      handledRef.current = index;
      const next = [...answers, answer];
      setAnswers(next);
      if (answer.status === 'skipped') {
        emitCompanionAnswer('neutral');
        setAnnounce(t('primary.exam.run.skippedAnnounce'));
        goNext(next);
      } else if (exam.deferred) {
        emitCompanionAnswer('neutral'); // not graded on screen: the fox stays out of right and wrong
        setAnnounce(t('primary.exam.run.answerSaved'));
        goNext(next);
      } else {
        // Immediate-feedback exams only: the child is told right or wrong on screen, so the sound may be too.
        giveAnswerFeedback(answer.status === 'correct'); // once per question: handledRef above
        // The last question's feedback stays up (1.8 s when right, until the button when wrong): room for the fox's mini-dance.
        emitCompanionAnswer(answer.status === 'correct' ? 'correct' : 'wrong', {
          last: index === total - 1,
          holdMs: answer.status === 'correct' ? AUTO_ADVANCE_MS : Number.POSITIVE_INFINITY,
        });
        setShown(answer);
      }
    },
    [answers, exam.deferred, goNext, index, t, total],
  );

  const submit = useCallback((value: string) => record(answerQuestion(exam, index, value)), [exam, index, record]);
  const skip = useCallback(() => record(skipQuestion(exam, index)), [exam, index, record]);

  const feedback = shown ? feedbackWhileRunning(exam, shown) : null;
  const phase = feedback ? 'feedback' : 'answering';
  const lastAnswer = feedback ? { value: feedback.value, isCorrect: feedback.isCorrect, correctAnswer: feedback.correctAnswer } : null;
  const questionKey = `${index}-${question.id}`;

  // A right answer keeps the praise on screen a moment, then the exam moves on by itself (the button still works).
  const correctShown = feedback?.isCorrect === true;
  useEffect(() => {
    if (!correctShown || leaving) return;
    const timer = window.setTimeout(() => goNext(answers), AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [correctShown, leaving, goNext, answers]);

  const closeLeave = useCallback(() => {
    setLeaving(false);
    window.setTimeout(() => leaveButtonRef.current?.focus(), 0);
  }, []);

  return (
    <div className="tr-play cxe-run" data-subject={activity ? subjectToneForTopic(activity.topicId) : undefined} data-testid="exam-run">
      <div className="cxe-run-top">
        <button type="button" ref={leaveButtonRef} className="cx-inline-link cxe-leave" data-testid="exam-leave" onClick={() => setLeaving(true)}>
          {t('primary.exam.run.leave')}
        </button>
        <span className="cxe-mode" data-testid="exam-mode">
          {t(exam.deferred ? 'primary.exam.run.modeDeferred' : 'primary.exam.run.modeImmediate')}
        </span>
      </div>

      <div className="tr-hud">
        <div
          className="tr-progress"
          role="progressbar"
          aria-valuenow={index + 1}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-label={t('primary.exam.run.progressLabel')}
        >
          <span className="tr-progress-bar">
            <span className="tr-progress-fill" style={{ width: `${((index + 1) / total) * 100}%` }} />
          </span>
          <span className="tr-progress-text" dir="ltr" data-testid="exam-progress">
            {index + 1}/{total}
          </span>
        </div>
      </div>
      <p className="cxe-context" data-testid="exam-context">
        {t('primary.exam.run.progress', { current: index + 1, total })}
        {activity && ` · ${t('primary.exam.run.context', { grade: t(`grades.${activity.gradeId}`), activity: examActivityLabel(t, activity) })}`}
      </p>

      {scene.kind === 'custom' ? (
        <div className="tr-custom-question" key={questionKey} data-testid="exam-question">
          <SceneView
            scene={scene}
            props={{
            question: question as never,
            phase,
            lastAnswer,
            mode: 'practice',
            index,
            total,
            promptLabel: t(scene.promptKey),
            submit,
            // The exam moves on by its own button, never from inside a scene.
            advance: () => undefined,
            }}
          />
        </div>
      ) : (
        <div key={questionKey} data-testid="exam-question">
          <div className="tr-question">
            <p className="tr-prompt">{t(scene.promptKey)}</p>
            <MathText className="tr-fact">{`${question.prompt} = ?`}</MathText>
          </div>
          <div className="tr-options">
            {question.options.map((option, position) => {
              const classes = ['tr-option', `tr-option-${toneForIndex(position)}`];
              if (feedback) {
                if (option === feedback.correctAnswer) classes.push('tr-option-correct');
                else if (option === feedback.value) classes.push('tr-option-wrong');
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={classes.join(' ')}
                  data-testid={`tr-option-${option}`}
                  disabled={shown !== null}
                  onClick={() => submit(option)}
                >
                  <MathText>{option}</MathText>
                </button>
              );
            })}
          </div>
          <p className="tr-feedback" role="status" aria-live="polite" data-outcome={feedback ? (feedback.isCorrect ? 'correct' : 'wrong') : undefined} data-testid="exam-feedback">
            {feedback ? (
              feedback.isCorrect ? (
                <span className="tr-feedback-text">
                  <span aria-hidden="true">✓ </span>
                  {t('primary.exam.run.correct')}
                </span>
              ) : (
                <span className="tr-feedback-text">
                  <span aria-hidden="true">✕ </span>
                  {t('primary.exam.run.wrong')} <MathText>{feedback.correctAnswer}</MathText>
                </span>
              )
            ) : (
              ' '
            )}
          </p>
        </div>
      )}

      <div className="cxe-run-actions">
        {shown ? (
          <button type="button" className="btn btn-primary" data-testid="exam-next" onClick={() => goNext(answers)}>
            {t(index === total - 1 ? 'primary.exam.run.finish' : 'primary.exam.run.next')}
          </button>
        ) : (
          <>
            <button type="button" className="cx-inline-link cxe-skip" data-testid="exam-skip" onClick={skip}>
              {t('primary.exam.run.skip')}
            </button>
            <p className="cxt-note cxt-center">{t('primary.exam.run.skipHint')}</p>
          </>
        )}
        {exam.deferred && <p className="cxt-note cxt-center">{t('primary.exam.run.deferredHint')}</p>}
      </div>
      <p className="cxt-sr" role="status" aria-live="polite" data-testid="exam-announce">
        {announce}
      </p>

      <CompanionFox />
      {leaving && <LeaveDialog onStay={closeLeave} onLeave={onLeave} />}
    </div>
  );
}
