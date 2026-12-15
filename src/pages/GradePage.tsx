import type { ReactNode } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { Card } from '../components/Card';
import { Grade4TopicCards } from '../components/Grade4TopicCards';
import { GridGlyph } from '../components/icons';
import { OtherAppPage } from '../bands/OtherAppPage';
import { bandForGrade, isGradeInBand } from '../bands/bands';
import { getGrades } from '../data/grades';
import { getTopicsForGrade } from '../data/topics';
import { grade1A01A03TopicMotifs } from '../grade1/activities';
import { grade1A04A07TopicMotifs } from '../grade1/a04a07/registry';

/**
 * Each topic is represented by its own mathematical notation rather than a
 * generic educational icon, so the listing reads as mathematics at a glance.
 */
const TOPIC_MOTIF: Record<string, ReactNode> = {
  arithmeticFluency: '+',
  geometryAnglesTriangles: '△',
  divisionWithRemainder: '÷',
  simpleFractions: '½',
  fractionsPart1: '¾',
  multiplication: '×',
  penaltyShootout: '+',
  coordinateSystem: <GridGlyph className="card-icon-svg" />,
  signedNumbers: '±',
  fractions: '⅓',
  geometry: '∠',
  algebraBasics: 'x²',
  decimalPlaceValue: '#',
  ...grade1A01A03TopicMotifs,
  ...grade1A04A07TopicMotifs,
  grade1NumbersTo100: '100',
  grade1WholeTens: '10',
  grade1DataTime: '◔',
};

export function GradePage() {
  const { t } = useTranslation();
  const { gradeId } = useParams<{ gradeId: string }>();
  const grade = getGrades().find((g) => g.id === Number(gradeId));

  if (!isGradeInBand(Number(gradeId)) && bandForGrade(Number(gradeId)) !== null) {
    // A real grade that the other app serves.
    return <OtherAppPage grade={Number(gradeId)} />;
  }

  if (!grade || !grade.enabled) {
    return <Navigate to="/" replace />;
  }

  const topics = getTopicsForGrade(grade.id);
  const topicCards =
    grade.id === 4 ? (
      <Grade4TopicCards
        topics={topics}
        sectionLabel={t('app.chooseTopic')}
        titleFor={(topicId) => t(`topics.${topicId}.name`)}
        descriptionFor={(topicId) => t(`topics.${topicId}.description`)}
        comingSoonLabel={t('common.comingSoon')}
      />
    ) : (
      <div className="row-list">
        {topics.map((topic, index) => (
          <Card
            key={topic.id}
            layout="row"
            accent={index % 2 === 0 ? 'mint' : 'purple'}
            title={t(`topics.${topic.id}.name`)}
            description={t(`topics.${topic.id}.description`)}
            icon={<span dir="ltr">{TOPIC_MOTIF[topic.id] ?? '×'}</span>}
            to={topic.enabled ? topic.path : undefined}
            disabled={!topic.enabled}
          />
        ))}
      </div>
    );

  return (
    <PageLayout
      title={t('app.chooseTopic')}
      subtitle={t('gradePage.subtitle')}
      context={t(`grades.${grade.id}`)}
      backTo="/"
      backLabel={t('nav.allGrades')}
    >
      {topicCards}
    </PageLayout>
  );
}
