import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/PageLayout';
import { useAuth } from '../../auth/useAuth';
import { useIsDifficultyLocked } from '../../licensing/access';
import { useEntitlement } from '../../licensing/useEntitlement';
import { getExamActivity, isExamActivityLocked } from '../../exam/examCatalog';
import { resolveExamCount, readSavedList, restoreSavedList } from '../../exam/examComposer';
import { buildExam, createTrainingGenerator, type Exam, type ExamAnswer } from '../../exam/examSession';
import { ExamComposer, type ExamConfig } from './exam/ExamComposer';
import { ExamRun } from './exam/ExamRun';
import { ExamSummary } from './exam/ExamSummary';

type Stage =
  | { kind: 'compose' }
  | { kind: 'run'; exam: Exam; key: number }
  | { kind: 'summary'; exam: Exam; answers: ExamAnswer[]; key: number };

/** A fresh seed for each exam (the exam itself is then reproducible from it). */
function newSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function initialConfig(userId: string | null): ExamConfig {
  // Open on the saved list when there is one (validated against the live catalog); otherwise empty.
  const saved = readSavedList(userId);
  if (!saved) return { activityIds: [], wantedCount: null, deferred: true };
  const restored = restoreSavedList(saved);
  return { activityIds: restored.activityIds, wantedCount: restored.count, deferred: restored.deferred };
}

/** Test prep (/exam): compose a mixed exam from the real activities, take it, see a per-topic summary. */
function ExamFlow({ userId }: { userId: string | null }) {
  const { t } = useTranslation();
  const plan = useEntitlement();
  const isDifficultyLocked = useIsDifficultyLocked();
  const [config, setConfig] = useState<ExamConfig>(() => initialConfig(userId));
  const [stage, setStage] = useState<Stage>({ kind: 'compose' });
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(
    (previousKey = 0) => {
      // Locked activities never enter a mixed exam (the composer does not let them be picked either).
      const activityIds = config.activityIds.filter((id) => {
        const activity = getExamActivity(id);
        return activity !== undefined && !isExamActivityLocked(activity, plan);
      });
      if (activityIds.length === 0) return;
      try {
        const exam = buildExam({
          activityIds,
          total: resolveExamCount(config.wantedCount, activityIds.length),
          deferred: config.deferred,
          seed: newSeed(),
          generate: createTrainingGenerator(isDifficultyLocked),
        });
        setError(null);
        setStage({ kind: 'run', exam, key: previousKey + 1 });
      } catch {
        setError(t('primary.exam.run.loadError'));
        setStage({ kind: 'compose' });
      }
    },
    [config, plan, isDifficultyLocked, t],
  );

  if (stage.kind === 'run') {
    // No back link while the exam runs: leaving goes through the confirmation inside the exam.
    return (
      <PageLayout title={t('primary.exam.run.label')} eyebrow={t('primary.exam.eyebrow')} titleUnderline>
        <ExamRun
          key={stage.key}
          exam={stage.exam}
          onFinish={(answers) => setStage({ kind: 'summary', exam: stage.exam, answers, key: stage.key })}
          onLeave={() => setStage({ kind: 'compose' })}
        />
      </PageLayout>
    );
  }
  if (stage.kind === 'summary') {
    return (
      <PageLayout
        title={t('primary.exam.summary.title')}
        subtitle={t('primary.exam.summary.subtitle')}
        eyebrow={t('primary.exam.summary.eyebrow')}
        titleUnderline
      >
        <ExamSummary
          key={stage.key}
          exam={stage.exam}
          answers={stage.answers}
          userId={userId}
          onAgain={() => start(stage.key)}
          onEdit={() => setStage({ kind: 'compose' })}
        />
      </PageLayout>
    );
  }
  return (
    <PageLayout
      title={t('primary.exam.title')}
      subtitle={t('primary.exam.subtitle')}
      eyebrow={t('primary.exam.eyebrow')}
      titleUnderline
      backTo="/home"
      backLabel={t('primary.nav.home')}
    >
      <ExamComposer userId={userId} config={config} onChange={setConfig} onStart={() => start()} error={error} />
    </PageLayout>
  );
}

export function PrimaryExamPage() {
  const { t } = useTranslation();
  const { user, isInitializing } = useAuth();
  // Wait for the session so the saved list is read for the right user.
  if (isInitializing) {
    return (
      <PageLayout title={t('primary.exam.title')} eyebrow={t('primary.exam.eyebrow')} titleUnderline backTo="/home" backLabel={t('primary.nav.home')}>
        {null}
      </PageLayout>
    );
  }
  return <ExamFlow key={user?.id ?? 'guest'} userId={user?.id ?? null} />;
}
