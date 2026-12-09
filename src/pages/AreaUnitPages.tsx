import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { PdLesson, RectLesson, RtLesson, TriLesson } from '../components/signedNumbers/lessons/AreaLessons';
import { isolateMath } from '../components/signedNumbers/lessons/isolateMath';
import { rectActivity } from '../signedNumbers/units/areaRectQuestions';
import { rtActivity } from '../signedNumbers/units/areaRightTriQuestions';
import { triAreaActivity } from '../signedNumbers/units/areaTriQuestions';
import { diagActivity } from '../signedNumbers/units/areaDiagQuestions';
import { paReviewActivity } from '../signedNumbers/units/areaReviewQuestions';
import './SignedLessonPage.css';

const GEOMETRY_PATH = '/grade/7/geometry';

export type AreaLessonMode = 'rect' | 'rt' | 'tri' | 'pd';

const PRACTICE_PATH: Record<AreaLessonMode, string> = {
  rect: `${GEOMETRY_PATH}/rectangles-area`,
  rt: `${GEOMETRY_PATH}/right-triangle-area`,
  tri: `${GEOMETRY_PATH}/triangle-height-area`,
  pd: `${GEOMETRY_PATH}/perpendicular-diagonals`,
};

const LESSON = { rect: RectLesson, rt: RtLesson, tri: TriLesson, pd: PdLesson } as const;

/** "Learn and understand" for one perimeter and area topic: short interactive steps, then practice. */
export function AreaLessonPage({ mode }: { mode: AreaLessonMode }) {
  const { t } = useTranslation();
  const key = `areaUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={GEOMETRY_PATH} backLabel={t('geometryGrade7Page.title')}>
      <article className="slesson" data-testid="area-lesson" data-mode={mode}>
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
  <SignedPracticePage activity={activity} titleKey={`areaUnit.${name}.gameName`} backTo={GEOMETRY_PATH} backLabelKey="geometryGrade7Page.title" />
);

export const RectanglesAreaPage = () => practice(rectActivity, 'rect');
export const RightTriangleAreaPage = () => practice(rtActivity, 'rt');
export const TriangleHeightAreaPage = () => practice(triAreaActivity, 'tri');
export const PerpendicularDiagonalsPage = () => practice(diagActivity, 'pd');
export const AreaReviewPage = () => practice(paReviewActivity, 'review');
