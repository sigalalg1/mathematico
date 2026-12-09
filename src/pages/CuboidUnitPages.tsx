import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { SignedPracticePage } from './SignedPracticePage';
import { NetLesson, SolidLesson, SurfaceLesson, VolumeLesson } from '../components/signedNumbers/lessons/CuboidLessons';
import { isolateMath } from '../components/signedNumbers/lessons/isolateMath';
import { solidActivity } from '../signedNumbers/units/solidFeatureQuestions';
import { netActivity } from '../signedNumbers/units/solidNetQuestions';
import { surfaceActivity } from '../signedNumbers/units/solidSurfaceQuestions';
import { volumeActivity } from '../signedNumbers/units/solidVolumeQuestions';
import { cbReviewActivity } from '../signedNumbers/units/solidReviewQuestions';
import './SignedLessonPage.css';

const GEOMETRY_PATH = '/grade/7/geometry';

export type CuboidLessonMode = 'solid' | 'net' | 'surface' | 'volume';

const PRACTICE_PATH: Record<CuboidLessonMode, string> = {
  solid: `${GEOMETRY_PATH}/cuboid-and-cube`,
  net: `${GEOMETRY_PATH}/cuboid-nets`,
  surface: `${GEOMETRY_PATH}/cuboid-surface-area`,
  volume: `${GEOMETRY_PATH}/cuboid-volume`,
};

const LESSON = { solid: SolidLesson, net: NetLesson, surface: SurfaceLesson, volume: VolumeLesson } as const;

/** "Learn and understand" for one cuboid and cube topic: short interactive steps, then practice. */
export function CuboidLessonPage({ mode }: { mode: CuboidLessonMode }) {
  const { t } = useTranslation();
  const key = `cuboidUnit.lesson.${mode}`;
  const Lesson = LESSON[mode];
  return (
    <PageLayout title={t(`${key}.gameName`)} context={t('grades.7')} backTo={GEOMETRY_PATH} backLabel={t('geometryGrade7Page.title')}>
      <article className="slesson" data-testid="cuboid-lesson" data-mode={mode}>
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
  <SignedPracticePage activity={activity} titleKey={`cuboidUnit.${name}.gameName`} backTo={GEOMETRY_PATH} backLabelKey="geometryGrade7Page.title" />
);

export const CuboidAndCubePage = () => practice(solidActivity, 'solid');
export const CuboidNetsPage = () => practice(netActivity, 'net');
export const CuboidSurfacePage = () => practice(surfaceActivity, 'surface');
export const CuboidVolumePage = () => practice(volumeActivity, 'volume');
export const CuboidReviewPage = () => practice(cbReviewActivity, 'review');
