import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageLayout } from '../../components/PageLayout';
import { MathText } from '../../components/MathText';
import { Mascot } from '../../components/primary/Mascot';
import { Grade1QuestionView } from '../../components/grade1/Grade1QuestionView';
import { Grade1Scene } from '../../components/grade1/Grade1Scenes';
import { TrainingActivityScreen } from '../../training/components/TrainingActivityScreen';
import type { TrainingActivityDefinition } from '../../types/training';
import type { G1Question } from '../../grade1/a04a07/common';
import { numbersTo20Activity } from '../../grade1/a04a07/numbersTo20';
import { addSubTo20Activity } from '../../grade1/a04a07/addSubTo20';
import { firstCompoundActivity } from '../../grade1/a04a07/firstCompound';
import { wordProblemsActivity } from '../../grade1/a04a07/wordProblems';
import { ADD_SUB_LESSON_STEPS } from '../../grade1/a04a07/lessonSteps';
import { GRADE1_A04_A07_PATHS } from '../../grade1/a04a07/registry';

const GRADE_PATH = '/grade/1';

/** The shared practice shell of the four units: the training setup, session and results, with the Grade 1 question view. */
function Grade1Practice({ activity, backTo = GRADE_PATH, backKey = 'grade1.kit.backToTopics' }: { activity: TrainingActivityDefinition<G1Question>; backTo?: string; backKey?: string }) {
  const { t } = useTranslation();
  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`${activity.i18nPrefix}.gameName`}
      promptKey={`${activity.i18nPrefix}.prompt`}
      contextLabel={t('grades.1')}
      backTo={backTo}
      backLabel={t(backKey)}
      renderQuestion={(props) => <Grade1QuestionView key={props.question.id} {...props} />}
      hideBuiltinFeedback
      feedbackTiming={{ correct: 1000, wrong: 2200 }}
    />
  );
}

export function NumbersTo20Page() {
  return <Grade1Practice activity={numbersTo20Activity} />;
}

export function FirstCompoundPage() {
  return <Grade1Practice activity={firstCompoundActivity} />;
}

export function WordProblemsPage() {
  return <Grade1Practice activity={wordProblemsActivity} />;
}

export function AddSubTo20PracticePage() {
  return <Grade1Practice activity={addSubTo20Activity} backTo={GRADE1_A04_A07_PATHS.addSubTo20} backKey="grade1.addSubTo20.lesson.back" />;
}

/** A05 entry: a three-step lesson (add over ten, subtract over ten, doubles) with number lines, then on to practice. */
export function AddSubTo20LessonPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  const current = ADD_SUB_LESSON_STEPS[step];
  const last = step === ADD_SUB_LESSON_STEPS.length - 1;
  const p = 'grade1.addSubTo20.lesson';

  return (
    <PageLayout title={t(`${p}.title`)} subtitle={t(`${p}.intro`)} context={t('grades.1')} backTo={GRADE_PATH} backLabel={t('grade1.kit.backToTopics')}>
      <div className="g1-lesson" data-testid="g1-lesson">
        <Mascot className="g1-lesson-mascot" pose={last ? 'celebrate' : 'happy'} />
        <section className="g1-lesson-step" key={current.id} data-testid={`g1-lesson-step-${current.id}`} aria-live="polite">
          <h2 className="g1-lesson-title">{t(`${p}.steps.${current.id}.title`)}</h2>
          <Grade1Scene scene={current.scene} />
          <MathText className="g1-equation">{current.example}</MathText>
          <p className="g1-lesson-body">{t(`${p}.steps.${current.id}.body`)}</p>
        </section>
        <div className="g1-lesson-nav">
          {step > 0 && (
            <button type="button" className="btn btn-secondary" onClick={() => setStep(step - 1)}>
              {t(`${p}.previous`)}
            </button>
          )}
          {!last && (
            <button type="button" className="btn btn-primary" data-testid="g1-lesson-next" onClick={() => setStep(step + 1)}>
              {t(`${p}.next`)}
            </button>
          )}
          <Link className="btn btn-primary" data-testid="g1-lesson-practice" to={GRADE1_A04_A07_PATHS.addSubTo20Practice}>
            {t(`${p}.toPractice`)}
          </Link>
        </div>
      </div>
    </PageLayout>
  );
}
