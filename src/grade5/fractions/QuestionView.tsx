import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import '../../grade1Late/grade1Late.css';
import '../../grade2/a/grade2A.css';
import { parseNumber } from './common';
import { parseAnswer } from './frac';
import type { G5Payload, G5Response, G5Visual } from './types';
import { ArrowEq } from './visuals/ArrowEq';
import { Bar } from './visuals/Bar';
import { FracText } from './visuals/FracText';
import { renderFracText } from './visuals/renderFracText';
import { Jug } from './visuals/Jug';
import { Strips } from './visuals/Strips';
import './grade5Fractions.css';

export function Grade5Visual({ visual }: { visual: G5Visual }) {
  switch (visual.kind) {
    case 'bar':
      return <Bar parts={visual.parts} shaded={visual.shaded} split={visual.split} />;
    case 'barPair':
      return (
        <div className="g5-bar-pair">
          <Bar parts={visual.a.parts} shaded={visual.a.shaded} testId="g5-bar-a" />
          <Bar parts={visual.b.parts} shaded={visual.b.shaded} testId="g5-bar-b" />
        </div>
      );
    case 'arrows':
      return <ArrowEq left={visual.left} right={visual.right} op={visual.op} factor={visual.factor} />;
    case 'strips':
      return <Strips wholes={visual.wholes} parts={visual.parts} />;
    case 'jug':
      return <Jug parts={visual.parts} level={visual.level} />;
    case 'jugPair':
      return (
        <div className="g5-jug-pair" data-testid="g5-jug-pair">
          <Jug parts={visual.a.parts} level={visual.a.level} testId="g5-jug-a" />
          <span className="g5-jug-plus" aria-hidden="true">
            +
          </span>
          <Jug parts={visual.b.parts} level={visual.b.level} testId="g5-jug-b" />
        </div>
      );
    default:
      return null;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style }: { option: string; style: G5Payload['optionStyle'] }) {
  const { t } = useTranslation();
  switch (style) {
    case 'sign':
      return (
        <span className="g1-option-sign">
          <span className="g1-sign" dir="ltr">
            {option}
          </span>
          <span className="g1-option-word">{t(`grade5Fractions.common.sign.${SIGN_WORDS[option]}`)}</span>
        </span>
      );
    case 'yesno':
      return <span className="g1-option-word is-large">{t(`grade5Fractions.common.${option}`)}</span>;
    case 'op':
      return <span className="g1-option-word g5-op-option">{t(`grade5Fractions.common.op.${option[0]}`, { k: option.slice(1) })}</span>;
    case 'order':
      return <FracText text={option.split(' < ').join(' < ')} className="g5-order-option" size="sm" />;
    default:
      return <FracText text={option} />;
  }
}

function useEntryState() {
  const [invalid, setInvalid] = useState(false);
  return { invalid, setInvalid };
}

interface EntryProps {
  locked: boolean;
  onSubmit: (value: string) => void;
}

