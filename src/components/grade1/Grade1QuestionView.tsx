import { useTranslation } from 'react-i18next';
import { MathText } from '../MathText';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import type { G1Question } from '../../grade1/a04a07/common';
import { Grade1Scene } from './Grade1Scenes';
import './Grade1Question.css';

/** Renders any question of the Grade 1 units A04-A07: instruction, picture, equation, big answer tiles and feedback. */
export function Grade1QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G1Question>) {
  const q = question.payload!;
  const { t } = useTranslation();
  const answered = phase === 'feedback' || phase === 'retry';
  // `i18n:<key>` params (item nouns and verbs) are translated; numbers pass through.
  const params = Object.fromEntries(
    Object.entries(q.textParams ?? {}).map(([k, v]) => [k, typeof v === 'string' && v.startsWith('i18n:') ? t(v.slice(5)) : v]),
  );

  return (
    <section className="g1-q" data-testid="g1-question" data-family={q.family}>
      <p className="g1-text">{t(q.textKey, params)}</p>
      {q.scene && <Grade1Scene scene={q.scene} />}
      {q.equation && <MathText className="g1-equation">{q.equation}</MathText>}
      <div className="g1-options" role="group" aria-label={t('grade1.kit.options')}>
        {question.options.map((option) => {
          const classes = ['g1-option'];
          let mark: string | null = null;
          if (answered && lastAnswer) {
            if (option === lastAnswer.correctAnswer) {
              classes.push('g1-option-correct');
              mark = '✓';
            } else if (option === lastAnswer.value) {
              classes.push('g1-option-wrong');
              mark = '✕';
            }
          }
          const labelKey = q.optionLabelKeys?.[option];
          return (
            <button
              key={option}
              type="button"
              className={classes.join(' ')}
              data-testid={`tr-option-${option}`}
              aria-label={labelKey ? t(labelKey) : undefined}
              disabled={phase === 'feedback'}
              onClick={() => submit(option)}
            >
              <MathText>{option}</MathText>
              {mark && (
                <span className="g1-option-mark" aria-hidden="true">
                  {mark}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="g1-feedback" role="status" aria-live="polite" data-outcome={answered && lastAnswer ? (lastAnswer.isCorrect ? 'correct' : 'wrong') : undefined} data-testid="g1-feedback">
        {answered && lastAnswer ? (
          lastAnswer.isCorrect ? (
            <>
              <span className="g1-feedback-icon" aria-hidden="true">
                {'✓'}
              </span>
              {t('primary.practice.feedbackCorrect')}
            </>
          ) : (
            <>
              <span className="g1-feedback-icon" aria-hidden="true">
                {'✕'}
              </span>
              {t('primary.practice.feedbackWrong')} <MathText>{lastAnswer.correctAnswer}</MathText>
              {phase === 'retry' ? ` — ${t('primary.practice.feedbackRetry')}` : ''}
            </>
          )
        ) : (
          ' '
        )}
      </p>
    </section>
  );
}
