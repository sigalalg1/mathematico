import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import { parseClockTime } from '../../grade1Late/clock';
import { parseWholeNumber } from './common';
import { parseMeasure } from './length';
import type { G2Payload, G2Visual } from './types';
import { ClockFace } from './visuals/ClockFace';
import { LengthBars, Ruler, Segments } from './visuals/LengthVisuals';
import { CalendarGrid, ClockPair, Strip } from './visuals/TimeVisuals';
import './grade2Measures.css';

function Visual({ visual }: { visual: G2Visual }) {
  switch (visual.kind) {
    case 'bars':
      return <LengthBars bars={visual.bars} cells={visual.cells} />;
    case 'ruler':
      return <Ruler length={visual.length} max={visual.max} labelEvery={visual.labelEvery} />;
    case 'segments':
      return <Segments total={visual.total} parts={visual.parts} unknown={visual.unknown} unit={visual.unit} />;
    case 'clock':
      return <ClockFace time={{ hour: visual.hour, minute: visual.minute }} size={220} />;
    case 'clockPair':
      return <ClockPair start={visual.start} end={visual.end} />;
    case 'strip':
      return <Strip set={visual.set} items={visual.items} blank={visual.blank} />;
    case 'calendar':
      return <CalendarGrid firstDay={visual.firstDay} days={visual.days} mark={visual.mark} />;
    case 'none':
      return null;
  }
}

function OptionContent({ option, payload }: { option: string; payload: G2Payload }) {
  const { t } = useTranslation();
  switch (payload.optionStyle) {
    case 'key':
      return <span className="g2m-option-word">{t(`${payload.optionKeyPrefix}.${option}`)}</span>;
    case 'measure': {
      const measure = parseMeasure(option);
      return measure ? (
        <span className="g2m-option-word">
          <span dir="ltr">{measure.value}</span> {t(`grade2Length.unitShort.${measure.unit}`)}
        </span>
      ) : (
        <MathText>{option}</MathText>
      );
    }
    case 'clock': {
      const time = parseClockTime(option);
      return time ? <ClockFace time={time} size={116} compact /> : <MathText>{option}</MathText>;
    }
    default:
      return <MathText>{option}</MathText>;
  }
}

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
    <form className="g2m-entry" onSubmit={handle} noValidate>
      <label className="g2m-entry-label" htmlFor="g2m-entry-input">
        {t('grade2Measures.common.entryLabel')}
      </label>
      <div className="g2m-entry-row">
        <input
          id="g2m-entry-input"
          className="g2m-entry-input"
          data-testid="g2-entry"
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
        {unitKey && <span className="g2m-entry-unit">{t(unitKey)}</span>}
        <button type="submit" className="btn-primary g2m-entry-submit" data-testid="g2-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade2Measures.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g2m-entry-error" role="alert">
          {t('grade2Measures.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 2 measures question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade2MeasuresQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G2Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g2m-q g2m-q-${q.optionStyle}`} data-testid="g2-question" data-response={q.response}>
      <p className="g2m-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="g2m-math" data-testid="g2-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="g2m-visual">
        <Visual visual={q.visual} />
      </div>

      {q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} unitKey={q.entryUnit ? `grade2Length.unitShort.${q.entryUnit}` : undefined} />
      ) : (
        <div className={`tr-options g2m-options g2m-options-${q.optionStyle}`} role="group" aria-label={t('grade2Measures.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g2m-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} payload={q} />
                {isPicked && (
                  <span className="g2m-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="g2m-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g2m-feedback is-correct" data-testid="g2-feedback" data-outcome="correct">
            <span className="g2m-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade2Measures.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g2m-feedback is-wrong" data-testid="g2-feedback" data-outcome="wrong">
            <span className="g2m-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade2Measures.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade2Measures.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
