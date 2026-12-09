import { useTranslation } from 'react-i18next';
import { VertexSceneView } from '../components/geometry/VertexSceneView';
import { MathText } from '../components/MathText';
import { grade7GeometryStyle } from '../geometry/style';
import type { TrainingQuestionRenderProps } from '../training/components/TrainingPlayScreen';
import type { AngleScaleChallenge } from '../types/anglesGrade7';
import type { VertexScene } from '../geometry/types';

/**
 * Chapter 23's two-scale protractor questions (read / which scale / is the
 * reading right / diagnose a wrong measurement). The protractor is a figure;
 * the student only picks an answer, graded exactly by the true angle.
 */
export function AnglesScaleQuestion({
  challenge,
  question,
  phase,
  lastAnswer,
  submit,
}: Pick<TrainingQuestionRenderProps<AngleScaleChallenge>, 'phase' | 'lastAnswer' | 'submit'> & {
  challenge: AngleScaleChallenge;
  question: { options: string[]; answer: string };
}) {
  const { t } = useTranslation();
  const answered = phase === 'feedback' || phase === 'retry';
  const prompt = t(challenge.promptKey, { x: challenge.studentReading });

  const scene: VertexScene = {
    vertex: { id: 'vertex', label: '', point: challenge.vertex },
    rays: [
      { id: 'fixed', label: '①', through: challenge.fixedThrough },
      { id: 'measured', label: '②', through: challenge.measuredThrough },
    ],
  };

  function optionLabel(option: string) {
    if (challenge.family === 'read') return <MathText>{option}°</MathText>;
    if (challenge.family === 'scaleChoice') return t(`anglesScales.scale.${option}`);
    if (challenge.family === 'verify') return t(`anglesScales.verdict.${option}`);
    return t(`anglesScales.cause.${option}`);
  }

  const feedback = t(challenge.feedbackKey, {
    scale: t(`anglesScales.scaleThe.${challenge.zeroScale}`),
    degrees: challenge.degrees,
    other: challenge.wrongReading,
  });

  return (
    <section className="angles7-scene" data-kind="scale" data-family={challenge.family}>
      <p className="angles7-prompt">{prompt}</p>
      <VertexSceneView
        scene={scene}
        style={grade7GeometryStyle}
        label={prompt}
        showRayLabels
        showVertexLabel={false}
        protractor={{
          baselineRayId: 'fixed',
          dualScale: true,
          radius: 112,
          sweep: challenge.sweep,
          zeroEnd: challenge.zeroScale === 'inner' ? 'ray' : 'opposite',
        }}
      />
      <p className="angles7-scale-legend">{t('anglesScales.legend')}</p>
      <div className="angles7-options">
        {question.options.map((option) => {
          const state = answered && option === question.answer ? ' is-correct' : answered && option === lastAnswer?.value ? ' is-wrong' : '';
          return (
            <button
              key={option}
              type="button"
              className={`angles7-option${state}`}
              data-testid={`angles-scale-option-${option}`}
              disabled={phase === 'feedback'}
              onClick={() => submit(option)}
            >
              {optionLabel(option)}
            </button>
          );
        })}
      </div>
      {answered && lastAnswer && (
        <p className={`angles7-feedback ${lastAnswer.isCorrect ? 'is-correct' : 'is-wrong'}`} role="status" aria-live="polite">
          {lastAnswer.isCorrect ? t('training.feedback.correct') : feedback}
        </p>
      )}
    </section>
  );
}
