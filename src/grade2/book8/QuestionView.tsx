import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { parseSentence } from '../b/sentence';
import { parseWholeNumber, B8_PREFIX } from './common';
import { numberWords } from './numbers';
import { resolveParams } from './params';
import type { B8OptionMode, B8Payload } from './types';
import { Book8Visual } from './visuals/Book8Visuals';
import '../b/grade2b.css';
import './grade2book8.css';

function OptionContent({ option, mode }: { option: string; mode: B8OptionMode }) {
  const { t } = useTranslation();
  switch (mode) {
    case 'term':
      return <span>{t(`${B8_PREFIX}.terms.${option}`)}</span>;
    case 'words':
      return <span className="b8-words">{numberWords((key) => t(key), Number(option))}</span>;
    case 'rule':
      return <span>{t(`${B8_PREFIX}.rule.${option.startsWith('+') ? 'up' : 'down'}`, { n: option.slice(1) })}</span>;
    default:
      return <MathText>{option}</MathText>;
  }
}

function Entry({ kind, locked, onSubmit }: { kind: 'number' | 'sentence'; locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const handle = (event: FormEvent) => {
    event.preventDefault();
    const readable = kind === 'number' ? parseWholeNumber(value) !== null : parseSentence(value) !== null;
    if (!readable) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(value);
  };

  return (
    <form className="g2b-entry" onSubmit={handle} noValidate>
      <label className="g2b-entry-label" htmlFor="b8-entry-input">
        {t(kind === 'number' ? 'grade2book8.common.entryLabel' : 'grade2book8.common.sentenceLabel')}
      </label>
      <div className="g2b-entry-row">
        <input
          id="b8-entry-input"
          className="g2b-entry-input"
          data-testid="b8-entry"
          dir="ltr"
          type="text"
          inputMode={kind === 'number' ? 'numeric' : 'text'}
          autoComplete="off"
          maxLength={kind === 'number' ? 4 : 16}
          value={value}
          disabled={locked}
          aria-invalid={invalid}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
        />
        <button type="submit" className="btn-primary g2b-entry-submit" data-testid="b8-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade2book8.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g2b-entry-error" role="alert">
          {t(kind === 'number' ? 'grade2book8.common.entryInvalid' : 'grade2book8.common.sentenceInvalid')}
        </p>
      )}
    </form>
  );
}

/** One book 8 question: instruction, drawing, answer control and a short, kind hint after a miss. */
export function Book8QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<B8Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className="g2b-q b8-q" data-testid="b8-question" data-response={q.response}>
      <p className="g2b-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className={q.math.length > 14 ? 'g2b-math is-long' : 'g2b-math'} data-testid="b8-math">
          <MathText>
            {q.math.split('\n').map((line, i) => (
              <span key={i} className="b8-math-line">
                {line}
              </span>
            ))}
          </MathText>
        </div>
      )}
      <div className="g2b-visual">
        <Book8Visual visual={q.visual} />
      </div>

      {q.response === 'choice' ? (
        <div className="tr-options g2b-options b8-options" role="group" aria-label={t('grade2book8.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g2b-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} mode={q.optionMode} />
                {isPicked && (
                  <span className="g2b-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <Entry kind={q.response === 'entry' ? 'number' : 'sentence'} locked={locked} onSubmit={submit} />
      )}

      <div className="g2b-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g2b-feedback is-correct" data-testid="b8-feedback" data-outcome="correct">
            <span className="g2b-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade2book8.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g2b-feedback is-wrong" data-testid="b8-feedback" data-outcome="wrong">
            <span className="g2b-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade2book8.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade2book8.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
