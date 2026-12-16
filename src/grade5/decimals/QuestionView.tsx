import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import '../../grade1Late/grade1Late.css';
import { parseDecimal } from './dec';
import type { G5Payload, G5Visual } from './types';
import { DecGrid } from './visuals/DecGrid';
import { DecLine } from './visuals/DecLine';
import { PercentBar } from './visuals/PercentBar';
import { PlaceTable } from './visuals/PlaceTable';
import { RichMath } from './visuals/RichMath';
import { SequenceStrip } from './visuals/SequenceStrip';
import { VerticalDec } from './visuals/VerticalDec';
import './grade5Decimals.css';

export function Grade5Visual({ visual }: { visual: G5Visual }) {
  switch (visual.kind) {
    case 'grid':
      return <DecGrid whole={visual.whole} shaded={visual.shaded} of={visual.of} />;
    case 'table':
      return <PlaceTable heads={visual.heads} digits={visual.digits} />;
    case 'line':
      return <DecLine lo={visual.lo} hi={visual.hi} places={visual.places} markers={visual.markers} showEnds={visual.showEnds} showMid={visual.showMid} />;
    case 'vertical':
      return <VerticalDec op={visual.op} top={visual.top} bottom={visual.bottom} result={visual.result} resultShape={visual.resultShape} marks={visual.marks} />;
    case 'bar':
      return <PercentBar percent={visual.percent} />;
    case 'sequence':
      return <SequenceStrip terms={visual.terms} />;
    default:
      return null;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style }: { option: string; style: G5Payload['optionStyle'] }) {
  const { t } = useTranslation();
  if (style === 'sign') {
    return (
      <span className="g1-option-sign">
        <MathText className="g1-sign">{option}</MathText>
        <span className="g1-option-word">{t(`grade5Dec.common.sign.${SIGN_WORDS[option]}`)}</span>
      </span>
    );
  }
  return <RichMath text={option} className={style === 'order' ? 'g5-order-option' : undefined} />;
}

function DecimalEntry({ locked, unit, onSubmit }: { locked: boolean; unit?: string; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const unitText = unit ? (unit.startsWith('i18n:') ? t(unit.slice(5)) : unit) : '';

  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (parseDecimal(value) === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(value);
  };

  return (
    <form className="g1-entry" onSubmit={handle} noValidate>
      <label className="g1-entry-label" htmlFor="g5-entry-input">
        {t('grade5Dec.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input
          id="g5-entry-input"
          className="g1-entry-input"
          data-testid="g5-entry"
          dir="ltr"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={11}
          value={value}
          disabled={locked}
          aria-invalid={invalid}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
        />
        {unitText && (
          <span className="g5-entry-unit" aria-hidden="true">
            {unitText}
          </span>
        )}
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g5-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade5Dec.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade5Dec.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 5 question: instruction, expression, picture, answer control and a short, kind hint after a miss. */
export function Grade5QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G5Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const explainParams = resolveParams(t, q.explainParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g1-q g2-q g5-q g2-q-${q.optionStyle}`} data-testid="g5-question" data-response={q.response}>
      <p className="g1-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="g1-math" data-testid="g5-math">
          <RichMath text={q.math} size="lg" />
          {q.math2 && <RichMath text={q.math2} />}
        </div>
      )}
      {q.visual.kind !== 'none' && (
        <div className="g1-visual">
          <Grade5Visual visual={q.visual} />
        </div>
      )}

      {q.response === 'entry' ? (
        <DecimalEntry locked={locked} unit={q.entryUnit} onSubmit={submit} />
      ) : (
        <div className={`tr-options g1-options g2-options g2-options-${q.optionStyle}`} role="group" aria-label={t('grade5Dec.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g1-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} style={q.optionStyle} />
                {isPicked && (
                  <span className="g1-option-mark" aria-hidden="true">
                    {lastAnswer.isCorrect ? '✓' : '✕'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="g1-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g1-feedback is-correct" data-testid="g5-feedback" data-outcome="correct">
            <span className="g1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade5Dec.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g5-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade5Dec.common.wrong')} {t(q.explainKey, explainParams)} {phase === 'retry' ? t('grade5Dec.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
