import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { parseClockTime } from '../../grade1Late/clock';
import { ClockFace } from '../measures/visuals/ClockFace';
import { B57_PREFIX, parseWholeNumber } from './common';
import { dayTimeText, durationText, resolveParams } from './params';
import type { B57OptionMode, B57Payload } from './types';
import { B57Visual } from './visuals/B57Visuals';
import '../b/grade2b.css';
import '../book8/grade2book8.css';
import '../measures/grade2Measures.css';
import './grade2books57.css';

function OptionContent({ option, payload }: { option: string; payload: B57Payload }) {
  const { t } = useTranslation();
  const mode: B57OptionMode = payload.optionMode;
  switch (mode) {
    case 'letter':
      return <span className="b57-letter">{t(`${B57_PREFIX}.common.letters.${option}`)}</span>;
    case 'term':
      return <span>{t(`${B57_PREFIX}.common.terms.${option}`)}</span>;
    case 'key':
      return <span className="b57-word">{t(`${payload.optionKeyPrefix}.${option}`)}</span>;
    case 'duration':
      return <span className="b57-word">{durationText(t, Number(option))}</span>;
    case 'dayTime':
      return <span className="b57-word">{dayTimeText(t, option)}</span>;
    case 'interval': {
      const [a, b] = option.split('-');
      return <span className="b57-word">{t(`${B57_PREFIX}.common.interval`, { a, b })}</span>;
    }
    case 'clock': {
      const time = parseClockTime(option);
      return time ? <ClockFace time={time} size={116} compact /> : <MathText>{option}</MathText>;
    }
    default:
      return <MathText>{option}</MathText>;
  }
}

function Entry({ locked, unit, onSubmit }: { locked: boolean; unit?: 'cm'; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (parseWholeNumber(value) === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(value);
  };

  return (
    <form className="g2b-entry" onSubmit={handle} noValidate>
      <label className="g2b-entry-label" htmlFor="b57-entry-input">
        {t(`${B57_PREFIX}.common.entryLabel`)}
      </label>
      <div className="g2b-entry-row">
        <input
          id="b57-entry-input"
          className="g2b-entry-input"
          data-testid="b57-entry"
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
        {unit && <span className="b57-entry-unit">{t(`grade2Length.unitShort.${unit}`)}</span>}
        <button type="submit" className="btn-primary g2b-entry-submit" data-testid="b57-entry-submit" disabled={locked || value.trim() === ''}>
          {t(`${B57_PREFIX}.common.check`)}
        </button>
      </div>
      {invalid && (
        <p className="g2b-entry-error" role="alert">
          {t(`${B57_PREFIX}.common.entryInvalid`)}
        </p>
      )}
    </form>
  );
}

/** One books 5-7 question: instruction, drawing, answer control and a short, kind hint after a miss. */
export function Books57QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<B57Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g2b-q b57-q b57-q-${q.optionMode}`} data-testid="b57-question" data-response={q.response}>
      <p className="g2b-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className={q.math.length > 14 ? 'g2b-math is-long' : 'g2b-math'} data-testid="b57-math">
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
        <B57Visual visual={q.visual} />
      </div>

      {q.response === 'choice' ? (
        <div className="tr-options g2b-options b57-options" role="group" aria-label={t(`${B57_PREFIX}.common.choices`)}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g2b-option', 'b57-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} payload={q} />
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
        <Entry locked={locked} unit={q.entryUnit} onSubmit={submit} />
      )}

      <div className="g2b-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g2b-feedback is-correct" data-testid="b57-feedback" data-outcome="correct">
            <span className="g2b-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t(`${B57_PREFIX}.common.correct`)}
          </p>
        )}
        {wasWrong && (
          <p className="g2b-feedback is-wrong" data-testid="b57-feedback" data-outcome="wrong">
            <span className="g2b-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t(`${B57_PREFIX}.common.wrong`)} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t(`${B57_PREFIX}.common.tryAgain`) : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
