import { Fragment, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { parseClockTime } from '../../grade1Late/clock';
import { parseBoxes, parseWholeNumber } from './common';
import { resolveParams } from './params';
import type { G3Payload, StepRow } from './types';
import { ClockFace } from './visuals/ClockFace';
import { Visual } from './visuals/Visual';
import './grade3c.css';

function OptionContent({ option, style }: { option: string; style: G3Payload['optionStyle'] }) {
  if (style === 'clock') {
    const time = parseClockTime(option);
    return time ? <ClockFace time={time} size={116} compact /> : <MathText>{option}</MathText>;
  }
  if (style === 'hebrew') {
    return (
      <span className="g3c-hebrew" lang="he" dir="rtl">
        {option}
      </span>
    );
  }
  return <MathText>{option}</MathText>;
}

/** One number box. */
function NumberEntry({ locked, onSubmit, unitKey }: { locked: boolean; onSubmit: (value: string) => void; unitKey?: string }) {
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
    <form className="g3c-entry" onSubmit={handle} noValidate>
      <label className="g3c-entry-label" htmlFor="g3c-entry-input">
        {t('grade3c.common.entryLabel')}
      </label>
      <div className="g3c-entry-row">
        <input
          id="g3c-entry-input"
          className="g3c-entry-input"
          data-testid="g3c-entry"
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
        {unitKey && <span className="g3c-entry-unit">{t(unitKey)}</span>}
        <button type="submit" className="btn-primary g3c-entry-submit" data-testid="g3c-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade3c.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g3c-entry-error" role="alert">
          {t('grade3c.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

const LONGDIV_LABEL = { q: 'grade3Division.field.quotientDigit', p: 'grade3Division.field.product', r: 'grade3Division.field.difference' } as const;

/** Several number boxes laid out as rows (or as a long division); the answer is the boxes joined by commas. */
function StepsEntry({ q, locked, onSubmit }: { q: G3Payload; locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const answers = q.answers ?? [];
  const [values, setValues] = useState<string[]>(() => answers.map(() => ''));
  const [invalid, setInvalid] = useState(false);

  const setAt = (index: number, text: string) => {
    setValues((current) => current.map((old, i) => (i === index ? text : old)));
    setInvalid(false);
  };

  const box = (index: number, label: string, className: string, unit?: string): ReactNode => (
    <span className="g3c-box-wrap">
      <input
        className={`g3c-box ${className}`}
        data-testid={`g3c-box-${index}`}
        dir="ltr"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={values[index] ?? ''}
        disabled={locked}
        aria-label={label}
        aria-invalid={invalid}
        onChange={(event) => setAt(index, event.target.value)}
      />
      {unit && <span className="g3c-box-unit">{unit}</span>}
    </span>
  );

  const widthClass = (index: number) => `is-d${Math.min(3, String(answers[index] ?? 0).length)}`;

  let cursor = 0;
  const renderRows = (rows: StepRow[]): ReactNode => (
    <div className="g3c-rows" data-testid="g3c-rows">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="g3c-row" dir="ltr">
          {row.cells.map((cell, cellIndex) => {
            if (cell.k === 'text') {
              return (
                <span key={cellIndex} className={cell.he ? 'g3c-cell-text is-hebrew' : 'g3c-cell-text'} {...(cell.he ? { lang: 'he', dir: 'rtl' } : {})}>
                  {cell.v}
                </span>
              );
            }
            if (cell.k === 'label') {
              return (
                <span key={cellIndex} className="g3c-cell-text is-label" dir="auto">
                  {t(cell.key)}
                </span>
              );
            }
            const index = cursor;
            cursor += 1;
            return <Fragment key={cellIndex}>{box(index, cell.label ? t(cell.label) : t('grade3c.common.box', { n: index + 1 }), widthClass(index), cell.unit ? t(cell.unit) : undefined)}</Fragment>;
          })}
        </div>
      ))}
    </div>
  );

  const layout =
    q.visual.kind === 'longdiv' ? (
      <Visual
        visual={q.visual}
        renderInput={(index, kind, step, digits) => box(index, t(LONGDIV_LABEL[kind], { n: step + 1 }), `is-ld is-span${digits}`)}
      />
    ) : (
      renderRows(q.rows ?? [])
    );

  const handle = (event: FormEvent) => {
    event.preventDefault();
    const joined = values.map((value) => value.trim()).join(',');
    if (parseBoxes(joined) === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(joined);
  };

  const filled = values.every((value) => value.trim() !== '');
  return (
    <form className="g3c-steps" onSubmit={handle} noValidate data-testid="g3c-steps">
      {layout}
      <button type="submit" className="btn-primary g3c-entry-submit" data-testid="g3c-entry-submit" disabled={locked || !filled}>
        {t('grade3c.common.check')}
      </button>
      {invalid && (
        <p className="g3c-entry-error" role="alert">
          {t('grade3c.common.boxesInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 3 question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade3cQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G3Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;
  // Long expressions (a split such as 20 x 3 + 10 x 3) get a full-width option each, so they never wrap.
  const wideOptions = q.response === 'choice' && q.optionStyle === 'text' && question.options.some((option) => option.length > 11);
  const visualInsideForm = q.response === 'steps' && q.visual.kind === 'longdiv';

  return (
    <section className={`g3c-q g3c-q-${q.optionStyle}`} data-testid="g3c-question" data-response={q.response}>
      <p className="g3c-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className={q.math.length > 14 ? 'g3c-math is-long' : 'g3c-math'} data-testid="g3c-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      {!visualInsideForm && (
        <div className="g3c-visual">
          <Visual visual={q.visual} />
        </div>
      )}

      {q.response === 'choice' && (
        <div className={`tr-options g3c-options g3c-options-${q.optionStyle}${wideOptions ? ' is-wide' : ''}`} role="group" aria-label={t('grade3c.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g3c-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} style={q.optionStyle} />
                {isPicked && (
                  <span className="g3c-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {q.response === 'entry' && <NumberEntry locked={locked} onSubmit={submit} unitKey={q.entryUnit} />}
      {q.response === 'steps' && <StepsEntry q={q} locked={locked} onSubmit={submit} />}

      <div className="g3c-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g3c-feedback is-correct" data-testid="g3c-feedback" data-outcome="correct">
            <span className="g3c-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade3c.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g3c-feedback is-wrong" data-testid="g3c-feedback" data-outcome="wrong">
            <span className="g3c-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade3c.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade3c.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
