import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getActiveBand } from '../../bands/bands';
import { useIsDifficultyLocked } from '../../licensing/access';
import { LockBadge } from '../../licensing/LockBadge';
import type { TrainingActivityDefinition, TrainingMode } from '../../types/training';
import { isChallengeEligible } from '../configuration';
import { secondsPerQuestion } from '../metrics';
import './TrainingActivity.css';

interface TrainingSetupScreenProps<TPayload> {
  activity: TrainingActivityDefinition<TPayload>;
  mode: TrainingMode;
  difficultyId: string | null;
  questionCount: number;
  onModeChange: (mode: TrainingMode) => void;
  onDifficultyChange: (difficultyId: string) => void;
  onQuestionCountChange: (count: number) => void;
  onStart: () => void;
  /**
   * The child's existing pace record for the settings currently selected, if
   * any — shown as a quiet fact, never a live "you're behind" comparison.
   */
  targetPaceMs?: number | null;
  /** The start button is drawn by the page (the primary app's bottom bar), not here. */
  startInBar?: boolean;
}

/**
 * The pre-session screen, driven entirely by what the activity declares it
 * supports: an activity without difficulties simply never renders that group,
 * and one without personal challenge never renders the mode switch.
 *
 * Deliberately large tappable choices in the grade 3–4 pastel language rather
 * than a settings form.
 */
export function TrainingSetupScreen<TPayload = never>({
  activity,
  mode,
  difficultyId,
  questionCount,
  onModeChange,
  onDifficultyChange,
  onQuestionCountChange,
  onStart,
  targetPaceMs,
  startInBar = false,
}: TrainingSetupScreenProps<TPayload>) {
  const { t } = useTranslation();
  const { capabilities } = activity;
  const isDifficultyLocked = useIsDifficultyLocked();
  const [showLockNote, setShowLockNote] = useState(false);

  // The primary app (חשבוניקס): the way to practise was already chosen before this screen, so no mode switch here;
  // just two big, colourful, numbered steps (difficulty, then how many questions).
  const primary = getActiveBand() === 'primary';
  const showDifficulty = capabilities.difficulties.length > 0;
  const step = (n: number) =>
    primary ? (
      <span className="tr-step" aria-hidden="true">
        {n}
      </span>
    ) : null;

  const counts =
    mode === 'challenge'
      ? capabilities.questionCounts.filter((count) => isChallengeEligible(capabilities, count))
      : capabilities.questionCounts;

  return (
    <div className={`tr-setup${primary ? ' cx-setup' : ''}`}>
      {capabilities.supportsChallenge && !primary && (
        <section className="tr-group" aria-labelledby="tr-mode-label">
          <h2 className="tr-group-title" id="tr-mode-label">
            {t('training.setup.modeLabel')}
          </h2>
          <div className="tr-mode-choices">
            {(['practice', 'challenge'] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={`tr-mode${mode === option ? ' tr-mode-on' : ''} tr-mode-${option}`}
                data-testid={`tr-mode-${option}`}
                aria-pressed={mode === option}
                onClick={() => onModeChange(option)}
              >
                <span className="tr-mode-name">{t(`training.modes.${option}.name`)}</span>
                <span className="tr-mode-text">{t(`training.modes.${option}.description`)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {showDifficulty && (
        <section className="tr-group tr-group-difficulty" aria-labelledby="tr-difficulty-label">
          <h2 className="tr-group-title" id="tr-difficulty-label">
            {step(1)}
            {t('training.setup.difficultyLabel')}
          </h2>
          <div className="tr-difficulty-choices">
            {capabilities.difficulties.map((option, index) => {
              const locked = isDifficultyLocked(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`tr-choice tr-difficulty${difficultyId === option.id ? ' tr-choice-on' : ''}${locked ? ' tr-choice-locked' : ''}`}
                  data-testid={`tr-difficulty-${option.id}`}
                  aria-pressed={difficultyId === option.id}
                  data-locked={locked ? 'true' : undefined}
                  data-level={Math.min(index + 1, 3)}
                  onClick={() => {
                    if (locked) {
                      setShowLockNote(true);
                      return;
                    }
                    onDifficultyChange(option.id);
                  }}
                >
                  {primary && (
                    <span className="tr-level" aria-hidden="true">
                      {[1, 2, 3].map((dot) => (
                        <span key={dot} className={`tr-level-dot${dot <= index + 1 ? ' is-on' : ''}`} />
                      ))}
                    </span>
                  )}
                  <span className="tr-choice-name">{t(option.labelKey)}</span>
                  <span className="tr-choice-text">{t(option.descriptionKey)}</span>
                  {locked && <LockBadge />}
                </button>
              );
            })}
          </div>
          {showLockNote && (
            <p className="tr-lock-note" role="status" data-testid="tr-lock-note">
              {t('licensing.difficultyLocked')}
            </p>
          )}
        </section>
      )}

      <section className="tr-group tr-group-count" aria-labelledby="tr-count-label">
        <h2 className="tr-group-title" id="tr-count-label">
          {step(showDifficulty ? 2 : 1)}
          {t('training.setup.questionCountLabel')}
        </h2>
        <div className="tr-count-choices">
          {counts.map((count) => (
            <button
              key={count}
              type="button"
              className={`tr-count${questionCount === count ? ' tr-count-on' : ''}`}
              data-testid={`tr-count-${count}`}
              aria-pressed={questionCount === count}
              onClick={() => onQuestionCountChange(count)}
            >
              <span className="tr-count-number" dir="ltr">
                {count}
              </span>
              <span className="tr-count-unit">{t('training.setup.questions')}</span>
            </button>
          ))}
        </div>
        {mode === 'challenge' && <p className="tr-note">{t('training.setup.challengeLengthNote')}</p>}
      </section>

      {mode === 'challenge' && targetPaceMs != null && (
        <p className="tr-target" data-testid="tr-target-pace">
          {t('training.setup.recordTarget', { seconds: secondsPerQuestion(targetPaceMs) })}
        </p>
      )}

      {!startInBar && (
        <button type="button" className="btn btn-primary btn-cta tr-start" data-testid="tr-start" onClick={onStart}>
          {t(
            // Primary band (חשבוניקס): friendlier start copy. Copy only, behaviour is identical.
            `${primary ? 'primary.practice' : 'training.setup'}.${mode === 'challenge' ? 'startChallenge' : 'startPractice'}`,
          )}
        </button>
      )}
    </div>
  );
}
