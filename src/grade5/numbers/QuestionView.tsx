import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { resolveParams } from '../../grade1Late/params';
import '../../grade1Late/grade1Late.css';
import '../../grade2/a/grade2A.css';
import { fmt, fmtText, parseNumber } from './common';
import type { G5Payload, G5Visual } from './types';
import './grade5Numbers.css';

const ROMAN = /^[IVXLCDM]+$/;
const GROUP_KEYS = ['ones', 'thousands', 'millions'] as const;

function Groups({ value, mark }: { value: number; mark: number | null }) {
  const { t } = useTranslation();
  const text = String(value);
  const groups: { digits: string[]; start: number }[] = [];
  for (let end = text.length; end > 0; end -= 3) {
    const start = Math.max(0, end - 3);
    groups.unshift({ digits: [...text.slice(start, end)], start: text.length - end });
  }
  return (
    <div className="g5-groups" dir="ltr" role="img" aria-label={t('grade5N.common.visual.groups', { n: fmt(value) })} data-testid="g5-groups">
      {groups.map((group, groupIndex) => {
        const place = group.start / 3;
        return (
          <div key={groupIndex} className="g5-group">
            <span className="g5-group-head">{t(`grade5N.common.group.${GROUP_KEYS[place]}`)}</span>
            <span className="g5-group-cells">
              {group.digits.map((digit, i) => {
                const position = group.start + group.digits.length - 1 - i;
                return (
                  <span key={i} className={`g5-digit${mark === position ? ' is-marked' : ''}`}>
                    {digit}
                  </span>
                );
              })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Grade5Visual({ visual }: { visual: G5Visual }) {
  switch (visual.kind) {
    case 'chips':
      return (
        <ol className="g1-sequence g5-chips" dir="ltr" data-testid="g5-chips">
          {visual.values.map((value, index) => (
            <li key={index} className={`g1-seq-tile${value === null ? ' is-blank' : ''}${typeof value === 'string' && ROMAN.test(value) ? ' g5-roman' : ''}`}>
              {value === null ? '?' : typeof value === 'number' ? fmt(value) : value}
            </li>
          ))}
        </ol>
      );
    case 'divLayout':
      return (
        <div className="g5-div" dir="ltr" role="img" aria-label={`${fmt(visual.dividend)} : ${visual.divisor}`} data-testid="g5-div">
          <span className="g5-div-dividend">{visual.dividend}</span>
          <span className="g5-div-divisor">{visual.divisor}</span>
        </div>
      );
    case 'groups':
      return <Groups value={visual.value} mark={visual.mark} />;
    case 'digital':
      return (
        <div className="g5-digital" dir="ltr" role="img" aria-label={visual.time} data-testid="g5-digital">
          {visual.time}
        </div>
      );
    default:
      return null;
  }
}

const SIGN_WORDS: Record<string, string> = { '<': 'less', '=': 'equal', '>': 'greater' };

function OptionContent({ option, style, plain = false }: { option: string; style: G5Payload['optionStyle']; plain?: boolean }) {
  const format = plain ? (text: string) => text : fmtText;
  const { t } = useTranslation();
  switch (style) {
    case 'compare':
      return (
        <span className="g1-option-sign">
          <MathText className="g1-sign">{option}</MathText>
          <span className="g1-option-word">{t(`grade5N.common.sign.${SIGN_WORDS[option]}`)}</span>
        </span>
      );
    case 'order':
      return <MathText className="g5-order-option">{format(option)}</MathText>;
    case 'roman':
      return <MathText className="g5-roman g5-roman-option">{option}</MathText>;
    case 'yesno':
      return <span className="g1-option-word is-large">{t(`grade5N.common.${option}`)}</span>;
    case 'kind':
      return <span className="g1-option-word is-large">{t(`grade5N.common.kind.${option}`)}</span>;
    default:
      return <MathText>{format(option)}</MathText>;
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
      <label className="g1-entry-label" htmlFor="g5-entry-input">
        {t('grade5N.common.entryLabel')}
      </label>
      <div className="g1-entry-row">
        <input
          id="g5-entry-input"
          className="g1-entry-input"
          data-testid="g5-entry"
          dir="ltr"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={16}
          value={value}
          disabled={locked}
          aria-invalid={invalid}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
        />
        <button type="submit" className="btn-primary g1-entry-submit" data-testid="g5-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade5N.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g1-entry-error" role="alert">
          {t('grade5N.common.entryInvalid')}
        </p>
      )}
    </form>
  );
}

/** Numbers of 1,000 and more get the thousands separator in a sentence. */
function displayParams(params: Record<string, string | number>, plain = false): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params).map(([key, value]) => [key, !plain && typeof value === 'number' && value >= 1000 ? fmt(value) : value]));
}

/** One Grade 5 question: instruction, expression or picture, answer control and a short, kind hint after a miss. */
export function Grade5QuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G5Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = displayParams(resolveParams(t, q.promptParams), q.plain);
  const explainParams = displayParams(resolveParams(t, q.explainParams), q.plain);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g1-q g2-q g5-q g2-q-${q.optionStyle}`} data-testid="g5-question" data-response={q.response}>
      <p className="g1-prompt">{t(q.promptKey, params)}</p>
      {q.askKey && (
        <p className="g1-prompt g5-ask" data-testid="g5-ask">
          {t(q.askKey, params)}
        </p>
      )}
      {q.math && (
        <div className="g1-math" data-testid="g5-math">
          <MathText>{q.plain ? q.math : fmtText(q.math)}</MathText>
          {q.math2 && (
            <div className="g5-math2">
              <MathText>{fmtText(q.math2)}</MathText>
            </div>
          )}
        </div>
      )}
      {q.visual.kind !== 'none' && (
        <div className="g1-visual">
          <Grade5Visual visual={q.visual} />
        </div>
      )}

      {q.response === 'entry' ? (
        <NumberEntry locked={locked} onSubmit={submit} />
      ) : (
        <div className={`tr-options g1-options g2-options g2-options-${q.optionStyle}`} role="group" aria-label={t('grade5N.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g1-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            return (
              <button key={option} type="button" className={classes.join(' ')} data-testid={`tr-option-${option}`} disabled={locked} onClick={() => submit(option)}>
                <OptionContent option={option} style={q.optionStyle} plain={q.plain} />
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
            {t('grade5N.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g1-feedback is-wrong" data-testid="g5-feedback" data-outcome="wrong">
            <span className="g1-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade5N.common.wrong')} {t(q.explainKey, explainParams)} {phase === 'retry' ? t('grade5N.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
