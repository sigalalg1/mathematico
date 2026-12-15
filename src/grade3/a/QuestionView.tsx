import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import { Grade2Visual } from '../../grade2/a/QuestionView';
import { VerticalCalc } from '../../grade2/a/visuals/VerticalCalc';
import '../../grade1Late/grade1Late.css';
import '../../grade2/a/grade2A.css';
import { fmt, fmtText, parseNumber } from './common';
import type { G3Payload, G3Visual } from './types';
import { NumberLine } from './visuals/NumberLine';
import { PlaceChart } from './visuals/PlaceChart';
import { ShiftChart } from './visuals/ShiftChart';
import { SequenceStrip } from './visuals/SequenceStrip';
import './grade3A.css';

export function Grade3Visual({ visual }: { visual: G3Visual }) {
  switch (visual.kind) {
    case 'sequence':
      return <SequenceStrip terms={visual.terms} />;
    case 'placeChart':
      return <PlaceChart value={visual.value} columns={visual.columns} blank={visual.blank} />;
    case 'numberLine':
      return <NumberLine lo={visual.lo} hi={visual.hi} marker={visual.marker} label={visual.label} ends={visual.ends} />;
    case 'shift':
      return <ShiftChart from={visual.from} to={visual.to} dir={visual.dir} factor={visual.factor} hideTo={visual.hideTo} />;
    default:
      return <Grade2Visual visual={visual} />;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style, payload, position }: { option: string; style: G3Payload['optionStyle']; payload: G3Payload; position: number }) {
  const { t } = useTranslation();
  switch (style) {
    case 'sign':
      return (
        <span className="g1-option-sign">
          <MathText className="g1-sign">{option}</MathText>
          <span className="g1-option-word">{t(`grade3A.common.sign.${SIGN_WORDS[option]}`)}</span>
        </span>
      );
    case 'order':
      return <MathText className="g3-order-option">{fmtText(option)}</MathText>;
    case 'yesno':
      return <span className="g1-option-word is-large">{t(`grade3A.common.${option}`)}</span>;
    case 'layout': {
      const layout = payload.layout!;
      return (
        <span className="g2-layout-option" aria-label={t('grade3A.common.layoutOption', { n: position + 1 })}>
          <VerticalCalc op={layout.op} top={layout.top} bottom={layout.bottom} shift={Number(option.replace('shift', ''))} small />
        </span>
      );
    }
    default:
      return <MathText>{fmtText(option)}</MathText>;
  }
}

function NumberEntry({ locked, onSubmit }: { locked: boolean; onSubmit: (value: string) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);

  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (parseNumber(value) === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onSubmit(value);
  };

  return (
    <form className="g1-entry" onSubmit={handle} noValidate>
      <label className="g1-entry-label" htmlFor="g3-entry-input">
        {t('grade3A.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input
          id="g3-entry-input"
          className="g1-entry-input"
          data-testid="g3-entry"
          dir="ltr"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={7}
          value={value}
          disabled={locked}
          aria-invalid={invalid}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
        />
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g3-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade3A.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade3A.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** Numbers of 1,000 and more get the thousands separator in a sentence. */
function displayParams(params: Record<string, string | number>): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === 'number' && value >= 1000 ? fmt(value) : value]));
}

/** One Grade 3 question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade3QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G3Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = displayParams(resolveParams(t, q.promptParams));
  const explainParams = displayParams(resolveParams(t, q.explainParams));
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g1-q g2-q g3-q g2-q-${q.optionStyle}`} data-testid="g3-question" data-response={q.response}>
      <p className="g1-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="g1-math" data-testid="g3-math">
          <MathText>{fmtText(q.math)}</MathText>
          {q.math2 && (
            <div className="g3-math2">
              <MathText>{fmtText(q.math2)}</MathText>
            </div>
          )}
        </div>
      )}
      <div className="g1-visual">
        <Grade3Visual visual={q.visual} />
      </div>

      {q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} />
      ) : (
        <div className={`tr-options g1-options g2-options g2-options-${q.optionStyle}`} role="group" aria-label={t('grade3A.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g1-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} style={q.optionStyle} payload={q} position={position} />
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
          <p className="g1-feedback is-correct" data-testid="g3-feedback" data-outcome="correct">
            <span className="g1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade3A.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g3-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade3A.common.wrong')} {t(q.explainKey, explainParams)} {phase === 'retry' ? t('grade3A.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