function NumberEntry({ locked, onSubmit }: EntryProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const { invalid, setInvalid } = useEntryState();
  const handle = (event: FormEvent) => {
    event.preventDefault();
    if (parseNumber(value) === null) return setInvalid(true);
    setInvalid(false);
    onSubmit(value);
  };
  return (
    <form className="g1-entry" onSubmit={handle} noValidate>
      <label className="g1-entry-label" htmlFor="g5-entry-input">
        {t('grade5Fractions.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input id="g5-entry-input" className="g1-entry-input" data-testid="g5-entry" dir="ltr" type="text" inputMode="numeric" autoComplete="off" maxLength={5} value={value} disabled={locked} aria-invalid={invalid} onChange={(event) => { setValue(event.target.value); setInvalid(false); }} />
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g5-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade5Fractions.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade5Fractions.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

const digitsOnly = (raw: string): string => raw.replace(/[^\d٠-٩۰-۹]/g, '');

/** A fraction typed as a numerator over a denominator, with an optional whole part in front for a mixed number. */
function FractionEntry({ locked, onSubmit, mixed }: EntryProps & { mixed: boolean }) {
  const { t } = useTranslation();
  const [whole, setWhole] = useState('');
  const [num, setNum] = useState('');
  const [den, setDen] = useState('');
  const { invalid, setInvalid } = useEntryState();
  const empty = (mixed ? whole : '') === '' && num === '' && den === '';
  const handle = (event: FormEvent) => {
    event.preventDefault();
    const hasFraction = num !== '' || den !== '';
    let text: string;
    if (mixed && whole !== '' && !hasFraction) text = whole;
    else text = `${mixed && whole !== '' ? `${whole}_` : ''}${num}/${den}`;
    const parsed = parseAnswer(text);
    if (!parsed || (hasFraction && (num === '' || den === ''))) return setInvalid(true);
    setInvalid(false);
    onSubmit(text);
  };
  const field = (id: string, label: string, value: string, set: (next: string) => void, testId: string) => (
    <input id={id} className="g1-entry-input g5-entry-part" data-testid={testId} dir="ltr" type="text" inputMode="numeric" autoComplete="off" maxLength={4} aria-label={label} value={value} disabled={locked} aria-invalid={invalid} onChange={(event) => { set(digitsOnly(event.target.value)); setInvalid(false); }} />
  );
  return (
    <form className="g1-entry g5-fraction-entry" onSubmit={handle} noValidate>
      <p className="g1-entry-label" id="g5-entry-label">
        {t(mixed ? 'grade5Fractions.common.entryMixedLabel' : 'grade5Fractions.common.entryFractionLabel')}
      </p>
      <div className="g1-entry-row g5-entry-row" dir="ltr" role="group" aria-labelledby="g5-entry-label">
        {mixed && field('g5-entry-whole', t('grade5Fractions.common.wholePart'), whole, setWhole, 'g5-entry-whole')}
        <span className="g5-entry-stack">
          {field('g5-entry-num', t('grade5Fractions.common.numerator'), num, setNum, 'g5-entry-num')}
          <span className="g5-entry-bar" aria-hidden="true" />
          {field('g5-entry-den', t('grade5Fractions.common.denominator'), den, setDen, 'g5-entry-den')}
        </span>
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g5-entry-submit" disabled={locked || empty}>
          {t('grade5Fractions.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t(mixed ? 'grade5Fractions.common.entryMixedInvalid' : 'grade5Fractions.common.entryFractionInvalid')}
        </p>
      )}
    </form>
  );
}

function ResponseEntry({ response, locked, submit }: { response: G5Response; locked: boolean; submit: (value: string) => void }) {
  if (response === 'number') return <NumberEntry locked={locked} onSubmit={submit} />;
  return <FractionEntry locked={locked} onSubmit={submit} mixed={response === 'mixed'} />;
}

/** One Grade 5 fractions question: instruction, picture, answer control and a short, kind hint after a miss. */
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
      <p className="g1-prompt g5-prompt" dir="auto">
        {renderFracText(t(q.promptKey, params), 'sm')}
      </p>
      {q.math && (
        <div className="g1-math g5-math" data-testid="g5-math">
          <FracText text={q.math} size="lg" />
          {q.math2 && (
            <div className="g5-math2">
              <FracText text={q.math2} size="lg" />
            </div>
          )}
        </div>
      )}
      <div className="g1-visual">
        <Grade5Visual visual={q.visual} />
      </div>

      {q.response === 'choice' ? (
        <div className={`tr-options g1-options g2-options g2-options-${q.optionStyle} g5-options`} role="group" aria-label={t('grade5Fractions.common.choices')}>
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
      ) : (
        <ResponseEntry response={q.response} locked={locked} submit={submit} />
      )}

      <div className="g1-feedback-slot" role="status" aria-live="polite">
        {wasRight && (
          <p className="g1-feedback is-correct" data-testid="g5-feedback" data-outcome="correct">
            <span className="g1-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade5Fractions.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g5-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade5Fractions.common.wrong')} {renderFracText(t(q.explainKey, explainParams), 'sm')} {phase === 'retry' ? t('grade5Fractions.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
