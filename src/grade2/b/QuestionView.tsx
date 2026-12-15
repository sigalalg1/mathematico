import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from '../../components/MathText';
import { toneForIndex } from '../../components/activityTones';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { parseWholeNumber } from './common';
import { parsePictureKey } from './mult';
import { parseSentence } from './sentence';
import type { G2Payload } from './types';
import { ArrayPicture, GroupsPicture, JumpsPicture, Visual } from './visuals/Pictures';
import { resolveParams } from './params';
import './grade2b.css';

const KIND_NAME = { g: 'groups', a: 'array', j: 'jumps' } as const;

/** A small picture for one option; it is drawn from the option key only, the same key the answer is compared with. */
function PictureOptionView({ optionKey }: { optionKey: string }) {
  const option = parsePictureKey(optionKey);
  if (!option) return null;
  if (option.kind === 'g') return <GroupsPicture groups={option.count} size={option.size} scale={0.8} />;
  if (option.kind === 'a') return <ArrayPicture rows={option.count} cols={option.size} scale={0.9} />;
  return <JumpsPicture size={option.size} drawn={option.count} total={option.count} hideEnd={false} compact />;
}

function OptionContent({ option, style }: { option: string; style: G2Payload['optionStyle'] }) {
  return style === 'picture' ? <PictureOptionView optionKey={option} /> : <MathText>{option}</MathText>;
}

type EntryKind = 'number' | 'sentence';

function Entry({ kind, locked, onSubmit }: { kind: EntryKind; locked: boolean; onSubmit: (value: string) => void }) {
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
      <label className="g2b-entry-label" htmlFor="g2b-entry-input">
        {t(kind === 'number' ? 'grade2b.common.entryLabel' : 'grade2b.common.sentenceLabel')}
      </label>
      <div className="g2b-entry-row">
        <input
          id="g2b-entry-input"
          className="g2b-entry-input"
          data-testid="g2b-entry"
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
        <button type="submit" className="btn-primary g2b-entry-submit" data-testid="g2b-entry-submit" disabled={locked || value.trim() === ''}>
          {t('grade2b.common.check')}
        </button>
      </div>
      {invalid && (
        <p className="g2b-entry-error" role="alert">
          {t(kind === 'number' ? 'grade2b.common.entryInvalid' : 'grade2b.common.sentenceInvalid')}
        </p>
      )}
    </form>
  );
}

/** One Grade 2 question: instruction, picture, answer control and a short, kind hint after a miss. */
export function Grade2bQuestionView({ question, phase, lastAnswer, submit }: TrainingQuestionRenderProps<G2Payload>) {
  const { t } = useTranslation();
  const q = question.payload!;
  const params = resolveParams(t, q.promptParams);
  const locked = phase === 'feedback';
  const answered = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null;
  const wasWrong = answered && !lastAnswer.isCorrect;
  const wasRight = answered && lastAnswer.isCorrect;

  return (
    <section className={`g2b-q g2b-q-${q.optionStyle}`} data-testid="g2b-question" data-response={q.response}>
      <p className="g2b-prompt">{t(q.promptKey, params)}</p>
      {q.math && (
        <div className={q.math.length > 14 ? 'g2b-math is-long' : 'g2b-math'} data-testid="g2b-math">
          <MathText>{q.math}</MathText>
        </div>
      )}
      <div className="g2b-visual">
        <Visual visual={q.visual} />
      </div>

      {q.response === 'choice' ? (
        <div className={`tr-options g2b-options g2b-options-${q.optionStyle}`} role="group" aria-label={t('grade2b.common.choices')}>
          {question.options.map((option, position) => {
            const isPicked = answered && lastAnswer.value === option;
            const classes = ['tr-option', `tr-option-${toneForIndex(position)}`, 'g2b-option'];
            if (isPicked) classes.push(lastAnswer.isCorrect ? 'tr-option-correct' : 'tr-option-wrong');
            const picture = q.optionStyle === 'picture' ? parsePictureKey(option) : null;
            return (
              <button
                key={option}
                type="button"
                className={classes.join(' ')}
                data-testid={`tr-option-${option}`}
                aria-label={picture ? t(`grade2b.visual.option.${KIND_NAME[picture.kind]}`, { count: picture.count, size: picture.size }) : undefined}
                disabled={locked}
                onClick={() => submit(option)}
              >
                <OptionContent option={option} style={q.optionStyle} />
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
          <p className="g2b-feedback is-correct" data-testid="g2b-feedback" data-outcome="correct">
            <span className="g2b-feedback-icon" aria-hidden="true">
              ✓
            </span>
            {t('grade2b.common.correct')}
          </p>
        )}
        {wasWrong && (
          <p className="g2b-feedback is-wrong" data-testid="g2b-feedback" data-outcome="wrong">
            <span className="g2b-feedback-icon" aria-hidden="true">
              !
            </span>
            <span>
              {t('grade2b.common.wrong')} {t(q.explainKey, q.explainParams)} {phase === 'retry' ? t('grade2b.common.tryAgain') : ''}
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
