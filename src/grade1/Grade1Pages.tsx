import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../components/PageLayout';
import { ActivityTile, ActivityTileGrid, PracticeBanner } from '../components/ActivityTileGrid';
import { toneForIndex } from '../components/activityTones';
import { MathText } from '../components/MathText';
import { Mascot, type MascotPose } from '../components/primary/Mascot';
import { CompanionMascot } from '../wardrobe/CompanionMascot';
import { useAuth } from '../auth/useAuth';
import { getActivityHistory } from '../tracking/activityTracker';
import { TrainingActivityScreen } from '../training/components/TrainingActivityScreen';
import type { TrainingQuestionRenderProps } from '../training/components/TrainingPlayScreen';
import type { G1Payload } from './common';
import {
  G1_LESSON_SLUG,
  g1SpecBySlug,
  g1TopicById,
  getGrade1Activity,
  grade1A01A03TopicGames,
  type G1TopicId,
} from './activities';
import { G1_LESSON_STEPS } from './lesson';
import { Group, LineTapRow, TaskVisual } from './Visuals';
import './grade1.css';

const GRADE_PATH = '/grade/1';

// --- topic listing ---------------------------------------------------------------------------------

export function G1TopicPage({ topicId }: { topicId: G1TopicId }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const topic = g1TopicById(topicId);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    getActivityHistory(user?.id ?? null)
      .then((sessions) => {
        if (!cancelled) setCompleted(new Set(sessions.map((session) => session.gameId)));
      })
      .catch(() => {
        // Completion badges are a nice-to-have; never block the page on them.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!topic) return <Navigate to={GRADE_PATH} replace />;
  const games = (grade1A01A03TopicGames[topicId] ?? []).filter((game) => game.enabled && Boolean(game.path));
  const lessonOffset = topic.lesson ? 1 : 0;

  return (
    <PageLayout
      title={t(`topics.${topicId}.name`)}
      subtitle={t(`g1a.topics.${topicId}.intro`)}
      context={t('grades.1')}
      backTo={GRADE_PATH}
      backLabel={t('g1a.nav.topics')}
    >
      <ActivityTileGrid>
        {topic.lesson && (
          <ActivityTile
            activityId="g1Lesson"
            index={1}
            tone={toneForIndex(0)}
            title={t('g1a.lesson.tileTitle')}
            description={t('g1a.lesson.tileDescription')}
            to={`${topic.path}/${G1_LESSON_SLUG}`}
          />
        )}
        {games.map((game, index) => (
          <ActivityTile
            key={game.id}
            activityId={game.id}
            index={index + 1 + lessonOffset}
            tone={toneForIndex(index + lessonOffset)}
            title={t(game.nameKey)}
            description={t(game.descriptionKey)}
            to={game.path as string}
            completedLabel={completed.has(game.id) ? `✓ ${t('g1a.completedBadge')}` : undefined}
          />
        ))}
      </ActivityTileGrid>
      <PracticeBanner backTo={GRADE_PATH} backLabel={t('g1a.nav.topics')} />
    </PageLayout>
  );
}

// --- one activity ----------------------------------------------------------------------------------------

export function G1ActivityPage({ topicId }: { topicId: G1TopicId }) {
  const { t } = useTranslation();
  const { activityId: slug } = useParams<{ activityId: string }>();
  const topic = g1TopicById(topicId);
  const spec = g1SpecBySlug(topicId, slug);
  const activity = spec ? getGrade1Activity(spec.id) : undefined;

  if (!topic || !spec || !activity) return <Navigate to={topic?.path ?? GRADE_PATH} replace />;

  return (
    <TrainingActivityScreen
      activity={activity}
      titleKey={`g1a.activities.${spec.id}.gameName`}
      promptKey={`g1a.activities.${spec.id}.prompt`}
      contextLabel={t('grades.1')}
      backTo={topic.path}
      backLabel={t(`topics.${topicId}.name`)}
      renderQuestion={(context) => <G1Scene key={context.question.id} context={context} />}
    />
  );
}

// --- the question scene --------------------------------------------------------------------------------------

function promptKeyOf(payload: G1Payload): string {
  if (payload.task === 'compare') return `g1a.task.compare_${payload.mode}`;
  if (payload.task === 'doubles') return `g1a.task.doubles_${payload.kind}`;
  if (payload.task === 'useFive') return `g1a.task.useFive_${payload.kind}`;
  if (payload.task === 'parts') return `g1a.task.parts_${payload.whole === null ? 'whole' : 'part'}`;
  return `g1a.task.${payload.task}`;
}

export function G1Scene({ context }: { context: TrainingQuestionRenderProps<G1Payload> }) {
  const { t } = useTranslation();
  const { question, phase, lastAnswer, submit } = context;
  const payload = question.payload as G1Payload;
  const locked = phase === 'feedback';
  const showOutcome = (phase === 'feedback' || phase === 'retry') && lastAnswer !== null && lastAnswer !== undefined;
  const wrong = showOutcome && lastAnswer ? !lastAnswer.isCorrect : false;
  const pose: MascotPose = showOutcome ? (wrong ? 'encourage' : 'celebrate') : 'happy';

  const optionState = (option: string) => {
    if (!showOutcome || !lastAnswer) return '';
    if (option === lastAnswer.correctAnswer && lastAnswer.isCorrect) return ' is-correct';
    if (option === lastAnswer.value && !lastAnswer.isCorrect) return ' is-wrong';
    return '';
  };

  const pick = (option: string) => {
    if (phase === 'answering' || phase === 'retry') submit(option);
  };

  return (
    <section className="g1-scene" data-testid="g1-question" data-task={payload.task}>
      <div className="g1-ask">
        <CompanionMascot className="g1-mascot" pose={pose} />
        <p className="g1-prompt">{t(promptKeyOf(payload))}</p>
      </div>

      <div className="g1-picture">
        <TaskVisual payload={payload} />
        {payload.expression && payload.task !== 'compare' && <MathText className="g1-expression">{payload.expression}</MathText>}
      </div>

      {payload.task === 'lineTap' ? (
        <LineTapRow
          max={payload.max}
          disabled={locked}
          onPick={pick}
          lastValue={showOutcome && lastAnswer && !lastAnswer.isCorrect ? lastAnswer.value : null}
          correct={showOutcome && lastAnswer && lastAnswer.isCorrect ? lastAnswer.correctAnswer : null}
        />
      ) : payload.input === 'number' ? (
        <div className="g1-pad" role="group" aria-label={t('g1a.a11y.pad')}>
          {question.options.map((option) => (
            <button
              key={option}
              type="button"
              className={`g1-btn g1-pad-btn${optionState(option)}`}
              data-testid={`tr-option-${option}`}
              disabled={locked}
              onClick={() => pick(option)}
            >
              <MathText>{option}</MathText>
            </button>
          ))}
        </div>
      ) : (
        <div dir={payload.task === 'compare' && payload.mode === 'sign' ? 'ltr' : undefined} className={`g1-options${payload.optionStyle === 'groups' ? ' is-groups' : ''}${question.options.length > 3 ? ' is-four' : ''}`}>
          {question.options.map((option) => (
            <button
              key={option}
              type="button"
              className={`g1-btn g1-option${optionState(option)}`}
              data-testid={`tr-option-${option}`}
              aria-label={payload.optionStyle === 'groups' ? t('g1a.a11y.group', { count: Number(option) }) : undefined}
              disabled={locked}
              onClick={() => pick(option)}
            >
              {payload.optionStyle === 'groups' ? <Group n={Number(option)} /> : <MathText>{option}</MathText>}
            </button>
          ))}
        </div>
      )}

      {wrong && payload.explanation && (
        <p className="g1-explain" data-testid="g1-explain">
          <span>{t('g1a.hint')}</span> <MathText>{payload.explanation}</MathText>
        </p>
      )}
    </section>
  );
}

// --- the short lesson ---------------------------------------------------------------------------------------------------

export function G1LessonPage({ topicId }: { topicId: G1TopicId }) {
  const { t } = useTranslation();
  const topic = g1TopicById(topicId);
  const [step, setStep] = useState(0);
  if (!topic || !topic.lesson) return <Navigate to={topic?.path ?? GRADE_PATH} replace />;

  const current = G1_LESSON_STEPS[step];
  const last = step === G1_LESSON_STEPS.length - 1;

  return (
    <PageLayout
      title={t('g1a.lesson.tileTitle')}
      context={t('grades.1')}
      backTo={topic.path}
      backLabel={t(`topics.${topicId}.name`)}
      variant="game"
    >
      <section className="g1-lesson" data-testid="g1-lesson">
        <div
          className="g1-lesson-dots"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={G1_LESSON_STEPS.length}
          aria-valuenow={step + 1}
          aria-label={t('g1a.lesson.progress', { current: step + 1, total: G1_LESSON_STEPS.length })}
        >
          {G1_LESSON_STEPS.map((item, index) => (
            <span key={item.key} className={`g1-lesson-dot${index <= step ? ' is-done' : ''}`} aria-hidden="true" />
          ))}
        </div>
        <div className="g1-ask">
          <Mascot className="g1-mascot" pose="happy" />
          <h2 className="g1-prompt">{t(`g1a.lesson.steps.${current.key}.title`)}</h2>
        </div>
        <div className="g1-picture">
          <TaskVisual payload={current.payload} reveal />
          <MathText className="g1-expression">{current.equation}</MathText>
        </div>
        <p className="g1-lesson-body">{t(`g1a.lesson.steps.${current.key}.body`)}</p>
        <div className="g1-lesson-actions">
          <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
            {t('g1a.lesson.back')}
          </button>
          {last ? (
            <Link className="btn btn-primary" to={topic.path} data-testid="g1-lesson-done">
              {t('g1a.lesson.done')}
            </Link>
          ) : (
            <button type="button" className="btn btn-primary" data-testid="g1-lesson-next" onClick={() => setStep(step + 1)}>
              {t('g1a.lesson.next')}
            </button>
          )}
        </div>
      </section>
    </PageLayout>
  );
}
