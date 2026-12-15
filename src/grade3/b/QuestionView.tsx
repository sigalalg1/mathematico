import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade2/b/params';
import { parseWholeNumber, quotientText } from './common';
import type { G3Payload } from './types';
import { Visual } from './visuals/Visual';
import '../../grade2/b/grade2b.css';
import './grade3b.css';

function NumberEntry({ locked, onSubmit }: { locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (parseWholeNumber(value) === null) return setInvalid(true);
    setInvalid(false);
    onSubmit(value);
  };
  return (
    <form className="g2b-entry" onSubmit={handle} noValidate>
      <label className="g2b-entry-label" htmlFor="g3b-entry-input">
        {t('grade3b.common.entryLabel')}
      </label>
      <div className="g2b-entry-row">
        <input
          id="g3b-entry-input"
          className="g2b-entry-input"
          data-testid="g3b-entry"
          dir="ltr"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={value}
          disabled={locked}
          aria-invalid={invalid}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
        />
        <button type="submit" className="btn-primary g2b-entry-submit" data-testid="g3b-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade3b.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g2b-entry-error" role="alert">
          {t('grade3b.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** Two boxes: the quotient and the remainder. Submitted as `q R r`. */
function PairEntry({ locked, onSubmit }: { locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [quotient, setQuotient] = useState('');
  const [remainder, setRemainder] = useState('');
  const [invalid, setInvalid] = useState(false);
  const handle = (event: FormEvent) => {
    event.preventDefault();
    const q = parseWholeNumber(quotient);
    const r = parseWholeNumber(remainder);
    if (q === null || r === null) return setInvalid(true);
    setInvalid(false);
    onSubmit(quotientText(q, r));
  };
  const field = (id: string, testId: string, label: string, value: string, set: (value: string) => void) => (
    <div className="g3b-pair-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="g2b-entry-input"
        data-testid={testId}
        dir="ltr"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={3}
        value={value}
        disabled={locked}
        aria-invalid={invalid}
        onChange={(event) => {
          set(event.target.value);
          setInvalid(false);
        }}
      />
    </div>
  );
  return (
    <form className="g2b-entry" onSubmit={handle} noValidate>
      <div className="g3b-pair">
        {field('g3b-entry-quotient', 'g3b-entry-quotient', t('grade3b.common.quotientLabel'), quotient, setQuotient)}
        {field('g3b-entry-remainder', 'g3b-entry-remainder', t('grade3b.common.remainderLabel'), remainder, setRemainder)}
        <button type="submit" className="btn-primary g2b-entry-submit" data-testid="g3b-entry-submit" disabled={locked || quotient.trim() === '' || remainder.trim() === ''}>
          {t('grade3b.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g2b-entry-error" role="alert">
          {t('grade3b.common.pairInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 3 question: instruction, expression, picture, answer control and a short, kind hint after a miss. */
export function Grade3bQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G3Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className="g2b-q g2b-q-text" data-testid="g3b-question" data-response={q.response}>
      <p className="g2b-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className={q.math.length > 14 ? 'g2b-math is-long' : 'g2b-math'} data-testid="g3b-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="g2b-visual">
        <Visual visual={q.visual} />
      </div>

      {q.response === 'choice' ? (
        <div className="tr-options g2b-options" role="group" aria-label={t('grade3b.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g2b-option'];
            if (q.optionStyle === 'label') classes.push('g3b-label-option');
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                {q.optionStyle === 'label' ? <span>{t(`${q.labelPrefix}.${option}`)}</span> : <MathText>{option}</MathText>}
                {isPicked && (
                  <span className="g2b-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} />
      ) : (
        <PairEntry locked={locked} onSubmit={submit} />
      )}

      <div className="g2b-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g2b-feedback is-correct" data-testid="g3b-feedback" data-outcome="correct">
            <span className="g2b-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade3b.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g2b-feedback is-wrong" data-testid="g3b-feedback" data-outcome="wrong">
            <span className="g2b-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade3b.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade3b.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
