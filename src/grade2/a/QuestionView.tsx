import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import { SequenceStrip } from '../../grade1Late/visuals/Blocks';
import '../../grade1Late/grade1Late.css';
import { parseWholeNumber } from './common';
import type { G2Payload, G2Visual } from './types';
import { BaseTen, BlockPair, BlockSum } from './visuals/BaseTen';
import { PairsDots, RowsDots } from './visuals/Dots';
import { VerticalCalc } from './visuals/VerticalCalc';
import './grade2A.css';

export function Grade2Visual({ visual }: { visual: G2Visual }) {
  switch (visual.kind) {
    case 'sequence':
      return <SequenceStrip terms={visual.terms} />;
    case 'blocks':
      return <BaseTen hundreds={visual.hundreds} tens={visual.tens} ones={visual.ones} crossedTens={visual.crossedTens} crossedOnes={visual.crossedOnes} />;
    case 'blockPair':
      return <BlockPair a={visual.a} b={visual.b} />;
    case 'blockSum':
      return <BlockSum a={visual.a} b={visual.b} />;
    case 'pairs':
      return <PairsDots total={visual.total} />;
    case 'rows':
      return <RowsDots a={visual.a} b={visual.b} />;
    case 'vertical':
      return <VerticalCalc op={visual.op} top={visual.top} bottom={visual.bottom} marks={visual.marks} filled={visual.filled} blank={visual.blank} shift={visual.shift} />;
    case 'none':
      return null;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style, payload, position }: { option: string; style: G2Payload['optionStyle']; payload: G2Payload; position: number }) {
  const { t } = useTranslation();
  switch (style) {
    case 'sign':
      return (
        <span className="g1-option-sign">
          <MathText className="g1-sign">{option}</MathText>
          <span className="g1-option-word">{t(`grade2A.common.sign.${SIGN_WORDS[option]}`)}</span>
        </span>
      );
    case 'parity':
      return <span className="g1-option-word is-large">{t(`grade2A.common.parity.${option}`)}</span>;
    case 'yesno':
      return <span className="g1-option-word is-large">{t(`grade2A.common.${option}`)}</span>;
    case 'layout': {
      const layout = payload.layout!;
      return (
        <span className="g2-layout-option" aria-label={t('grade2A.common.layoutOption', { n: position + 1 })}>
          <VerticalCalc op={layout.op} top={layout.top} bottom={layout.bottom} shift={Number(option.replace('shift', ''))} small />
        </span>
      );
    }
    default:
      return <MathText>{option}</MathText>;
  }
}

function NumberEntry({ locked, onSubmit }: { locked: boolean; onSubmit: (value: string) => void }) {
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
    <form className="g1-entry" onSubmit={handle} noValidate>
      <label className="g1-entry-label" htmlFor="g2-entry-input">
        {t('grade2A.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input
          id="g2-entry-input"
          className="g1-entry-input"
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
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g2-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade2A.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade2A.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 2 question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade2QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G2Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g1-q g2-q g2-q-${q.optionStyle}`} data-testid="g2-question" data-response={q.response}>
      <p className="g1-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="g1-math" data-testid="g2-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="g1-visual">
        <Grade2Visual visual={q.visual} />
      </div>

      {q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} />
      ) : (
        <div className={`tr-options g1-options g2-options g2-options-${q.optionStyle}`} role="group" aria-label={t('grade2A.common.choices')}>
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
          <p className="g1-feedback is-correct" data-testid="g2-feedback" data-outcome="correct">
            <span className="g1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade2A.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g2-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade2A.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade2A.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
