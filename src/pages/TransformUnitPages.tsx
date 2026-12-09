import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { CongLesson, RfLesson, RotLesson, TrLesson } from '../components/signedNumbers/lessons/TransformLessons';
import { isolateMath } from '../components/signedNumbers/lessons/isolateMath';
import { congruentActivity } from '../signedNumbers/units/transCongruentQuestions';
import { translateActivity } from '../signedNumbers/units/transTranslateQuestions';
import { reflectActivity } from '../signedNumbers/units/transReflectQuestions';
import { rotateActivity } from '../signedNumbers/units/transRotateQuestions';
import { transReviewActivity } from '../signedNumbers/units/transReviewQuestions';
import './SignedLessonPage.css';

const GEOMETRY_PATH = '/grade/7/geometry';

export type TransformLessonMode = 'cong' | 'tr' | 'rf' | 'rot';

const PRACTICE_PATH: Record<TransformLessonMode, string> = {
  cong: `${GEOMETRY_PATH}/congruent-shapes`,
  tr: `${GEOMETRY_PATH}/translation`,
  rf: `${GEOMETRY_PATH}/reflection`,
  rot: `${GEOMETRY_PATH}/rotation`,
};

const LESSON = { cong: CongLesson, tr: TrLesson, rf: RfLesson, rot: RotLesson } as const;

/** "Learn and understand" for one congruence or transformation topic: short interactive steps, then practice. */
export function TransformLessonPage({ mode }: { mode: TransformLessonMode }) {
  const { t } = useTranslation();
  const key = `transUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={GEOMETRY_PATH} backLabel={t('geometryGrade7Page.title')}>
      <article className="slesson" data-testid="transform-lesson" data-mode={mode}>
        <p className="slesson-idea">{isolateMath(t(`${key}.idea`))}</p>
        <Lesson
          toPractice={
            <Link className="btn btn-primary" to={PRACTICE_PATH[mode]} data-testid="lesson-to-practice">
              {t('signedFoundation.lesson.toPractice')}
            </Link>
          }
        />
      </article>
    </PageLayout>
  );
}

const practice = (activity: Parameters<typeof SignedPracticePage>[0]['activity'], name: string) => (
  <SignedPracticePage activity={activity} titleKey={`transUnit.${name}.gameName`} backTo={GEOMETRY_PATH} backLabelKey="geometryGrade7Page.title" />
);

export const CongruentPage = () => practice(congruentActivity, 'cong');
export const TranslationPage = () => practice(translateActivity, 'tr');
export const ReflectionPage = () => practice(reflectActivity, 'rf');
export const RotationPage = () => practice(rotateActivity, 'rot');
export const TransformReviewPage = () => practice(transReviewActivity, 'review');
