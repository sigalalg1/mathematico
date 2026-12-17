import { useTranslation } from 'react-i18next';
import { MathText } from '../MathText';
import { toneForIndex } from '../activityTones';
import { getExamActivity } from '../../exam/examCatalog';
import { getExamScene } from '../../exam/examScenes';
import { subjectToneForTopic } from '../../topicsPicker/subjectTone';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import type { TrainingQuestion } from '../../types/training';
import '../../training/components/TrainingActivity.css';

interface FullQuestionProps {
  activityId: string;
  question: TrainingQuestion<unknown>;
  /** What the child chose; null when skipped. */
  value: string | null;
  correctAnswer: string;
}

/**
 * One exam question drawn again in its real question view, frozen in the "feedback" state with the child's answer
 * and the right one. Nothing here can be answered: `inert` blocks pointer, keyboard and focus, and `submit` and
 * `advance` do nothing, so no progress or statistics can change. Loaded lazily by the review (it pulls in every scene).
 */
export default function FullQuestion({ activityId, question, value, correctAnswer }: FullQuestionProps) {
  const { t } = useTranslation();
  const scene = getExamScene(activityId);
  const activity = getExamActivity(activityId);
  if (!scene) return null;
  const lastAnswer = { value: value ?? '', isCorrect: false, correctAnswer };
  const noop = () => undefined;
  return (
    <div className="tr-play sr-full" inert data-subject={activity ? subjectToneForTopic(activity.topicId) : undefined} data-testid="review-full">
      {scene.kind === 'custom' ? (
        <div className="tr-custom-question">
          {scene.render({
            question: question as never,
            phase: 'feedback',
            lastAnswer,
            mode: 'practice',
            index: 0,
            total: 1,
            promptLabel: t(scene.promptKey),
            submit: noop,
            advance: noop,
          } as TrainingQuestionRenderProps<unknown>)}
        </div>
      ) : (
        <div>
          <div className="tr-question">
            <p className="tr-prompt">{t(scene.promptKey)}</p>
            <MathText className="tr-fact">{`${question.prompt} = ?`}</MathText>
          </div>
          <div className="tr-options">
            {question.options.map((option, position) => {
              const classes = ['tr-option', `tr-option-${toneForIndex(position)}`];
              if (option === correctAnswer) classes.push('tr-option-correct');
              else if (option === value) classes.push('tr-option-wrong');
              return (
                <button key={option} type="button" className={classes.join(' ')} disabled tabIndex={-1}>
                  <MathText>{option}</MathText>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
