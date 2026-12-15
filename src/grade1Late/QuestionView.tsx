import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../components/MathText';
import { toneForIndex } from '../components/activityTones';
import type { TrainingQuestionRenderProps } from '../training/components/TrainingPlayScreen';
import { parseWholeNumber } from './common';
import { parseClockTime } from './clock';
import type { G1Payload, G1Visual } from './types';
import { BlockPair, BlocksSvg, SequenceStrip, TensGroups, TensSum } from './visuals/Blocks';
import { ClockFace } from './visuals/ClockFace';
import { DataChart } from './visuals/DataChart';
import { HundredChart } from './visuals/HundredChart';
import { resolveParams } from './params';
import './grade1Late.css';

function Visual({ visual, title }: { visual: G1Visual; title: string }) {
  switch (visual.kind) {
    case 'sequence':
      return <SequenceStrip terms={visual.terms} />;
    case 'blocks':
      return <BlocksSvg tens={visual.tens} ones={visual.ones} crossedTens={visual.crossedTens} />;
    case 'blockPair':
      return <BlockPair a={visual.a} b={visual.b} />;
    case 'tensSum':
      return <TensSum first={visual.first} second={visual.second} />;
    case 'tensGroups':
      return <TensGroups total={visual.total} />;
    case 'chart':
      return <HundredChart fromRow={visual.fromRow} toRow={visual.toRow} hidden={visual.hidden} target={visual.target} focus={visual.focus} />;
    case 'clock':
      return <ClockFace time={{ hour: visual.hour, minute: visual.minute }} />;
    case 'data':
      return <DataChart style={visual.style} rows={visual.rows} title={title} />;
    case 'none':
      return null;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style }: { option: string; style: G1Payload['optionStyle'] }) {
  const { t } = useTranslation();
  switch (style) {
    case 'sign':
      return (
        <span className="g1-option-sign">
          <MathText className="g1-sign">{option}</MathText>
          <span className="g1-option-word">{t(`grade1Late.numbersTo100.compare.sign.${SIGN_WORDS[option]}`)}</span>
        </span>
      );
    case 'group':
      return <span className="g1-option-word is-large">{t(`grade1Late.numbersTo100.compare.option.${option}`)}</span>;
    case 'item':
      return <span className="g1-option-word is-large">{t(`grade1Late.dataTime.items.${option}`)}</span>;
    case 'clock': {
      const time = parseClockTime(option);
      return time ? <ClockFace time={time} size={116} compact /> : <MathText>{option}</MathText>;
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
      <label className="g1-entry-label" htmlFor="g1-entry-input">
        {t('grade1Late.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input
          id="g1-entry-input"
          className="g1-entry-input"
          data-testid="g1-entry"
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
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g1-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade1Late.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade1Late.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 1 question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade1LateQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G1Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g1-q g1-q-${q.optionStyle}`} data-testid="g1-question" data-response={q.response}>
      <p className="g1-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className="g1-math" data-testid="g1-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="g1-visual">
        <Visual visual={q.visual} title={typeof params.title === 'string' ? params.title : ''} />
      </div>

      {q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} />
      ) : (
        <div className={`tr-options g1-options g1-options-${q.optionStyle}`} role="group" aria-label={t('grade1Late.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g1-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button
                key={option}
                type="button"
                className={classes.join(' ')}
                data-testid={`tr-option-${option}`}
                disabled={locked}
                onClick={() => submit(option)}
              >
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
          <p className="g1-feedback is-correct" data-testid="g1-feedback" data-outcome="correct">
            <span className="g1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade1Late.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g1-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade1Late.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade1Late.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
